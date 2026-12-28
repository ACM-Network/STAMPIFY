-- ============================================================================
-- STAMPIFY Phase 2 Migration: Core Schema, RLS Policies, and Atomic RPCs
-- Migration: 202612280001_initial_schema.sql
-- ============================================================================

begin;

-- Ensure cryptographic UUID helpers are available
create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Custom Enum Types
-- ----------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_type where typname = 'user_role') then
    create type public.user_role as enum ('customer', 'merchant', 'admin');
  end if;

  if not exists (select 1 from pg_type where typname = 'shop_status') then
    create type public.shop_status as enum ('pending', 'active', 'suspended');
  end if;

  if not exists (select 1 from pg_type where typname = 'loyalty_card_status') then
    create type public.loyalty_card_status as enum ('active', 'suspended', 'archived');
  end if;

  if not exists (select 1 from pg_type where typname = 'redemption_status') then
    create type public.redemption_status as enum ('pending', 'redeemed', 'cancelled');
  end if;
end
$$;

-- ----------------------------------------------------------------------------
-- 2. Tables
-- ----------------------------------------------------------------------------

-- 2.1 profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  role public.user_role not null default 'customer',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_full_name_length check (char_length(full_name) <= 120)
);

-- 2.2 shops
create table if not exists public.shops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete restrict,
  shop_name text not null,
  description text,
  category text not null,
  address text,
  logo_url text,
  status public.shop_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint shops_name_not_empty check (char_length(trim(shop_name)) between 2 and 120),
  constraint shops_category_not_empty check (char_length(trim(category)) between 2 and 60)
);

-- 2.3 loyalty_programs
create table if not exists public.loyalty_programs (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  program_name text not null,
  description text,
  stamps_required integer not null,
  reward_title text not null,
  reward_description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint loyalty_programs_name_not_empty check (char_length(trim(program_name)) between 2 and 120),
  constraint loyalty_programs_reward_title_not_empty check (char_length(trim(reward_title)) between 2 and 120),
  constraint loyalty_programs_stamps_required_range check (stamps_required between 1 and 100)
);

-- 2.4 loyalty_cards
create table if not exists public.loyalty_cards (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  program_id uuid not null references public.loyalty_programs (id) on delete restrict,
  public_card_id text not null default ('STMP-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))),
  current_stamps integer not null default 0,
  total_stamps_earned integer not null default 0,
  status public.loyalty_card_status not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint loyalty_cards_public_card_id_unique unique (public_card_id),
  constraint loyalty_cards_customer_program_unique unique (customer_id, program_id),
  constraint loyalty_cards_public_card_id_format check (char_length(trim(public_card_id)) >= 8),
  constraint loyalty_cards_current_stamps_non_negative check (current_stamps >= 0),
  constraint loyalty_cards_total_stamps_non_negative check (total_stamps_earned >= 0)
);

-- 2.5 stamp_transactions
create table if not exists public.stamp_transactions (
  id uuid primary key default gen_random_uuid(),
  loyalty_card_id uuid not null references public.loyalty_cards (id) on delete restrict,
  merchant_id uuid not null references public.profiles (id) on delete restrict,
  transaction_reference text not null,
  stamps_awarded integer not null default 1,
  created_at timestamptz not null default now(),
  constraint stamp_transactions_reference_unique unique (transaction_reference),
  constraint stamp_transactions_reference_length check (char_length(trim(transaction_reference)) >= 6),
  constraint stamp_transactions_stamps_awarded_range check (stamps_awarded between 1 and 20)
);

-- 2.6 reward_redemptions
create table if not exists public.reward_redemptions (
  id uuid primary key default gen_random_uuid(),
  loyalty_card_id uuid not null references public.loyalty_cards (id) on delete restrict,
  merchant_id uuid not null references public.profiles (id) on delete restrict,
  reward_description text not null,
  stamps_deducted integer not null,
  redemption_reference text,
  status public.redemption_status not null default 'redeemed',
  redeemed_at timestamptz not null default now(),
  constraint reward_redemptions_reference_unique unique (redemption_reference),
  constraint reward_redemptions_stamps_deducted_positive check (stamps_deducted >= 1),
  constraint reward_redemptions_description_not_empty check (char_length(trim(reward_description)) >= 2)
);

-- ----------------------------------------------------------------------------
-- 3. Indexes
-- ----------------------------------------------------------------------------
create index if not exists idx_profiles_role on public.profiles (role);

create index if not exists idx_shops_owner_id on public.shops (owner_id);
create index if not exists idx_shops_status on public.shops (status);
create index if not exists idx_shops_category on public.shops (category);

create index if not exists idx_loyalty_programs_shop_id on public.loyalty_programs (shop_id);
create index if not exists idx_loyalty_programs_shop_active on public.loyalty_programs (shop_id, is_active);

create index if not exists idx_loyalty_cards_customer_id on public.loyalty_cards (customer_id);
create index if not exists idx_loyalty_cards_program_id on public.loyalty_cards (program_id);
create index if not exists idx_loyalty_cards_public_card_id on public.loyalty_cards (public_card_id);

create index if not exists idx_stamp_transactions_card_created
  on public.stamp_transactions (loyalty_card_id, created_at desc);
create index if not exists idx_stamp_transactions_merchant_id
  on public.stamp_transactions (merchant_id);

create index if not exists idx_reward_redemptions_card_redeemed
  on public.reward_redemptions (loyalty_card_id, redeemed_at desc);
create index if not exists idx_reward_redemptions_merchant_id
  on public.reward_redemptions (merchant_id);

-- ----------------------------------------------------------------------------
-- 4. Security & Integrity Trigger Functions
-- ----------------------------------------------------------------------------

-- Generic updated_at stamper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Automatically create a profile when an auth.users record is created.
-- SECURITY: Always defaults to 'customer'; never trusts client-supplied role metadata.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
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

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Prevent authenticated clients from modifying immutable profile columns (id, role, created_at).
-- Role promotion must be performed server-side via service_role or direct DB administration.
create or replace function public.guard_profile_updates()
returns trigger
language plpgsql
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

-- Helper functions for RLS (SECURITY DEFINER avoids recursive RLS evaluation)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

create or replace function public.is_merchant()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'merchant'
  );
$$;

create or replace function public.owns_shop(p_shop_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.shops
    where id = p_shop_id
      and owner_id = auth.uid()
  );
$$;

-- Prevent non-admin authenticated clients from changing shop ownership or self-approving shop status.
create or replace function public.guard_shop_updates()
returns trigger
language plpgsql
as $$
begin
  if auth.uid() is not null and not public.is_admin() then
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

-- Attach triggers (alphabetical ordering ensures guards run before updated_at stamper)
drop trigger if exists trg_01_profiles_guard on public.profiles;
create trigger trg_01_profiles_guard
  before update on public.profiles
  for each row execute function public.guard_profile_updates();

drop trigger if exists trg_02_profiles_updated_at on public.profiles;
create trigger trg_02_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_01_shops_guard on public.shops;
create trigger trg_01_shops_guard
  before update on public.shops
  for each row execute function public.guard_shop_updates();

drop trigger if exists trg_02_shops_updated_at on public.shops;
create trigger trg_02_shops_updated_at
  before update on public.shops
  for each row execute function public.set_updated_at();

drop trigger if exists trg_loyalty_programs_updated_at on public.loyalty_programs;
create trigger trg_loyalty_programs_updated_at
  before update on public.loyalty_programs
  for each row execute function public.set_updated_at();

drop trigger if exists trg_loyalty_cards_updated_at on public.loyalty_cards;
create trigger trg_loyalty_cards_updated_at
  before update on public.loyalty_cards
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. Row Level Security (RLS)
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.shops enable row level security;
alter table public.loyalty_programs enable row level security;
alter table public.loyalty_cards enable row level security;
alter table public.stamp_transactions enable row level security;
alter table public.reward_redemptions enable row level security;

-- Column-level safeguard on profiles: clients may only update full_name
revoke insert, update, delete on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (full_name) on public.profiles to authenticated;

-- Defense-in-depth: client roles cannot directly write to ledger tables or mutate card stamp balances
revoke update, delete on public.loyalty_cards from anon, authenticated;
revoke insert, update, delete on public.stamp_transactions from anon, authenticated;
revoke insert, update, delete on public.reward_redemptions from anon, authenticated;

-- 5.1 profiles policies
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin"
  on public.profiles
  for select
  to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- 5.2 shops policies
drop policy if exists "shops_select_active_owner_or_admin" on public.shops;
create policy "shops_select_active_owner_or_admin"
  on public.shops
  for select
  to anon, authenticated
  using (
    status = 'active'
    or owner_id = auth.uid()
    or public.is_admin()
  );

drop policy if exists "shops_insert_merchant_owner" on public.shops;
create policy "shops_insert_merchant_owner"
  on public.shops
  for insert
  to authenticated
  with check (
    owner_id = auth.uid()
    and public.is_merchant()
    and status = 'pending'
  );

drop policy if exists "shops_update_owner_or_admin" on public.shops;
create policy "shops_update_owner_or_admin"
  on public.shops
  for update
  to authenticated
  using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());

drop policy if exists "shops_delete_own_pending" on public.shops;
create policy "shops_delete_own_pending"
  on public.shops
  for delete
  to authenticated
  using (owner_id = auth.uid() and status = 'pending');

-- 5.3 loyalty_programs policies
drop policy if exists "loyalty_programs_select_active_owner_or_admin" on public.loyalty_programs;
create policy "loyalty_programs_select_active_owner_or_admin"
  on public.loyalty_programs
  for select
  to anon, authenticated
  using (
    (
      is_active = true
      and exists (
        select 1
        from public.shops s
        where s.id = loyalty_programs.shop_id
          and s.status = 'active'
      )
    )
    or public.owns_shop(shop_id)
    or public.is_admin()
  );

drop policy if exists "loyalty_programs_insert_shop_owner" on public.loyalty_programs;
create policy "loyalty_programs_insert_shop_owner"
  on public.loyalty_programs
  for insert
  to authenticated
  with check (
    public.is_merchant()
    and public.owns_shop(shop_id)
  );

drop policy if exists "loyalty_programs_update_shop_owner" on public.loyalty_programs;
create policy "loyalty_programs_update_shop_owner"
  on public.loyalty_programs
  for update
  to authenticated
  using (public.is_merchant() and public.owns_shop(shop_id))
  with check (public.is_merchant() and public.owns_shop(shop_id));

drop policy if exists "loyalty_programs_delete_shop_owner" on public.loyalty_programs;
create policy "loyalty_programs_delete_shop_owner"
  on public.loyalty_programs
  for delete
  to authenticated
  using (public.is_merchant() and public.owns_shop(shop_id));

-- 5.4 loyalty_cards policies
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
    or public.is_admin()
  );

drop policy if exists "loyalty_cards_insert_customer_active_program" on public.loyalty_cards;
create policy "loyalty_cards_insert_customer_active_program"
  on public.loyalty_cards
  for insert
  to authenticated
  with check (
    customer_id = auth.uid()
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
    )
  );

-- Note: No direct client UPDATE or DELETE policies on loyalty_cards.
-- Stamp balances are mutated exclusively via SECURITY DEFINER RPCs.

-- 5.5 stamp_transactions policies (read-only for authorized participants)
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
    or public.is_admin()
  );

-- Note: No direct client INSERT, UPDATE, or DELETE policies on stamp_transactions.

-- 5.6 reward_redemptions policies (read-only for authorized participants)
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
    or public.is_admin()
  );

-- Note: No direct client INSERT, UPDATE, or DELETE policies on reward_redemptions.

-- ----------------------------------------------------------------------------
-- 6. Secure Server-Side RPC Functions
-- ----------------------------------------------------------------------------

-- 6.1 Atomically award stamps to a customer loyalty card
create or replace function public.award_stamps(
  p_public_card_id text,
  p_transaction_reference text,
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
  created_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_merchant_id uuid;
  v_merchant_role public.user_role;
  v_card_id_clean text;
  v_ref_clean text;
  v_card public.loyalty_cards%rowtype;
  v_program public.loyalty_programs%rowtype;
  v_shop public.shops%rowtype;
  v_tx public.stamp_transactions%rowtype;
begin
  -- 1. Require authenticated caller
  v_merchant_id := auth.uid();
  if v_merchant_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  -- 2. Verify caller has merchant role in database (never trust frontend role)
  select p.role into v_merchant_role
  from public.profiles p
  where p.id = v_merchant_id;

  if v_merchant_role is distinct from 'merchant' then
    raise exception 'Only authenticated merchants can award stamps' using errcode = '42501';
  end if;

  -- 3. Validate inputs
  v_card_id_clean := trim(coalesce(p_public_card_id, ''));
  v_ref_clean := trim(coalesce(p_transaction_reference, ''));

  if char_length(v_card_id_clean) < 8 then
    raise exception 'Invalid public_card_id' using errcode = '22023';
  end if;

  if char_length(v_ref_clean) < 6 then
    raise exception 'transaction_reference must be at least 6 characters' using errcode = '22023';
  end if;

  if p_stamps_to_award is null or p_stamps_to_award < 1 or p_stamps_to_award > 20 then
    raise exception 'p_stamps_to_award must be between 1 and 20' using errcode = '22023';
  end if;

  -- 4. Lock loyalty card row atomically for update and load program + shop
  select lc.* into v_card
  from public.loyalty_cards lc
  where lc.public_card_id = v_card_id_clean
  for update;

  if not found then
    raise exception 'Loyalty card not found' using errcode = 'P0002';
  end if;

  select lp.* into v_program
  from public.loyalty_programs lp
  where lp.id = v_card.program_id;

  select s.* into v_shop
  from public.shops s
  where s.id = v_program.shop_id;

  -- 5. Verify shop ownership
  if v_shop.owner_id is distinct from v_merchant_id then
    raise exception 'Forbidden: card does not belong to a shop owned by this merchant' using errcode = '42501';
  end if;

  -- 6. Validate shop, program, and card statuses
  if v_shop.status <> 'active' then
    raise exception 'Shop must be active to issue stamps' using errcode = 'P0001';
  end if;

  if v_program.is_active is not true then
    raise exception 'Loyalty program is inactive' using errcode = 'P0001';
  end if;

  if v_card.status <> 'active' then
    raise exception 'Loyalty card is not active' using errcode = 'P0001';
  end if;

  -- 7. Reject duplicate transaction references
  if exists (
    select 1
    from public.stamp_transactions st
    where st.transaction_reference = v_ref_clean
  ) then
    raise exception 'Duplicate transaction reference' using errcode = '23505';
  end if;

  -- 8. Atomically update card stamp balances and write auditable transaction
  update public.loyalty_cards lc
  set
    current_stamps = lc.current_stamps + p_stamps_to_award,
    total_stamps_earned = lc.total_stamps_earned + p_stamps_to_award,
    updated_at = now()
  where lc.id = v_card.id
  returning lc.* into v_card;

  insert into public.stamp_transactions (
    loyalty_card_id,
    merchant_id,
    transaction_reference,
    stamps_awarded
  )
  values (
    v_card.id,
    v_merchant_id,
    v_ref_clean,
    p_stamps_to_award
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
    v_tx.created_at;
end;
$$;

-- 6.2 Atomically verify and record a merchant-authorized reward redemption
create or replace function public.redeem_reward(
  p_public_card_id text,
  p_redemption_reference text default null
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
set search_path = public
as $$
declare
  v_merchant_id uuid;
  v_merchant_role public.user_role;
  v_card_id_clean text;
  v_ref_clean text;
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

  v_card_id_clean := trim(coalesce(p_public_card_id, ''));
  v_ref_clean := nullif(trim(coalesce(p_redemption_reference, '')), '');

  if char_length(v_card_id_clean) < 8 then
    raise exception 'Invalid public_card_id' using errcode = '22023';
  end if;

  if v_ref_clean is not null and exists (
    select 1
    from public.reward_redemptions rr
    where rr.redemption_reference = v_ref_clean
  ) then
    raise exception 'Duplicate redemption reference' using errcode = '23505';
  end if;

  select lc.* into v_card
  from public.loyalty_cards lc
  where lc.public_card_id = v_card_id_clean
  for update;

  if not found then
    raise exception 'Loyalty card not found' using errcode = 'P0002';
  end if;

  select lp.* into v_program
  from public.loyalty_programs lp
  where lp.id = v_card.program_id;

  select s.* into v_shop
  from public.shops s
  where s.id = v_program.shop_id;

  if v_shop.owner_id is distinct from v_merchant_id then
    raise exception 'Forbidden: card does not belong to a shop owned by this merchant' using errcode = '42501';
  end if;

  if v_shop.status <> 'active' then
    raise exception 'Shop must be active to redeem rewards' using errcode = 'P0001';
  end if;

  if v_program.is_active is not true then
    raise exception 'Loyalty program is inactive' using errcode = 'P0001';
  end if;

  if v_card.status <> 'active' then
    raise exception 'Loyalty card is not active' using errcode = 'P0001';
  end if;

  if v_card.current_stamps < v_program.stamps_required then
    raise exception 'Insufficient stamps to redeem reward' using errcode = 'P0001';
  end if;

  v_reward_text := coalesce(nullif(trim(v_program.reward_description), ''), v_program.reward_title);

  update public.loyalty_cards lc
  set
    current_stamps = lc.current_stamps - v_program.stamps_required,
    updated_at = now()
  where lc.id = v_card.id
  returning lc.* into v_card;

  insert into public.reward_redemptions (
    loyalty_card_id,
    merchant_id,
    reward_description,
    stamps_deducted,
    redemption_reference,
    status
  )
  values (
    v_card.id,
    v_merchant_id,
    v_reward_text,
    v_program.stamps_required,
    v_ref_clean,
    'redeemed'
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

-- Restrict RPC execution strictly to authenticated users (role checked inside functions)
revoke all on function public.award_stamps(text, text, integer) from public;
revoke all on function public.award_stamps(text, text, integer) from anon;
grant execute on function public.award_stamps(text, text, integer) to authenticated;

revoke all on function public.redeem_reward(text, text) from public;
revoke all on function public.redeem_reward(text, text) from anon;
grant execute on function public.redeem_reward(text, text) to authenticated;

commit;
