-- Real job listings: link back to the original posting and record the source feed.
alter table public.jobs add column if not exists apply_url text;
alter table public.jobs add column if not exists source text;
