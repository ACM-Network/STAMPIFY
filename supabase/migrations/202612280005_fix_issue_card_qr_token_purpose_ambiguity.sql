-- ============================================================================
-- STAMPIFY Phase 5B Hotfix Migration: Qualify `card_qr_tokens` Columns in
-- `public.issue_card_qr_token`
-- Migration: 202612280005_fix_issue_card_qr_token_purpose_ambiguity.sql
--
-- Applies on top of:
--   1. 202612280001_initial_schema.sql
--   2. 202612280002_security_hardening.sql
--   3. 202612280003_explicit_table_grants.sql
--   4. 202612280004_phase5b_enrollment_and_redemption_rules.sql
-- ============================================================================

begin;

-- Customer generates a short-lived, single-use QR token (plaintext returned once; SHA-256 stored)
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
  update public.card_qr_tokens as cqt
  set revoked_at = pg_catalog.now()
  where cqt.loyalty_card_id = v_card.id
    and cqt.purpose = p_purpose
    and cqt.consumed_at is null
    and cqt.revoked_at is null;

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

alter function public.issue_card_qr_token(uuid, public.qr_token_purpose, integer) owner to postgres;
revoke all on function public.issue_card_qr_token(uuid, public.qr_token_purpose, integer) from public, anon;
grant execute on function public.issue_card_qr_token(uuid, public.qr_token_purpose, integer) to authenticated;

commit;
