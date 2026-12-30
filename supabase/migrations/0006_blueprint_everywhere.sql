-- Winner Blueprint on every job card; senior roles; company website fallback.
alter table public.jobs drop constraint if exists jobs_level_check;
alter table public.jobs add constraint jobs_level_check check (level in ('entry', 'mid', 'senior'));
alter table public.jobs add column if not exists company_url text;
alter table public.job_blueprints add column if not exists website text;
