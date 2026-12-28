# STAMPIFY Backend Security Architecture

> **Verification Status:** This security design has been implemented in versioned SQL migrations and TypeScript definitions, and statically verified against TypeScript and Vite production builds. It has **not** yet been executed against a live Supabase PostgreSQL instance.

---

## Migration Execution Order

Apply migrations sequentially on a clean database (or append `0002` on top of an already-applied `0001`):

1. `supabase/migrations/202612280001_initial_schema.sql`
2. `supabase/migrations/202612280002_security_hardening.sql`

---

## Purchase Verification Boundary (Important Business Rule)

**A unique transaction reference (`transaction_reference` / `p_idempotency_key`) is NOT proof of purchase.**

Until a real POS or payment gateway webhook integration is implemented:

- Client-invoked stamp issuance uses **`public.award_stamps_merchant_demo`** and is explicitly labeled as **merchant-authorized demo verification**.
- Every row created through `award_stamps_merchant_demo` is permanently tagged in `public.stamp_transactions` with:
  - `verification_mode = 'merchant_demo_unverified'`
  - `verified_by_system = false`
  - `external_receipt_id = NULL`
- System-verified purchases (`verification_mode IN ('pos_webhook_verified', 'payment_gateway_verified')`, `verified_by_system = true`, non-null unique `external_receipt_id`) can **only** be recorded by **`public.award_stamps_pos_verified`**, whose execution is restricted strictly to `service_role` (for future Edge Functions / backend webhook handlers). Authenticated merchants and customers cannot invoke `award_stamps_pos_verified` or satisfy the `stamp_transactions_verification_consistency` check constraint directly.

---

## Ephemeral Single-Use QR Token Architecture

Static `loyalty_cards.public_card_id` values are **never** accepted as bearer credentials for awarding stamps or redeeming rewards:

1. The customer invokes `public.issue_card_qr_token(p_card_id, p_purpose, p_ttl_seconds)` (`30..300` seconds TTL).
2. PostgreSQL generates a 366-bit opaque token (`STMPQ-` + three `pg_catalog.gen_random_uuid()` CSPRNG UUIDv4 values), revokes prior unconsumed tokens for `(card, purpose)` by setting `revoked_at = now()`, stores only the **SHA-256 hash** in `public.card_qr_tokens`, and returns the plaintext token once to the customer.
3. Merchants cannot query `public.card_qr_tokens` via RLS (`card_qr_tokens_select_own_customer` limits reads to the owning customer or admin).
4. `award_stamps_merchant_demo` (`purpose = 'stamp_earn'`) and `redeem_reward` (`purpose = 'reward_redeem'`) hash the scanned token, lock the token row `FOR UPDATE`, verify non-revocation (`revoked_at IS NULL`), non-consumption (`consumed_at IS NULL`), and expiry (`expires_at > now()`), and mark `consumed_at = now()` + `consumed_by_merchant_id` atomically in the same transaction.

---

## Mandatory Redemption Idempotency

- `public.redeem_reward(p_qr_token, p_redemption_reference)` requires both a single-use `'reward_redeem'` QR token **and** a mandatory non-null `p_redemption_reference` (`>= 6` chars).
- `public.reward_redemptions.redemption_reference` is `NOT NULL UNIQUE`, preventing `NULL` retries from double-redeeming when a card holds ≥ 2× `stamps_required`.

---

## Role, Privilege, and Concurrency Hardening

- **Server-enforced roles:** `handle_new_user()` assigns `'customer'`; `guard_profile_updates()` and column-level `GRANT UPDATE (full_name)` prevent client role escalation.
- **No self-stamping / self-redemption:** `guard_loyalty_card_insert()` blocks shop owners from creating customer cards for their own shops, and both `award_stamps_*` and `redeem_reward` reject `v_card.customer_id = v_merchant_id`.
- **Non-exposed helper schema:** `internal.is_admin()`, `internal.is_merchant()`, `internal.is_customer()`, `internal.owns_shop(uuid)`, and `internal.is_active_shop(uuid)` reside in `internal` (outside PostgREST `public` RPC exposure).
- **Hardened `SECURITY DEFINER` posture:** Every `SECURITY DEFINER` and trigger function pins `SET search_path = pg_catalog, public, pg_temp`, sets explicit `OWNER TO postgres`, and revokes `PUBLIC` / `anon` execution where not needed.
- **Program immutability & versioning:** `guard_loyalty_program_updates()` blocks `stamps_required` edits once `loyalty_cards` exist; merchants use `public.create_loyalty_program_version(...)` instead (enforced linear chain via partial unique index `uq_loyalty_programs_supersedes_program_id` + `FOR UPDATE` locking). Suspended shops cannot modify shops or loyalty programs.
- **Consistent row locking:** Card creation locks `loyalty_programs` and `shops` `FOR SHARE`; stamping and redemption lock `card_qr_tokens FOR UPDATE`, `loyalty_cards FOR UPDATE`, and `loyalty_programs` + `shops` `FOR SHARE`.
- **Restricted public discovery & moderation audit:** `anon` privileges on `public.shops` and `public.loyalty_cards` are revoked (and write privileges on `public.loyalty_programs` are revoked from `anon`). `anon` queries `public.public_shops_directory` (omitting `owner_id`) and active `public.loyalty_programs`, while `public.shop_moderation_logs` records all shop creation and admin status changes via `audit_shop_status_change()` and `moderate_shop_status()`.
- **Client env guard:** [env.ts](../src/lib/supabase/env.ts) requires `https://` in production builds and rejects `sb_secret_` or `service_role` JWTs in `VITE_SUPABASE_ANON_KEY`.
