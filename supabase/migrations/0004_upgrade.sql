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
