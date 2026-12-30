-- Remotejowi schema
-- Run this in the Supabase SQL editor (or with psql) before starting the app.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text,
  cv_text text,
  cv_filename text,
  target_role text,
  experience_level text check (experience_level in ('entry', 'mid')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------- subscriptions
create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  plan text not null default 'free' check (plan in ('free', 'pro')),
  status text not null default 'active' check (status in ('active', 'cancelled')),
  current_period_end timestamptz,
  created_at timestamptz not null default now()
);

-- --------------------------------------------------------------------- jobs
-- If an older stub `jobs` table exists (e.g. from an earlier prototype), move it
-- aside instead of dropping any data, then create the real schema below.
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'jobs'
  ) and not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'jobs' and column_name = 'company_about'
  ) then
    alter table public.jobs rename to jobs_legacy_stub;
  end if;
end $$;

create table if not exists public.jobs (
  id text primary key,
  title text not null,
  company text not null,
  company_about text,
  location text,
  level text not null check (level in ('entry', 'mid', 'senior')),
  salary text,
  employment_type text,
  posted_at date,
  description text not null,
  responsibilities jsonb not null default '[]'::jsonb,
  requirements jsonb not null default '[]'::jsonb,
  skills jsonb not null default '[]'::jsonb,
  recruiter_contacts jsonb not null default '[]'::jsonb,
  apply_url text,
  source text,
  location_scope text,
  company_url text,
  created_at timestamptz not null default now()
);

-- --------------------------------------------------------------- saved_jobs
create table if not exists public.saved_jobs (
  user_id uuid not null references auth.users (id) on delete cascade,
  job_id text not null references public.jobs (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, job_id)
);

-- ---------------------------------------------------------- readiness_checks
create table if not exists public.readiness_checks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  job_id text not null references public.jobs (id) on delete cascade,
  score int not null,
  summary text,
  tasks jsonb not null default '[]'::jsonb,
  missing_keywords jsonb not null default '[]'::jsonb,
  source text not null default 'fallback',
  created_at timestamptz not null default now()
);

create index if not exists readiness_checks_user_created_idx
  on public.readiness_checks (user_id, created_at desc);

-- ---------------------------------------------------------------- apply_kits
create table if not exists public.apply_kits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  job_id text not null references public.jobs (id) on delete cascade,
  answers jsonb not null default '[]'::jsonb,
  cover_letter text,
  source text not null default 'fallback',
  created_at timestamptz not null default now()
);

create index if not exists apply_kits_user_created_idx
  on public.apply_kits (user_id, created_at desc);

-- ---------------------------------------------------------- winner_blueprints
create table if not exists public.winner_blueprints (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  job_id text not null references public.jobs (id) on delete cascade,
  typical_profile text,
  must_have_keywords jsonb not null default '[]'::jsonb,
  standout_signals jsonb not null default '[]'::jsonb,
  rejection_reasons jsonb not null default '[]'::jsonb,
  source text not null default 'fallback',
  created_at timestamptz not null default now()
);

create index if not exists winner_blueprints_user_created_idx
  on public.winner_blueprints (user_id, created_at desc);

-- --------------------------------------------------------------- applications
create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  job_id text not null references public.jobs (id) on delete cascade,
  status text not null check (status in ('applied', 'interviewing', 'offer', 'rejected')),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, job_id)
);

create index if not exists applications_user_idx
  on public.applications (user_id, updated_at desc);

-- ------------------------------------------------------------------ grants
grant select on public.jobs to anon, authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select on public.subscriptions to authenticated;
grant select, insert, delete on public.saved_jobs to authenticated;
grant select, insert, update, delete on public.readiness_checks to authenticated;
grant select, insert, update, delete on public.apply_kits to authenticated;
grant select, insert, update, delete on public.winner_blueprints to authenticated;
grant select, insert, update, delete on public.applications to authenticated;

-- Server-side maintenance (scripts, admin tasks) connects with the service role.
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;

-- --------------------------------------------------------------------- RLS
alter table public.profiles enable row level security;
alter table public.subscriptions enable row level security;
alter table public.jobs enable row level security;
alter table public.saved_jobs enable row level security;
alter table public.readiness_checks enable row level security;
alter table public.apply_kits enable row level security;
alter table public.winner_blueprints enable row level security;
alter table public.applications enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "subscriptions_select_own" on public.subscriptions;
create policy "subscriptions_select_own" on public.subscriptions
  for select using (auth.uid() = user_id);

drop policy if exists "jobs_public_read" on public.jobs;
create policy "jobs_public_read" on public.jobs
  for select using (true);

drop policy if exists "saved_jobs_all_own" on public.saved_jobs;
create policy "saved_jobs_all_own" on public.saved_jobs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "readiness_checks_all_own" on public.readiness_checks;
create policy "readiness_checks_all_own" on public.readiness_checks
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "apply_kits_all_own" on public.apply_kits;
create policy "apply_kits_all_own" on public.apply_kits
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "winner_blueprints_all_own" on public.winner_blueprints;
create policy "winner_blueprints_all_own" on public.winner_blueprints
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "applications_all_own" on public.applications;
create policy "applications_all_own" on public.applications
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- --------------------------------------------------- new-user bootstrap
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;

  insert into public.subscriptions (user_id, plan, status)
  values (new.id, 'free', 'active')
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();




-- Real job listings: link back to the original posting and record the source feed.
alter table public.jobs add column if not exists apply_url text;
alter table public.jobs add column if not exists source text;


-- Product upgrade: worldwide/open-market scope + application tracker.
alter table public.jobs add column if not exists location_scope text;

create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  job_id text not null references public.jobs (id) on delete cascade,
  status text not null check (status in ('applied', 'interviewing', 'offer', 'rejected')),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, job_id)
);

create index if not exists applications_user_idx
  on public.applications (user_id, updated_at desc);

grant select, insert, update, delete on public.applications to authenticated;
grant select, insert, update, delete on public.applications to service_role;

alter table public.applications enable row level security;

drop policy if exists "applications_all_own" on public.applications;
create policy "applications_all_own" on public.applications
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);


-- Shared Winner Blueprints (free to view, cached per job) with verifiable source links.
create table if not exists public.job_blueprints (
  job_id text primary key references public.jobs (id) on delete cascade,
  typical_profile text not null,
  must_have_keywords jsonb not null default '[]'::jsonb,
  standout_signals jsonb not null default '[]'::jsonb,
  rejection_reasons jsonb not null default '[]'::jsonb,
  source_links jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.job_blueprints enable row level security;
drop policy if exists "job_blueprints_public_read" on public.job_blueprints;
create policy "job_blueprints_public_read" on public.job_blueprints for select using (true);
grant select on public.job_blueprints to anon, authenticated;
grant select, insert, update, delete on public.job_blueprints to service_role;

-- Pro: Step-by-Step Execution Plan per user/job.
create table if not exists public.execution_plans (
  user_id uuid not null references auth.users (id) on delete cascade,
  job_id text not null references public.jobs (id) on delete cascade,
  plan jsonb not null default '{}'::jsonb,
  source text not null default 'fallback',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, job_id)
);
alter table public.execution_plans enable row level security;
drop policy if exists "execution_plans_all_own" on public.execution_plans;
create policy "execution_plans_all_own" on public.execution_plans
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on public.execution_plans to authenticated;
grant select, insert, update, delete on public.execution_plans to service_role;

-- Pesapal orders (server-managed only).
create table if not exists public.pesapal_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  merchant_reference text not null unique,
  order_tracking_id text unique,
  amount numeric not null default 10,
  currency text not null default 'USD',
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.pesapal_orders enable row level security;
grant select, insert, update, delete on public.pesapal_orders to service_role;
alter table public.subscriptions add column if not exists pesapal_order_tracking_id text;


-- Winner Blueprint on every job card; senior roles; company website fallback.
alter table public.jobs drop constraint if exists jobs_level_check;
alter table public.jobs add constraint jobs_level_check check (level in ('entry', 'mid', 'senior'));
alter table public.jobs add column if not exists company_url text;
alter table public.job_blueprints add column if not exists website text;
