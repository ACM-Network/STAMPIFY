# STAMPIFY

**Digital Loyalty, Simplified.**

STAMPIFY is a multi-shop digital loyalty and rewards platform built with React, TypeScript, Vite, Tailwind CSS, and Supabase (PostgreSQL, Auth, Row Level Security, and atomic RPCs).

---

## Project Status

- **Phase 1 (Complete):** Responsive UI foundation, branding, reusable layout/UI primitives, landing page, auth shells, and Customer/Merchant/Admin dashboard shells.
- **Phase 2 (Complete — Hardened Backend Architecture Ready):** Typed Supabase client foundation, environment validation, versioned PostgreSQL migrations (`0001` initial schema + `0002` security hardening), and TypeScript database definitions.
- **Phase 3 (Next):** Connect live Supabase Auth, role onboarding, shop discovery, ephemeral QR card rendering, and merchant QR stamp/redemption workflows once your Supabase project is linked.

---

## Project Structure

```text
supabase/
├── SECURITY.md                           # Threat model, verification boundary & RLS notes
└── migrations/
    ├── 202612280001_initial_schema.sql   # Core schema, RLS, triggers & baseline RPCs
    └── 202612280002_security_hardening.sql # Ephemeral QR tokens, verification separation & hardening
src/
├── components/
│   ├── layout/                           # DashboardLayout, Navbar, PageHeader, Sidebar
│   └── ui/                               # BrandLogo, Button, EmptyState, LoadingState, StatCard
├── config/
│   └── navigation.ts                     # Portal navigation config
├── layouts/
│   └── AuthLayout.tsx                    # Centered auth layout
├── lib/
│   └── supabase/
│       ├── client.ts                     # Graceful typed Supabase client + requireSupabaseClient()
│       ├── env.ts                        # Public VITE_SUPABASE_* validator (HTTPS & key checks)
│       └── index.ts                      # Barrel exports
├── pages/
│   ├── LandingPage.tsx
│   ├── NotFoundPage.tsx
│   ├── auth/                             # LoginPage, RegisterPage
│   └── dashboards/                       # Customer, Merchant, Admin dashboard shells
├── types/
│   ├── database.ts                       # Typed Supabase Database schema & RPC types
│   └── navigation.ts                     # Navigation & role types
├── App.tsx
├── index.css
├── main.tsx
└── vite-env.d.ts
```

---

## Local Frontend Setup

### Prerequisites

- Node.js 20+ (verified on `v24.21.0`)
- npm 10+ (verified on `11.19.0`)

### Install & Run

```bash
npm install
npm run dev
```

> **Windows PowerShell Note:** If execution policy blocks `npm.ps1`, use `npm.cmd` (for example, `npm.cmd install` and `npm.cmd run dev`).

### Available Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start local Vite dev server |
| `npm run build` | Run `tsc -b` TypeScript check and production Vite bundle |
| `npm run lint` | Run `oxlint` |
| `npm run preview` | Preview production build locally |

---

## Supabase Setup Guide

> **Status:** No live Supabase project is connected in this repository yet. Follow the steps below to provision and connect your project before Phase 3.

### 1. Create a Supabase Project

1. Sign in to [Supabase](https://supabase.com/dashboard) and click **New project**.
2. Choose an organization, enter a project name (e.g., `stampify-dev`), set a strong database password, and select a region close to your users.
3. Wait for the PostgreSQL database and Auth services to finish provisioning.

### 2. Configure Environment Variables

1. In the Supabase Dashboard, navigate to **Project Settings → API**.
2. Copy the **Project URL** and the **anon / public** key.
3. Create a local `.env` file from `.env.example`:

```bash
cp .env.example .env
```

4. Populate `.env`:

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

> **Security Rules:**
> - Never expose a `service_role` or `sb_secret_` key in `.env` variables prefixed with `VITE_` or anywhere in frontend code. `src/lib/supabase/env.ts` rejects secret keys and enforces `https://` in production builds.
> - `src/lib/supabase/client.ts` intentionally initializes to `null` when variables are missing so Phase 1 UI shells remain runnable without crashing.

### 3. Execute the Database Migrations (In Order)

Execute both migrations in exact numerical order:

1. [`supabase/migrations/202612280001_initial_schema.sql`](./supabase/migrations/202612280001_initial_schema.sql)
2. [`supabase/migrations/202612280002_security_hardening.sql`](./supabase/migrations/202612280002_security_hardening.sql)

#### Option A: Supabase Dashboard SQL Editor
1. Open **SQL Editor** in your Supabase Dashboard.
2. Run `202612280001_initial_schema.sql` first, then run `202612280002_security_hardening.sql`.

#### Option B: Supabase CLI
```bash
supabase login
supabase link --project-ref <your-project-ref>
supabase db push
```

---

## Backend Architecture & Security Summary

See [`supabase/SECURITY.md`](./supabase/SECURITY.md) for full details. Key design highlights:

- **Tables & Views:** `profiles`, `shops`, `loyalty_programs` (with `version` / `supersedes_program_id`), `loyalty_cards`, `card_qr_tokens`, `stamp_transactions`, `reward_redemptions`, `shop_moderation_logs`, and `public_shops_directory` (omits `owner_id` for anonymous discovery).
- **Merchant-Authorized Demo vs. POS Verification:** A unique transaction reference is **not** proof of purchase. Until a real POS/payment webhook integration is connected, `award_stamps_merchant_demo` is explicitly labeled as **merchant-authorized demo verification** (`verification_mode = 'merchant_demo_unverified'`, `verified_by_system = false`). Verified POS/payment purchases are isolated behind `award_stamps_pos_verified` (`service_role` only).
- **Short-Lived Single-Use QR Tokens:** Customers mint time-limited (30–300s) single-use QR tokens via `issue_card_qr_token`; only SHA-256 hashes are stored in `card_qr_tokens`, preventing remote stamping or unconsented redemption using static card IDs.
- **Mandatory Redemption References:** `redeem_reward` requires both a valid `'reward_redeem'` QR token and a non-null unique `p_redemption_reference`.
- **Hardened RLS & Functions:** Internal helpers live in the non-exposed `internal` schema; all functions pin `SET search_path = pg_catalog, public, pg_temp`; `SECURITY DEFINER` functions specify `OWNER TO postgres`; merchants cannot stamp/redeem their own cards; suspended shops cannot alter programs; and `stamps_required` cannot change once customers join (use `create_loyalty_program_version`).

---

## Remaining Steps Before Phase 3

1. Create your Supabase project and populate `.env` from `.env.example`.
2. Execute `202612280001_initial_schema.sql` followed by `202612280002_security_hardening.sql`.
3. Configure Auth URLs (**Authentication → URL Configuration**: Site URL and Redirect URLs for `http://localhost:5173` and production).
4. Decide on your server-side merchant onboarding/approval workflow (promoting `profiles.role` to `'merchant'` and using `moderate_shop_status` to activate shops).
5. Promote your initial admin user directly via the Supabase SQL Editor (`UPDATE public.profiles SET role = 'admin' WHERE id = '<user-uuid>';`).
