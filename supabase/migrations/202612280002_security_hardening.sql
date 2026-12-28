-- ============================================================================
-- STAMPIFY Phase 2 Security Hardening Migration
-- Migration: 202612280002_security_hardening.sql
--
-- Applies on top of: 202612280001_initial_schema.sql
-- Addresses all HIGH, MEDIUM, and LOW findings from the Phase 2 security audit:
--   - Separates idempotency from verified POS/payment proof
--   - Replaces static public_card_id bearer flow with short-lived, single-use
--     SHA-256-hashed QR tokens (card_qr_tokens)
--   - Requires non-null unique redemption_reference in redeem_reward
--   - Moves internal RLS helpers to non-exposed `internal` schema
--   - Hardens search_path (`pg_catalog, public, pg_temp`) and ownership on all functions
--   - Prevents merchants from stamping/redeeming their own cards
--   - Locks loyalty_programs.stamps_required once cards exist (program versioning)
--   - Blocks suspended shops from modifying loyalty programs
--   - Adds FOR SHARE locking on loyalty_programs and shops during transactions
--   - Restricts anonymous shop discovery to public_shops_directory (omits owner_id)
--   - Adds shop_moderation_logs audit trail for admin approvals/suspensions
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 1. Non-Exposed Internal Schema for RLS Helper Functions
-- ----------------------------------------------------------------------------
create schema if not exists internal;
revoke all on schema internal from public;
grant usage on schema internal to anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 2. Additional Enum Types
-- ----------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_type where typname = 'purchase_verification_status') then
    create type public.purchase_verification_status as enum (
      'merchant_demo_unverified',
      'pos_webhook_verified',
      'payment_gateway_verified'
    );
  end if;

  if not exists (select 1 from pg_type where typname = 'qr_token_purpose') then
    create type public.qr_token_purpose as enum ('stamp_earn', 'reward_redeem');
  end if;
end
$$;

-- ----------------------------------------------------------------------------
-- 3. New Security & Audit Tables
-- ----------------------------------------------------------------------------

-- 3.1 Short-lived, single-use, customer-issued QR tokens (stored as SHA-256 hashes)
create table if not exists public.card_qr_tokens (
  id uuid primary key default gen_random_uuid(),
  loyalty_card_id uuid not null references public.loyalty_cards (id) on delete cascade,
  customer_id uuid not null references public.profiles (id) on delete cascade,
  purpose public.qr_token_purpose not null,
  token_hash text not null,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  consumed_at timestamptz,
  consumed_by_merchant_id uuid references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  constraint card_qr_tokens_token_hash_unique unique (token_hash),
  constraint card_qr_tokens_hash_format check (char_length(token_hash) = 64),
  constraint card_qr_tokens_ttl_window check (
    expires_at > created_at
    and expires_at <= created_at + interval '10 minutes'
  )
);

create index if not exists idx_card_qr_tokens_card_purpose
  on public.card_qr_tokens (loyalty_card_id, purpose, created_at desc);
create index if not exists idx_card_qr_tokens_expires_at
  on public.card_qr_tokens (expires_at)
  where consumed_at is null and revoked_at is null;

-- 3.2 Moderation audit trail for shop creation and admin status transitions
create table if not exists public.shop_moderation_logs (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  acted_by uuid references public.profiles (id) on delete set null,
  previous_status public.shop_status,
  new_status public.shop_status not null,
  reason text,
  created_at timestamptz not null default now(),
  constraint shop_moderation_logs_reason_length check (reason is null or char_length(reason) <= 500)
);

create index if not exists idx_shop_moderation_logs_shop_created
  on public.shop_moderation_logs (shop_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 4. Schema Hardening on Existing Tables
-- ----------------------------------------------------------------------------

-- 4.1 Program versioning columns on loyalty_programs
alter table public.loyalty_programs
  add column if not exists version integer not null default 1,
  add column if not exists supersedes_program_id uuid references public.loyalty_programs (id) on delete set null;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'loyalty_programs_version_positive'
  ) then
    alter table public.loyalty_programs
      add constraint loyalty_programs_version_positive check (version >= 1);
  end if;
end
$$;

create unique index if not exists uq_loyalty_programs_supersedes_program_id
  on public.loyalty_programs (supersedes_program_id)
  where supersedes_program_id is not null;

-- 4.2 Separate idempotency (transaction_reference) from POS/payment verification on stamp_transactions
alter table public.stamp_transactions
  add column if not exists verification_mode public.purchase_verification_status not null default 'merchant_demo_unverified',
  add column if not exists external_receipt_id text,
  add column if not exists verified_by_system boolean not null default false,
  add column if not exists qr_token_id uuid references public.card_qr_tokens (id) on delete restrict;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'stamp_transactions_external_receipt_unique'
  ) then
    alter table public.stamp_transactions
      add constraint stamp_transactions_external_receipt_unique unique (external_receipt_id);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'stamp_transactions_verification_consistency'
  ) then
    alter table public.stamp_transactions
      add constraint stamp_transactions_verification_consistency check (
        (verification_mode = 'merchant_demo_unverified' and verified_by_system = false)
        or (
          verification_mode in ('pos_webhook_verified', 'payment_gateway_verified')
          and verified_by_system = true
          and external_receipt_id is not null
          and char_length(trim(external_receipt_id)) >= 6
        )
      );
  end if;
end
$$;

-- 4.3 Mandatory non-null redemption_reference on reward_redemptions + qr_token_id audit link
update public.reward_redemptions
set redemption_reference = 'MIG-' || id::text
where redemption_reference is null;

alter table public.reward_redemptions
  alter column redemption_reference set not null,
  add column if not exists qr_token_id uuid references public.card_qr_tokens (id) on delete restrict;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'reward_redemptions_reference_length'
  ) then
    alter table public.reward_redemptions
      add constraint reward_redemptions_reference_length check (char_length(trim(redemption_reference)) >= 6);
  end if;
end
$$;

-- ----------------------------------------------------------------------------
-- 5. Hardened Internal RLS Helpers (Non-Exposed Schema)
-- ----------------------------------------------------------------------------
create or replace function internal.is_admin()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

create or replace function internal.is_merchant()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'merchant'
  );
$$;

create or replace function internal.is_customer()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'customer'
  );
$$;

create or replace function internal.owns_shop(p_shop_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  select exists (
    select 1
    from public.shops
    where id = p_shop_id
      and owner_id = auth.uid()
  );
$$;

create or replace function internal.is_active_shop(p_shop_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  select exists (
    select 1
    from public.shops
    where id = p_shop_id
      and status = 'active'
  );
$$;

alter function internal.is_admin() owner to postgres;
alter function internal.is_merchant() owner to postgres;
alter function internal.is_customer() owner to postgres;
alter function internal.owns_shop(uuid) owner to postgres;
alter function internal.is_active_shop(uuid) owner to postgres;

revoke all on function internal.is_admin() from public;
revoke all on function internal.is_merchant() from public;
revoke all on function internal.is_customer() from public;
revoke all on function internal.owns_shop(uuid) from public;
revoke all on function internal.is_active_shop(uuid) from public;

grant execute on function internal.is_admin() to authenticated;
grant execute on function internal.is_merchant() to authenticated;
grant execute on function internal.is_customer() to authenticated;
grant execute on function internal.owns_shop(uuid) to authenticated;
grant execute on function internal.is_active_shop(uuid) to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 6. Harden Existing Trigger Functions & Add Integrity/Audit Triggers
-- ----------------------------------------------------------------------------

-- 6.1 Harden search_path on existing functions
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog, public, pg_temp
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_full_name text;
begin
  v_full_name := coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), '');

  insert into public.profiles (id, full_name, role)
  values (new.id, left(v_full_name, 120), 'customer')
  on conflict (id) do nothing;

  return new;
end;
$$;

alter function public.handle_new_user() owner to postgres;

create or replace function public.guard_profile_updates()
returns trigger
language plpgsql
set search_path = pg_catalog, public, pg_temp
as $$
begin
  if auth.uid() is not null then
    if new.id is distinct from old.id then
      raise exception 'Profile id cannot be modified' using errcode = '42501';
    end if;
    if new.role is distinct from old.role then
      raise exception 'Profile role cannot be modified from client requests' using errcode = '42501';
    end if;
    if new.created_at is distinct from old.created_at then
      raise exception 'Profile created_at cannot be modified' using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

-- 6.2 Harden shop update guard (uses internal.is_admin() and locks suspended shops for owners)
create or replace function public.guard_shop_updates()
returns trigger
language plpgsql
set search_path = pg_catalog, public, pg_temp
as $$
begin
  if auth.uid() is not null and not internal.is_admin() then
    if old.status = 'suspended' then
      raise exception 'Suspended shops cannot be modified by owners' using errcode = '42501';
    end if;
    if new.owner_id is distinct from old.owner_id then
      raise exception 'Shop owner_id cannot be reassigned' using errcode = '42501';
    end if;
    if new.status is distinct from old.status then
      raise exception 'Shop status can only be changed by an administrator' using errcode = '42501';
    end if;
    if new.created_at is distinct from old.created_at then
      raise exception 'Shop created_at cannot be modified' using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

-- 6.3 Force server-generated public_card_id and lock loyalty_programs row FOR SHARE on card creation
create or replace function public.guard_loyalty_card_insert()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_shop_owner uuid;
  v_shop_status public.shop_status;
  v_program_active boolean;
begin
  if auth.uid() is not null then
    if new.current_stamps <> 0 or new.total_stamps_earned <> 0 or new.status <> 'active' then
      raise exception 'Initial loyalty card stamps must be 0 and status must be active' using errcode = '42501';
    end if;
  end if;

  -- Always generate public_card_id server-side; ignore any client-supplied value
  new.public_card_id := 'STMP-' || upper(substr(replace(pg_catalog.gen_random_uuid()::text, '-', ''), 1, 12));

  -- Lock parent program and shop FOR SHARE to serialize against threshold edits
  select lp.is_active, s.owner_id, s.status
  into v_program_active, v_shop_owner, v_shop_status
  from public.loyalty_programs lp
  join public.shops s on s.id = lp.shop_id
  where lp.id = new.program_id
  for share of lp, s;

  if not found or v_program_active is not true or v_shop_status <> 'active' then
    raise exception 'Cannot join an inactive or unapproved loyalty program' using errcode = 'P0001';
  end if;

  if new.customer_id = v_shop_owner then
    raise exception 'Shop owners cannot create customer loyalty cards for their own shop' using errcode = '42501';
  end if;

  return new;
end;
$$;

alter function public.guard_loyalty_card_insert() owner to postgres;

drop trigger if exists trg_01_loyalty_cards_guard_insert on public.loyalty_cards;
create trigger trg_01_loyalty_cards_guard_insert
  before insert on public.loyalty_cards
  for each row execute function public.guard_loyalty_card_insert();

-- 6.4 Prevent modifying stamps_required once customers have joined a program; block suspended shops
create or replace function public.guard_loyalty_program_updates()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_shop_status public.shop_status;
begin
  select s.status into v_shop_status
  from public.shops s
  where s.id = old.shop_id
  for share of s;

  if auth.uid() is not null and not internal.is_admin() then
    if v_shop_status = 'suspended' then
      raise exception 'Loyalty programs cannot be modified while the shop is suspended' using errcode = '42501';
    end if;
    if new.shop_id is distinct from old.shop_id then
      raise exception 'Program shop_id cannot be reassigned' using errcode = '42501';
    end if;
    if new.version is distinct from old.version or new.supersedes_program_id is distinct from old.supersedes_program_id then
      raise exception 'Program version lineage cannot be edited directly' using errcode = '42501';
    end if;
    if new.created_at is distinct from old.created_at then
      raise exception 'Program created_at cannot be modified' using errcode = '42501';
    end if;
  end if;

  if new.stamps_required is distinct from old.stamps_required then
    if exists (
      select 1
      from public.loyalty_cards lc
      where lc.program_id = old.id
    ) then
      raise exception 'Cannot change stamps_required after customers have joined this program; create a new program version instead'
        using errcode = 'P0001';
    end if;
  end if;

  return new;
end;
$$;

alter function public.guard_loyalty_program_updates() owner to postgres;

drop trigger if exists trg_01_loyalty_programs_guard_update on public.loyalty_programs;
create trigger trg_01_loyalty_programs_guard_update
  before update on public.loyalty_programs
  for each row execute function public.guard_loyalty_program_updates();

-- Ensure updated_at runs after guard on loyalty_programs
drop trigger if exists trg_loyalty_programs_updated_at on public.loyalty_programs;
drop trigger if exists trg_02_loyalty_programs_updated_at on public.loyalty_programs;
create trigger trg_02_loyalty_programs_updated_at
  before update on public.loyalty_programs
  for each row execute function public.set_updated_at();

-- 6.5 Audit shop creation and status transitions automatically
create or replace function public.audit_shop_status_change()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_reason text;
begin
  v_reason := nullif(trim(coalesce(pg_catalog.current_setting('stampify.moderation_reason', true), '')), '');

  if tg_op = 'INSERT' then
    insert into public.shop_moderation_logs (shop_id, acted_by, previous_status, new_status, reason)
    values (new.id, auth.uid(), null, new.status, coalesce(v_reason, 'Initial shop submission'));
  elsif tg_op = 'UPDATE' and new.status is distinct from old.status then
    insert into public.shop_moderation_logs (shop_id, acted_by, previous_status, new_status, reason)
    values (new.id, auth.uid(), old.status, new.status, v_reason);
  end if;

  return new;
end;
$$;

alter function public.audit_shop_status_change() owner to postgres;

drop trigger if exists trg_03_shops_audit_status on public.shops;
create trigger trg_03_shops_audit_status
  after insert or update of status on public.shops
  for each row execute function public.audit_shop_status_change();

-- ----------------------------------------------------------------------------
-- 7. Updated RLS Policies & Public Discovery View
-- ----------------------------------------------------------------------------

-- 7.1 profiles
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin"
  on public.profiles
  for select
  to authenticated
  using (id = auth.uid() or internal.is_admin());

-- 7.2 shops: restrict direct table SELECT to authenticated users; anon uses public_shops_directory view
revoke all on public.shops from anon;
drop policy if exists "shops_select_active_owner_or_admin" on public.shops;
create policy "shops_select_active_owner_or_admin"
  on public.shops
  for select
  to authenticated
  using (
    status = 'active'
    or owner_id = auth.uid()
    or internal.is_admin()
  );

drop policy if exists "shops_insert_merchant_owner" on public.shops;
create policy "shops_insert_merchant_owner"
  on public.shops
  for insert
  to authenticated
  with check (
    owner_id = auth.uid()
    and internal.is_merchant()
    and status = 'pending'
  );

drop policy if exists "shops_update_owner_or_admin" on public.shops;
create policy "shops_update_owner_or_admin"
  on public.shops
  for update
  to authenticated
  using (
    (owner_id = auth.uid() and status <> 'suspended')
    or internal.is_admin()
  )
  with check (
    (owner_id = auth.uid() and status <> 'suspended')
    or internal.is_admin()
  );

drop policy if exists "shops_delete_own_pending" on public.shops;
create policy "shops_delete_own_pending"
  on public.shops
  for delete
  to authenticated
  using (owner_id = auth.uid() and status = 'pending');

-- Public discovery view omitting owner_id and internal timestamps/moderation metadata
create or replace view public.public_shops_directory as
select
  s.id,
  s.shop_name,
  s.description,
  s.category,
  s.address,
  s.logo_url,
  s.created_at
from public.shops s
where s.status = 'active';

alter view public.public_shops_directory owner to postgres;
revoke all on public.public_shops_directory from public;
grant select on public.public_shops_directory to anon, authenticated;

-- 7.3 loyalty_programs: block suspended shops from mutating programs; anon has SELECT-only privilege
revoke insert, update, delete on public.loyalty_programs from anon;
grant select on public.loyalty_programs to anon;
drop policy if exists "loyalty_programs_select_active_owner_or_admin" on public.loyalty_programs;
create policy "loyalty_programs_select_active_owner_or_admin"
  on public.loyalty_programs
  for select
  to anon, authenticated
  using (
    (is_active = true and internal.is_active_shop(shop_id))
    or internal.owns_shop(shop_id)
    or internal.is_admin()
  );

drop policy if exists "loyalty_programs_insert_shop_owner" on public.loyalty_programs;
create policy "loyalty_programs_insert_shop_owner"
  on public.loyalty_programs
  for insert
  to authenticated
  with check (
    internal.is_merchant()
    and version = 1
    and supersedes_program_id is null
    and exists (
      select 1
      from public.shops s
      where s.id = loyalty_programs.shop_id
        and s.owner_id = auth.uid()
        and s.status <> 'suspended'
    )
  );

drop policy if exists "loyalty_programs_update_shop_owner" on public.loyalty_programs;
create policy "loyalty_programs_update_shop_owner"
  on public.loyalty_programs
  for update
  to authenticated
  using (
    internal.is_merchant()
    and exists (
      select 1
      from public.shops s
      where s.id = loyalty_programs.shop_id
        and s.owner_id = auth.uid()
        and s.status <> 'suspended'
    )
  )
  with check (
    internal.is_merchant()
    and exists (
      select 1
      from public.shops s
      where s.id = loyalty_programs.shop_id
        and s.owner_id = auth.uid()
        and s.status <> 'suspended'
    )
  );

drop policy if exists "loyalty_programs_delete_shop_owner" on public.loyalty_programs;
create policy "loyalty_programs_delete_shop_owner"
  on public.loyalty_programs
  for delete
  to authenticated
  using (
    internal.is_merchant()
    and exists (
      select 1
      from public.shops s
      where s.id = loyalty_programs.shop_id
        and s.owner_id = auth.uid()
        and s.status <> 'suspended'
    )
  );

-- 7.4 loyalty_cards: enforce customer role & non-self-shop enrollment; revoke anon privileges
revoke all on public.loyalty_cards from anon;
drop policy if exists "loyalty_cards_select_customer_merchant_or_admin" on public.loyalty_cards;
create policy "loyalty_cards_select_customer_merchant_or_admin"
  on public.loyalty_cards
  for select
  to authenticated
  using (
    customer_id = auth.uid()
    or exists (
      select 1
      from public.loyalty_programs lp
      join public.shops s on s.id = lp.shop_id
      where lp.id = loyalty_cards.program_id
        and s.owner_id = auth.uid()
    )
    or internal.is_admin()
  );

drop policy if exists "loyalty_cards_insert_customer_active_program" on public.loyalty_cards;
create policy "loyalty_cards_insert_customer_active_program"
  on public.loyalty_cards
  for insert
  to authenticated
  with check (
    customer_id = auth.uid()
    and internal.is_customer()
    and current_stamps = 0
    and total_stamps_earned = 0
    and status = 'active'
    and exists (
      select 1
      from public.loyalty_programs lp
      join public.shops s on s.id = lp.shop_id
      where lp.id = loyalty_cards.program_id
        and lp.is_active = true
        and s.status = 'active'
        and s.owner_id <> auth.uid()
    )
  );

-- 7.5 stamp_transactions & reward_redemptions
drop policy if exists "stamp_transactions_select_customer_merchant_or_admin" on public.stamp_transactions;
create policy "stamp_transactions_select_customer_merchant_or_admin"
  on public.stamp_transactions
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.loyalty_cards lc
      where lc.id = stamp_transactions.loyalty_card_id
        and lc.customer_id = auth.uid()
    )
    or exists (
      select 1
      from public.loyalty_cards lc
      join public.loyalty_programs lp on lp.id = lc.program_id
      join public.shops s on s.id = lp.shop_id
      where lc.id = stamp_transactions.loyalty_card_id
        and s.owner_id = auth.uid()
    )
    or internal.is_admin()
  );

drop policy if exists "reward_redemptions_select_customer_merchant_or_admin" on public.reward_redemptions;
create policy "reward_redemptions_select_customer_merchant_or_admin"
  on public.reward_redemptions
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.loyalty_cards lc
      where lc.id = reward_redemptions.loyalty_card_id
        and lc.customer_id = auth.uid()
    )
    or exists (
      select 1
      from public.loyalty_cards lc
      join public.loyalty_programs lp on lp.id = lc.program_id
      join public.shops s on s.id = lp.shop_id
      where lc.id = reward_redemptions.loyalty_card_id
        and s.owner_id = auth.uid()
    )
    or internal.is_admin()
  );

-- 7.6 card_qr_tokens RLS (customers may inspect only their own token metadata; merchants cannot query tokens)
alter table public.card_qr_tokens enable row level security;
revoke all on public.card_qr_tokens from anon, authenticated;
grant select on public.card_qr_tokens to authenticated;

drop policy if exists "card_qr_tokens_select_own_customer" on public.card_qr_tokens;
create policy "card_qr_tokens_select_own_customer"
  on public.card_qr_tokens
  for select
  to authenticated
  using (customer_id = auth.uid() or internal.is_admin());

-- 7.7 shop_moderation_logs RLS (owners & admins may read; nobody writes directly from client)
alter table public.shop_moderation_logs enable row level security;
revoke all on public.shop_moderation_logs from anon, authenticated;
grant select on public.shop_moderation_logs to authenticated;

drop policy if exists "shop_moderation_logs_select_owner_or_admin" on public.shop_moderation_logs;
create policy "shop_moderation_logs_select_owner_or_admin"
  on public.shop_moderation_logs
  for select
  to authenticated
  using (internal.owns_shop(shop_id) or internal.is_admin());

-- ----------------------------------------------------------------------------
-- 8. Drop Deprecated Public Helper & Static-Card RPC Signatures
-- ----------------------------------------------------------------------------
drop function if exists public.is_admin();
drop function if exists public.is_merchant();
drop function if exists public.owns_shop(uuid);

-- Remove insecure static public_card_id RPCs
drop function if exists public.award_stamps(text, text, integer);
drop function if exists public.redeem_reward(text, text);

-- ----------------------------------------------------------------------------
-- 9. Hardened Server-Side RPC Functions
-- ----------------------------------------------------------------------------

-- 9.1 Customer generates a short-lived, single-use QR token (plaintext returned once; SHA-256 stored)
create or replace function public.issue_card_qr_token(
  p_card_id uuid,
  p_purpose public.qr_token_purpose default 'stamp_earn',
  p_ttl_seconds integer default 120
)
returns table (
  token_id uuid,
  qr_token text,
  purpose public.qr_token_purpose,
  expires_at timestamptz
)
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_customer_id uuid;
  v_card public.loyalty_cards%rowtype;
  v_program public.loyalty_programs%rowtype;
  v_shop public.shops%rowtype;
  v_ttl integer;
  v_raw_token text;
  v_token_hash text;
  v_token_row public.card_qr_tokens%rowtype;
begin
  v_customer_id := auth.uid();
  if v_customer_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_card_id is null or p_purpose is null then
    raise exception 'p_card_id and p_purpose are required' using errcode = '22023';
  end if;

  v_ttl := coalesce(p_ttl_seconds, 120);
  if v_ttl < 30 or v_ttl > 300 then
    raise exception 'p_ttl_seconds must be between 30 and 300 seconds' using errcode = '22023';
  end if;

  -- Lock card and verify ownership + active shop/program
  select lc.* into v_card
  from public.loyalty_cards lc
  where lc.id = p_card_id
  for update;

  if not found then
    raise exception 'Loyalty card not found' using errcode = 'P0002';
  end if;

  if v_card.customer_id is distinct from v_customer_id then
    raise exception 'Forbidden: you do not own this loyalty card' using errcode = '42501';
  end if;

  if v_card.status <> 'active' then
    raise exception 'Loyalty card is not active' using errcode = 'P0001';
  end if;

  select lp.* into v_program
  from public.loyalty_programs lp
  where lp.id = v_card.program_id
  for share;

  select s.* into v_shop
  from public.shops s
  where s.id = v_program.shop_id
  for share;

  if v_program.is_active is not true or v_shop.status <> 'active' then
    raise exception 'Loyalty program or shop is not active' using errcode = 'P0001';
  end if;

  if p_purpose = 'reward_redeem' and v_card.current_stamps < v_program.stamps_required then
    raise exception 'Insufficient stamps to generate a reward redemption QR token' using errcode = 'P0001';
  end if;

  -- Revoke prior unconsumed, unrevoked tokens for this card & purpose so only one active QR exists
  update public.card_qr_tokens
  set revoked_at = pg_catalog.now()
  where loyalty_card_id = v_card.id
    and purpose = p_purpose
    and consumed_at is null
    and revoked_at is null;

  -- 366-bit opaque QR token (3 x 122-bit CSPRNG UUIDv4s) using built-in pg_catalog
  v_raw_token := 'STMPQ-' || replace(
    pg_catalog.gen_random_uuid()::text
    || pg_catalog.gen_random_uuid()::text
    || pg_catalog.gen_random_uuid()::text,
    '-',
    ''
  );
  v_token_hash := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(v_raw_token, 'UTF8')), 'hex');

  insert into public.card_qr_tokens (
    loyalty_card_id,
    customer_id,
    purpose,
    token_hash,
    expires_at
  )
  values (
    v_card.id,
    v_customer_id,
    p_purpose,
    v_token_hash,
    pg_catalog.now() + pg_catalog.make_interval(secs => v_ttl)
  )
  returning * into v_token_row;

  return query
  select
    v_token_row.id,
    v_raw_token,
    v_token_row.purpose,
    v_token_row.expires_at;
end;
$$;

-- 9.2 Merchant-authorized DEMO stamp issuance (requires customer's single-use QR token;
-- explicitly marks verification_mode = 'merchant_demo_unverified', verified_by_system = false)
create or replace function public.award_stamps_merchant_demo(
  p_qr_token text,
  p_idempotency_key text,
  p_stamps_to_award integer default 1
)
returns table (
  transaction_id uuid,
  loyalty_card_id uuid,
  public_card_id text,
  stamps_awarded integer,
  current_stamps integer,
  total_stamps_earned integer,
  stamps_required integer,
  reward_available boolean,
  verification_mode public.purchase_verification_status,
  created_at timestamptz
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
  v_idemp_clean text;
  v_qr public.card_qr_tokens%rowtype;
  v_card public.loyalty_cards%rowtype;
  v_program public.loyalty_programs%rowtype;
  v_shop public.shops%rowtype;
  v_tx public.stamp_transactions%rowtype;
begin
  v_merchant_id := auth.uid();
  if v_merchant_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select p.role into v_merchant_role
  from public.profiles p
  where p.id = v_merchant_id;

  if v_merchant_role is distinct from 'merchant' then
    raise exception 'Only authenticated merchants can issue demo stamps' using errcode = '42501';
  end if;

  v_token_clean := trim(coalesce(p_qr_token, ''));
  v_idemp_clean := trim(coalesce(p_idempotency_key, ''));

  if char_length(v_token_clean) < 16 then
    raise exception 'Invalid QR token' using errcode = '22023';
  end if;

  if char_length(v_idemp_clean) < 6 then
    raise exception 'p_idempotency_key must be at least 6 characters' using errcode = '22023';
  end if;

  if p_stamps_to_award is null or p_stamps_to_award < 1 or p_stamps_to_award > 20 then
    raise exception 'p_stamps_to_award must be between 1 and 20' using errcode = '22023';
  end if;

  v_token_hash := pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(v_token_clean, 'UTF8')), 'hex');

  -- 1. Lock short-lived QR token
  select t.* into v_qr
  from public.card_qr_tokens t
  where t.token_hash = v_token_hash
  for update;

  if not found then
    raise exception 'QR token not found or invalid' using errcode = 'P0002';
  end if;

  if v_qr.purpose <> 'stamp_earn' then
    raise exception 'QR token is not authorized for earning stamps' using errcode = '42501';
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

  -- 2. Lock loyalty card, then program and shop FOR SHARE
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

  -- 3. Enforce ownership and prevent self-stamping
  if v_shop.owner_id is distinct from v_merchant_id then
    raise exception 'Forbidden: card does not belong to a shop owned by this merchant' using errcode = '42501';
  end if;

  if v_card.customer_id = v_merchant_id then
    raise exception 'Merchants cannot award stamps on their own loyalty card' using errcode = '42501';
  end if;

  -- 4. Validate active statuses
  if v_shop.status <> 'active' then
    raise exception 'Shop must be active to issue stamps' using errcode = 'P0001';
  end if;

  if v_program.is_active is not true then
    raise exception 'Loyalty program is inactive' using errcode = 'P0001';
  end if;

  if v_card.status <> 'active' then
    raise exception 'Loyalty card is not active' using errcode = 'P0001';
  end if;

  -- 5. Reject duplicate idempotency keys
  if exists (
    select 1
    from public.stamp_transactions st
    where st.transaction_reference = v_idemp_clean
  ) then
    raise exception 'Duplicate idempotency key (transaction_reference)' using errcode = '23505';
  end if;

  -- 6. Consume QR token, increment card stamps, and log unverified demo transaction
  update public.card_qr_tokens
  set
    consumed_at = pg_catalog.now(),
    consumed_by_merchant_id = v_merchant_id
  where id = v_qr.id;

  update public.loyalty_cards lc
  set
    current_stamps = lc.current_stamps + p_stamps_to_award,
    total_stamps_earned = lc.total_stamps_earned + p_stamps_to_award,
    updated_at = pg_catalog.now()
  where lc.id = v_card.id
  returning lc.* into v_card;

  insert into public.stamp_transactions (
    loyalty_card_id,
    merchant_id,
    transaction_reference,
    stamps_awarded,
    verification_mode,
    external_receipt_id,
    verified_by_system,
    qr_token_id
  )
  values (
    v_card.id,
    v_merchant_id,
    v_idemp_clean,
    p_stamps_to_award,
    'merchant_demo_unverified',
    null,
    false,
    v_qr.id
  )
  returning * into v_tx;

  return query
  select
    v_tx.id,
    v_card.id,
    v_card.public_card_id,
    v_tx.stamps_awarded,
    v_card.current_stamps,
    v_card.total_stamps_earned,
    v_program.stamps_required,
    (v_card.current_stamps >= v_program.stamps_required),
    v_tx.verification_mode,
    v_tx.created_at;
end;
$$;

-- 9.3 Future POS / Payment Webhook Verification Boundary (service_role ONLY)
-- Cannot be executed by customers or merchants directly from the frontend.
create or replace function public.award_stamps_pos_verified(
  p_card_id uuid,
  p_idempotency_key text,
  p_external_receipt_id text,
  p_verification_source public.purchase_verification_status,
  p_stamps_to_award integer default 1
)
returns table (
  transaction_id uuid,
  loyalty_card_id uuid,
  stamps_awarded integer,
  current_stamps integer,
  verification_mode public.purchase_verification_status,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_idemp_clean text;
  v_receipt_clean text;
  v_card public.loyalty_cards%rowtype;
  v_program public.loyalty_programs%rowtype;
  v_shop public.shops%rowtype;
  v_tx public.stamp_transactions%rowtype;
begin
  if p_verification_source not in ('pos_webhook_verified', 'payment_gateway_verified') then
    raise exception 'p_verification_source must be a system-verified POS or payment source' using errcode = '22023';
  end if;

  v_idemp_clean := trim(coalesce(p_idempotency_key, ''));
  v_receipt_clean := trim(coalesce(p_external_receipt_id, ''));

  if char_length(v_idemp_clean) < 6 or char_length(v_receipt_clean) < 6 then
    raise exception 'Idempotency key and external receipt id must be at least 6 characters' using errcode = '22023';
  end if;

  if p_stamps_to_award is null or p_stamps_to_award < 1 or p_stamps_to_award > 20 then
    raise exception 'p_stamps_to_award must be between 1 and 20' using errcode = '22023';
  end if;

  select lc.* into v_card
  from public.loyalty_cards lc
  where lc.id = p_card_id
  for update;

  if not found then
    raise exception 'Loyalty card not found' using errcode = 'P0002';
  end if;

  select lp.* into v_program
  from public.loyalty_programs lp
  where lp.id = v_card.program_id
  for share;

  select s.* into v_shop
  from public.shops s
  where s.id = v_program.shop_id
  for share;

  if v_shop.status <> 'active' or v_program.is_active is not true or v_card.status <> 'active' then
    raise exception 'Shop, program, or card is not active' using errcode = 'P0001';
  end if;

  if v_card.customer_id = v_shop.owner_id then
    raise exception 'Shop owners cannot earn stamps on their own shop card' using errcode = '42501';
  end if;

  update public.loyalty_cards lc
  set
    current_stamps = lc.current_stamps + p_stamps_to_award,
    total_stamps_earned = lc.total_stamps_earned + p_stamps_to_award,
    updated_at = pg_catalog.now()
  where lc.id = v_card.id
  returning lc.* into v_card;

  insert into public.stamp_transactions (
    loyalty_card_id,
    merchant_id,
    transaction_reference,
    stamps_awarded,
    verification_mode,
    external_receipt_id,
    verified_by_system
  )
  values (
    v_card.id,
    v_shop.owner_id,
    v_idemp_clean,
    p_stamps_to_award,
    p_verification_source,
    v_receipt_clean,
    true
  )
  returning * into v_tx;

  return query
  select
    v_tx.id,
    v_card.id,
    v_tx.stamps_awarded,
    v_card.current_stamps,
    v_tx.verification_mode,
    v_tx.created_at;
end;
$$;

-- 9.4 Hardened reward redemption (requires single-use 'reward_redeem' QR token + mandatory reference)
create or replace function public.redeem_reward(
  p_qr_token text,
  p_redemption_reference text
)
returns table (
  redemption_id uuid,
  loyalty_card_id uuid,
  public_card_id text,
  stamps_deducted integer,
  remaining_stamps integer,
  reward_description text,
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

  -- 2. Lock card, then program & shop FOR SHARE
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

  -- 3. Verify ownership and prevent self-redemption
  if v_shop.owner_id is distinct from v_merchant_id then
    raise exception 'Forbidden: card does not belong to a shop owned by this merchant' using errcode = '42501';
  end if;

  if v_card.customer_id = v_merchant_id then
    raise exception 'Merchants cannot redeem rewards on their own loyalty card' using errcode = '42501';
  end if;

  if v_shop.status <> 'active' or v_program.is_active is not true or v_card.status <> 'active' then
    raise exception 'Shop, program, or card is not active' using errcode = 'P0001';
  end if;

  if v_card.current_stamps < v_program.stamps_required then
    raise exception 'Insufficient stamps to redeem reward' using errcode = 'P0001';
  end if;

  -- 4. Duplicate reference check inside lock scope (backed by NOT NULL UNIQUE constraint)
  if exists (
    select 1
    from public.reward_redemptions rr
    where rr.redemption_reference = v_ref_clean
  ) then
    raise exception 'Duplicate redemption reference' using errcode = '23505';
  end if;

  v_reward_text := coalesce(nullif(trim(v_program.reward_description), ''), v_program.reward_title);

  -- 5. Consume token, deduct stamps atomically, and log redemption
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
    qr_token_id
  )
  values (
    v_card.id,
    v_merchant_id,
    v_reward_text,
    v_program.stamps_required,
    v_ref_clean,
    'redeemed',
    v_qr.id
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
    v_redemption.status,
    v_redemption.redeemed_at;
end;
$$;

-- 9.5 Create a new loyalty program version safely without breaking existing customer cards
create or replace function public.create_loyalty_program_version(
  p_source_program_id uuid,
  p_program_name text,
  p_description text,
  p_stamps_required integer,
  p_reward_title text,
  p_reward_description text,
  p_deactivate_previous boolean default true
)
returns public.loyalty_programs
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_merchant_id uuid;
  v_merchant_role public.user_role;
  v_prev public.loyalty_programs%rowtype;
  v_shop public.shops%rowtype;
  v_next public.loyalty_programs%rowtype;
begin
  v_merchant_id := auth.uid();
  if v_merchant_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select p.role into v_merchant_role
  from public.profiles p
  where p.id = v_merchant_id;

  if v_merchant_role is distinct from 'merchant' then
    raise exception 'Only merchants can version loyalty programs' using errcode = '42501';
  end if;

  select lp.* into v_prev
  from public.loyalty_programs lp
  where lp.id = p_source_program_id
  for update;

  if not found then
    raise exception 'Source loyalty program not found' using errcode = 'P0002';
  end if;

  select s.* into v_shop
  from public.shops s
  where s.id = v_prev.shop_id
  for share;

  if v_shop.owner_id is distinct from v_merchant_id then
    raise exception 'Forbidden: you do not own this shop' using errcode = '42501';
  end if;

  if v_shop.status = 'suspended' then
    raise exception 'Suspended shops cannot create loyalty program versions' using errcode = '42501';
  end if;

  if exists (
    select 1
    from public.loyalty_programs lp
    where lp.supersedes_program_id = v_prev.id
  ) then
    raise exception 'Source loyalty program has already been superseded by a newer version'
      using errcode = '23505';
  end if;

  if coalesce(p_deactivate_previous, true) then
    update public.loyalty_programs
    set is_active = false, updated_at = pg_catalog.now()
    where id = v_prev.id;
  end if;

  insert into public.loyalty_programs (
    shop_id,
    program_name,
    description,
    stamps_required,
    reward_title,
    reward_description,
    is_active,
    version,
    supersedes_program_id
  )
  values (
    v_prev.shop_id,
    p_program_name,
    p_description,
    p_stamps_required,
    p_reward_title,
    p_reward_description,
    true,
    v_prev.version + 1,
    v_prev.id
  )
  returning * into v_next;

  return v_next;
end;
$$;

-- 9.6 Admin shop moderation RPC with mandatory audit reason support
create or replace function public.moderate_shop_status(
  p_shop_id uuid,
  p_new_status public.shop_status,
  p_reason text default null
)
returns public.shops
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_admin_id uuid;
  v_shop public.shops%rowtype;
begin
  v_admin_id := auth.uid();
  if v_admin_id is null or not internal.is_admin() then
    raise exception 'Admin privileges required' using errcode = '42501';
  end if;

  if p_new_status is null then
    raise exception 'p_new_status is required' using errcode = '22023';
  end if;

  perform pg_catalog.set_config('stampify.moderation_reason', coalesce(p_reason, ''), true);

  update public.shops s
  set
    status = p_new_status,
    updated_at = pg_catalog.now()
  where s.id = p_shop_id
  returning s.* into v_shop;

  if not found then
    raise exception 'Shop not found' using errcode = 'P0002';
  end if;

  return v_shop;
end;
$$;

-- ----------------------------------------------------------------------------
-- 10. Explicit SECURITY DEFINER Ownership & Least-Privilege Grants
-- ----------------------------------------------------------------------------
alter function public.issue_card_qr_token(uuid, public.qr_token_purpose, integer) owner to postgres;
alter function public.award_stamps_merchant_demo(text, text, integer) owner to postgres;
alter function public.award_stamps_pos_verified(uuid, text, text, public.purchase_verification_status, integer) owner to postgres;
alter function public.redeem_reward(text, text) owner to postgres;
alter function public.create_loyalty_program_version(uuid, text, text, integer, text, text, boolean) owner to postgres;
alter function public.moderate_shop_status(uuid, public.shop_status, text) owner to postgres;

revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.guard_profile_updates() from public, anon, authenticated;
revoke all on function public.guard_shop_updates() from public, anon, authenticated;
revoke all on function public.guard_loyalty_card_insert() from public, anon, authenticated;
revoke all on function public.guard_loyalty_program_updates() from public, anon, authenticated;
revoke all on function public.audit_shop_status_change() from public, anon, authenticated;

revoke all on function public.issue_card_qr_token(uuid, public.qr_token_purpose, integer) from public, anon;
grant execute on function public.issue_card_qr_token(uuid, public.qr_token_purpose, integer) to authenticated;

revoke all on function public.award_stamps_merchant_demo(text, text, integer) from public, anon;
grant execute on function public.award_stamps_merchant_demo(text, text, integer) to authenticated;

-- Future POS/webhook verification RPC is strictly restricted to trusted backend service_role
revoke all on function public.award_stamps_pos_verified(uuid, text, text, public.purchase_verification_status, integer) from public, anon, authenticated;
grant execute on function public.award_stamps_pos_verified(uuid, text, text, public.purchase_verification_status, integer) to service_role;

revoke all on function public.redeem_reward(text, text) from public, anon;
grant execute on function public.redeem_reward(text, text) to authenticated;

revoke all on function public.create_loyalty_program_version(uuid, text, text, integer, text, text, boolean) from public, anon;
grant execute on function public.create_loyalty_program_version(uuid, text, text, integer, text, text, boolean) to authenticated;

revoke all on function public.moderate_shop_status(uuid, public.shop_status, text) from public, anon;
grant execute on function public.moderate_shop_status(uuid, public.shop_status, text) to authenticated;

commit;
