-- ============================================================================
-- STAMPIFY Phase 4B Least-Privilege Table Grants Migration
-- Migration: 202612280003_explicit_table_grants.sql
--
-- Applies on top of:
--   1. 202612280001_initial_schema.sql
--   2. 202612280002_security_hardening.sql
--
-- Purpose:
--   1. Strip overly broad default privileges (e.g., REFERENCES, TRIGGER,
--      TRUNCATE, DELETE, or unintended write rights) from `authenticated` across
--      core domain tables.
--   2. Grant only the exact DML privileges required by the current application
--      queries while preserving all existing RLS policies, triggers, and
--      SECURITY DEFINER RPCs.
--   3. Keep anonymous public shop and active loyalty programme discovery intact.
--
-- Sequence note:
--   All tables in 0001/0002 use `uuid primary key default gen_random_uuid()`,
--   so no PostgreSQL sequences exist and no sequence privileges are granted.
-- ============================================================================

begin;

-- Ensure schema lookup remains available for public discovery and authenticated API calls
grant usage on schema public to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 1. Explicitly Revoke All Table-Level Privileges from `authenticated`
--    (Removes default TRUNCATE, TRIGGER, REFERENCES, DELETE, and any unapproved DML)
-- ----------------------------------------------------------------------------
revoke all on table public.shops from authenticated;
revoke all on table public.loyalty_programs from authenticated;
revoke all on table public.loyalty_cards from authenticated;
revoke all on table public.stamp_transactions from authenticated;
revoke all on table public.reward_redemptions from authenticated;
revoke all on table public.shop_moderation_logs from authenticated;

-- ----------------------------------------------------------------------------
-- 2. Grant Minimal Required Privileges to `authenticated`
-- ----------------------------------------------------------------------------

-- shops:
--   - SELECT: merchants view own shops; customers/admins view per RLS
--   - INSERT: merchants submit new shops with status = 'pending' (RLS enforced)
--   - UPDATE: owners edit non-suspended shop details; admins moderate via RLS/RPC
--   - DELETE omitted: no client delete workflow is implemented in Phase 4B
grant select, insert, update on table public.shops to authenticated;

-- loyalty_programs:
--   - SELECT: discover active programmes or manage own shop's programmes
--   - INSERT: merchants create v1 programmes for their own non-suspended shops
--   - UPDATE: merchants toggle is_active or edit unlocked fields (guard trigger
--     locks stamps_required once loyalty_cards exist)
--   - DELETE omitted: no client delete workflow is implemented; merchants
--     deactivate or version programmes instead
grant select, insert, update on table public.loyalty_programs to authenticated;

-- loyalty_cards:
--   - SELECT only: merchants inspect enrolled card counts per programme (threshold
--     lock indicator), and customers read their own cards once card UI ships.
--   - INSERT/UPDATE/DELETE omitted: card enrollment UI is deferred to a later
--     phase, and stamp counts mutate strictly inside SECURITY DEFINER RPCs.
grant select on table public.loyalty_cards to authenticated;

-- shop_moderation_logs:
--   - SELECT only: shop owners and admins inspect moderation history; rows are
--     written solely by SECURITY DEFINER trigger `audit_shop_status_change()`.
grant select on table public.shop_moderation_logs to authenticated;

-- stamp_transactions & reward_redemptions:
--   - No `authenticated` grants at this stage. Ledger queries are not yet wired
--     into the frontend, and all writes occur inside SECURITY DEFINER RPCs.

-- ----------------------------------------------------------------------------
-- 3. Preserve Anonymous Public Discovery Privileges (Idempotent Safeguard)
-- ----------------------------------------------------------------------------
-- `anon` must continue reading `public.public_shops_directory` (omits owner_id)
-- and active `public.loyalty_programs` (filtered by RLS + `internal.is_active_shop`).
revoke all on table public.shops from anon;
revoke all on table public.loyalty_cards from anon;
revoke all on table public.stamp_transactions from anon;
revoke all on table public.reward_redemptions from anon;
revoke all on table public.shop_moderation_logs from anon;

revoke insert, update, delete, truncate, references, trigger on table public.loyalty_programs from anon;
grant select on table public.loyalty_programs to anon;

revoke all on public.public_shops_directory from public;
grant select on public.public_shops_directory to anon, authenticated;

commit;
