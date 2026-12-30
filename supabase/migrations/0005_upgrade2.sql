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
