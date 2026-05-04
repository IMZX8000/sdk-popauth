-- ============================================================
-- AuthSDK — Supabase Database Setup
-- Run this ONCE in your Supabase SQL editor
-- Dashboard → SQL Editor → New query → paste → Run
-- ============================================================

-- 1. User profiles table
--    One row per user per app. Stores name, avatar, and
--    a `custom` JSON column for any app-specific data you want.

create table if not exists user_profiles (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  app_id      text not null default 'default',
  email       text,
  name        text,
  avatar_url  text,
  custom      jsonb not null default '{}',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, app_id)
);

-- 2. Auto-update the updated_at timestamp on every change
create or replace function update_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;

drop trigger if exists set_updated_at on user_profiles;
create trigger set_updated_at
  before update on user_profiles
  for each row execute function update_updated_at();

-- 3. Row Level Security (RLS)
--    Users can ONLY read and write their OWN rows.
--    Nobody can read another user's data.

alter table user_profiles enable row level security;

-- Read own profile
create policy "Users can read own profile"
  on user_profiles for select
  using (auth.uid() = user_id);

-- Insert own profile (SDK does this automatically on first login)
create policy "Users can insert own profile"
  on user_profiles for insert
  with check (auth.uid() = user_id);

-- Update own profile
create policy "Users can update own profile"
  on user_profiles for update
  using (auth.uid() = user_id);

-- 4. Indexes for fast lookups
create index if not exists idx_profiles_user_app
  on user_profiles (user_id, app_id);

-- ============================================================
-- Done! Your database is ready.
-- ============================================================
