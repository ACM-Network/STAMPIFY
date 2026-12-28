-- ============================================================================
-- STAMPIFY Phase 5B Migration: Customer Enrollment, Ledger Reads,
-- QR Token Inspection, and Enforced ₹350 Single-Garment Redemption Rules
-- Migration: 202612280004_phase5b_enrollment_and_redemption_rules.sql
--
-- Applies on top of:
--   1. 202612280001_initial_schema.sql
--   2. 202612280002_security_hardening.sql
--   3. 202612280003_explicit_table_grants.sql
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 1. Least-Privilege Grants Needed for Phase 5B Workflows
-- ----------------------------------------------------------------------------
-- Customers can insert new loyalty_cards (governed by RLS + guard_loyalty_card_insert).
-- UPDATE and DELETE remain revoked from authenticated.
grant insert on table public.loyalty_cards to authenticated;

-- Authenticated customers and merchants can read their own authorized ledger rows (RLS enforced).
-- INSERT, UPDATE, and DELETE remain strictly revoked (writes happen only inside SECURITY DEFINER RPCs).
grant select on table public.stamp_transactions to authenticated;
grant select on table public.reward_redemptions to authenticated;

-- Fix `anon` HTTP 401 on `public.loyalty_programs`: split `anon` and `authenticated`
-- SELECT policies so `anon` never evaluates `internal.owns_shop` or `internal.is_admin`
-- (which are intentionally granted only to `authenticated`).
grant select on table public.loyalty_programs to anon;
grant usage on schema internal to anon, authenticated, service_role;
grant execute on function internal.is_active_shop(uuid) to anon, authenticated;

drop policy if exists "loyalty_programs_select_active_owner_or_admin" on public.loyalty_programs;
drop policy if exists "loyalty_programs_select_anon_active" on public.loyalty_programs;
drop policy if exists "loyalty_programs_select_authenticated" on public.loyalty_programs;

create policy "loyalty_programs_select_anon_active"
  on public.loyalty_programs
  for select
  to anon
  using (is_active = true and internal.is_active_shop(shop_id));

create policy "loyalty_programs_select_authenticated"
  on public.loyalty_programs
  for select
  to authenticated
  using (
    (is_active = true and internal.is_active_shop(shop_id))
    or internal.owns_shop(shop_id)
    or internal.is_admin()
  );

-- ----------------------------------------------------------------------------
-- 2. Extend `reward_redemptions` for Single-Garment ₹350 Minimum Enforcement
-- ----------------------------------------------------------------------------
alter table public.reward_redemptions
  add column if not exists qualifying_garment_price_inr numeric(10, 2),
  add column if not exists discount_percent integer not null default 50,
  add column if not exists discount_amount_inr numeric(10, 2),
  add column if not exists final_garment_price_inr numeric(10, 2),
  add column if not exists applied_garment_count integer not null default 1,
  add column if not exists verification_mode public.purchase_verification_status not null default 'merchant_demo_unverified';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'reward_redemptions_min_price_inr'
  ) then
    alter table public.reward_redemptions
      add constraint reward_redemptions_min_price_inr
      check (qualifying_garment_price_inr is null or qualifying_garment_price_inr >= 350.00);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'reward_redemptions_discount_percent_50'
  ) then
    alter table public.reward_redemptions
      add constraint reward_redemptions_discount_percent_50
      check (discount_percent = 50);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'reward_redemptions_single_garment_only'
  ) then
    alter table public.reward_redemptions
      add constraint reward_redemptions_single_garment_only
      check (applied_garment_count = 1);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'reward_redemptions_discount_amounts_valid'
  ) then
    alter table public.reward_redemptions
      add constraint reward_redemptions_discount_amounts_valid
      check (
        (qualifying_garment_price_inr is null and discount_amount_inr is null and final_garment_price_inr is null)
        or (
          qualifying_garment_price_inr >= 350.00
          and discount_amount_inr >= 175.00
          and final_garment_price_inr >= 175.00
          and discount_amount_inr + final_garment_price_inr = qualifying_garment_price_inr
        )
      );
  end if;
end
$$;

-- ----------------------------------------------------------------------------
-- 3. Merchant Read-Only QR Token Inspection RPC (Does Not Consume Token)
-- ----------------------------------------------------------------------------
create or replace function public.inspect_card_qr_token(
  p_qr_token text
)
returns table (
  token_id uuid,
  purpose public.qr_token_purpose,
  expires_at timestamptz,
  loyalty_card_id uuid,
  public_card_id text,
  customer_name text,
  shop_id uuid,
  shop_name text,
  program_id uuid,
  program_name text,
  current_stamps integer,
  stamps_required integer,
  reward_title text,
  reward_description text,
  reward_eligible boolean
)
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_merchant_id uuid;
  v_merchant_role public.user_role;
  v_token_clean text;
  v_token_hash text;
  v_qr public.card_qr_tokens%rowtype;
  v_card public.loyalty_cards%rowtype;
  v_program public.loyalty_programs%rowtype;
  v_shop public.shops%rowtype;
  v_customer_name text;
begin
  v_merchant_id := auth.uid();
  if v_merchant_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select p.role into v_merchant_role
  from public.profiles p
  where p.id = v_merchant_id;

  if v_merchant_role is distinct from 'merchant' then
    raise exception 'Only authenticated merchants can inspect customer QR tokens' using errcode = '42501';
  end if;

  v_token_clean := trim(coalesce(p_qr_token, ''));
  if char_length(v_token_clean) < 16 then
    raise exception 'Invalid QR token format' using errcode = '22023';
  end if;

  v_token_hash := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(v_token_clean, 'UTF8')), 'hex');

  select t.* into v_qr
  from public.card_qr_tokens t
  where t.token_hash = v_token_hash;

  if not found then
    raise exception 'QR token not found or invalid' using errcode = 'P0002';
  end if;

  if v_qr.revoked_at is not null then
    raise exception 'QR token has been revoked' using errcode = 'P0001';
  end if;

  if v_qr.consumed_at is not null then
    raise exception 'QR token has already been used' using errcode = 'P0001';
  end if;

  if v_qr.expires_at <= pg_catalog.now() then
    raise exception 'QR token has expired' using errcode = 'P0001';
  end if;

  select lc.* into v_card
  from public.loyalty_cards lc
  where lc.id = v_qr.loyalty_card_id;

  select lp.* into v_program
  from public.loyalty_programs lp
  where lp.id = v_card.program_id;

  select s.* into v_shop
  from public.shops s
  where s.id = v_program.shop_id;

  if v_shop.owner_id is distinct from v_merchant_id then
    raise exception 'Forbidden: card does not belong to a shop owned by this merchant' using errcode = '42501';
  end if;

  if v_card.customer_id = v_merchant_id then
    raise exception 'Merchants cannot scan their own loyalty card' using errcode = '42501';
  end if;

  if v_shop.status <> 'active' or v_program.is_active is not true or v_card.status <> 'active' then
    raise exception 'Shop, loyalty programme, or card is not active' using errcode = 'P0001';
  end if;

  select coalesce(nullif(trim(p.full_name), ''), 'Customer')
  into v_customer_name
  from public.profiles p
  where p.id = v_card.customer_id;

  return query
  select
    v_qr.id,
    v_qr.purpose,
    v_qr.expires_at,
    v_card.id,
    v_card.public_card_id,
    v_customer_name,
    v_shop.id,
    v_shop.shop_name,
    v_program.id,
    v_program.program_name,
    v_card.current_stamps,
    v_program.stamps_required,
    v_program.reward_title,
    v_program.reward_description,
    (v_card.current_stamps >= v_program.stamps_required);
end;
$$;

-- ----------------------------------------------------------------------------
-- 4. Harden `redeem_reward` to Enforce ₹350 Minimum & 50% Single-Garment Rule
-- ----------------------------------------------------------------------------
drop function if exists public.redeem_reward(text, text);

create or replace function public.redeem_reward(
  p_qr_token text,
  p_redemption_reference text,
  p_qualifying_garment_price_inr numeric
)
returns table (
  redemption_id uuid,
  loyalty_card_id uuid,
  public_card_id text,
  stamps_deducted integer,
  remaining_stamps integer,
  reward_description text,
  qualifying_garment_price_inr numeric,
  discount_percent integer,
  discount_amount_inr numeric,
  final_garment_price_inr numeric,
  applied_garment_count integer,
  verification_mode public.purchase_verification_status,
  status public.redemption_status,
  redeemed_at timestamptz
)
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_merchant_id uuid;
  v_merchant_role public.user_role;
  v_token_clean text;
  v_token_hash text;
  v_ref_clean text;
  v_price numeric(10, 2);
  v_discount numeric(10, 2);
  v_final_price numeric(10, 2);
  v_qr public.card_qr_tokens%rowtype;
  v_card public.loyalty_cards%rowtype;
  v_program public.loyalty_programs%rowtype;
  v_shop public.shops%rowtype;
  v_redemption public.reward_redemptions%rowtype;
  v_reward_text text;
begin
  v_merchant_id := auth.uid();
  if v_merchant_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select p.role into v_merchant_role
  from public.profiles p
  where p.id = v_merchant_id;

  if v_merchant_role is distinct from 'merchant' then
    raise exception 'Only authenticated merchants can authorize reward redemptions' using errcode = '42501';
  end if;

  v_token_clean := trim(coalesce(p_qr_token, ''));
  v_ref_clean := trim(coalesce(p_redemption_reference, ''));

  if char_length(v_token_clean) < 16 then
    raise exception 'Invalid QR token' using errcode = '22023';
  end if;

  if char_length(v_ref_clean) < 6 then
    raise exception 'p_redemption_reference is mandatory and must be at least 6 characters' using errcode = '22023';
  end if;

  if p_qualifying_garment_price_inr is null then
    raise exception 'Regular stitching price (INR) for the single qualifying garment is required' using errcode = '22023';
  end if;

  v_price := round(p_qualifying_garment_price_inr, 2);
  if v_price < 350.00 then
    raise exception 'Minimum regular stitching price of ₹350 is required for reward redemption' using errcode = '22023';
  end if;

  if v_price > 100000.00 then
    raise exception 'Qualifying garment price exceeds allowed limit' using errcode = '22023';
  end if;

  -- Server-calculated 50% discount on ONE qualifying garment only
  v_discount := round(v_price * 0.50, 2);
  v_final_price := v_price - v_discount;

  v_token_hash := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(v_token_clean, 'UTF8')), 'hex');

  -- 1. Lock short-lived QR token
  select t.* into v_qr
  from public.card_qr_tokens t
  where t.token_hash = v_token_hash
  for update;

  if not found then
    raise exception 'QR token not found or invalid' using errcode = 'P0002';
  end if;

  if v_qr.purpose <> 'reward_redeem' then
    raise exception 'QR token is not authorized for reward redemption' using errcode = '42501';
  end if;

  if v_qr.revoked_at is not null then
    raise exception 'QR token has been revoked' using errcode = 'P0001';
  end if;

  if v_qr.consumed_at is not null then
    raise exception 'QR token has already been used' using errcode = 'P0001';
  end if;

  if v_qr.expires_at <= pg_catalog.now() then
    raise exception 'QR token has expired' using errcode = 'P0001';
  end if;

  -- 2. Lock card, then programme & shop FOR SHARE
  select lc.* into v_card
  from public.loyalty_cards lc
  where lc.id = v_qr.loyalty_card_id
  for update;

  select lp.* into v_program
  from public.loyalty_programs lp
  where lp.id = v_card.program_id
  for share;

  select s.* into v_shop
  from public.shops s
  where s.id = v_program.shop_id
  for share;

  -- 3. Ownership and self-redemption checks
  if v_shop.owner_id is distinct from v_merchant_id then
    raise exception 'Forbidden: card does not belong to a shop owned by this merchant' using errcode = '42501';
  end if;

  if v_card.customer_id = v_merchant_id then
    raise exception 'Merchants cannot redeem rewards on their own loyalty card' using errcode = '42501';
  end if;

  if v_shop.status <> 'active' or v_program.is_active is not true or v_card.status <> 'active' then
    raise exception 'Shop, programme, or card is not active' using errcode = 'P0001';
  end if;

  if v_card.current_stamps < v_program.stamps_required then
    raise exception 'Insufficient stamps to redeem reward' using errcode = 'P0001';
  end if;

  -- 4. Reject duplicate redemption reference inside lock scope
  if exists (
    select 1
    from public.reward_redemptions rr
    where rr.redemption_reference = v_ref_clean
  ) then
    raise exception 'Duplicate redemption reference' using errcode = '23505';
  end if;

  v_reward_text := coalesce(nullif(trim(v_program.reward_description), ''), v_program.reward_title);

  -- 5. Consume token, deduct required stamps atomically, and log single-garment redemption
  update public.card_qr_tokens
  set
    consumed_at = pg_catalog.now(),
    consumed_by_merchant_id = v_merchant_id
  where id = v_qr.id;

  update public.loyalty_cards lc
  set
    current_stamps = lc.current_stamps - v_program.stamps_required,
    updated_at = pg_catalog.now()
  where lc.id = v_card.id
  returning lc.* into v_card;

  insert into public.reward_redemptions (
    loyalty_card_id,
    merchant_id,
    reward_description,
    stamps_deducted,
    redemption_reference,
    status,
    qr_token_id,
    qualifying_garment_price_inr,
    discount_percent,
    discount_amount_inr,
    final_garment_price_inr,
    applied_garment_count,
    verification_mode
  )
  values (
    v_card.id,
    v_merchant_id,
    v_reward_text,
    v_program.stamps_required,
    v_ref_clean,
    'redeemed',
    v_qr.id,
    v_price,
    50,
    v_discount,
    v_final_price,
    1,
    'merchant_demo_unverified'
  )
  returning * into v_redemption;

  return query
  select
    v_redemption.id,
    v_card.id,
    v_card.public_card_id,
    v_redemption.stamps_deducted,
    v_card.current_stamps,
    v_redemption.reward_description,
    v_redemption.qualifying_garment_price_inr,
    v_redemption.discount_percent,
    v_redemption.discount_amount_inr,
    v_redemption.final_garment_price_inr,
    v_redemption.applied_garment_count,
    v_redemption.verification_mode,
    v_redemption.status,
    v_redemption.redeemed_at;
end;
$$;

alter function public.inspect_card_qr_token(text) owner to postgres;
alter function public.redeem_reward(text, text, numeric) owner to postgres;

revoke all on function public.inspect_card_qr_token(text) from public, anon;
grant execute on function public.inspect_card_qr_token(text) to authenticated;

revoke all on function public.redeem_reward(text, text, numeric) from public, anon;
grant execute on function public.redeem_reward(text, text, numeric) to authenticated;

commit;
