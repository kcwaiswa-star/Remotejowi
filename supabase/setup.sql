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
  level text not null check (level in ('entry', 'mid')),
  salary text,
  employment_type text,
  posted_at date,
  description text not null,
  responsibilities jsonb not null default '[]'::jsonb,
  requirements jsonb not null default '[]'::jsonb,
  skills jsonb not null default '[]'::jsonb,
  recruiter_contacts jsonb not null default '[]'::jsonb,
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

-- ------------------------------------------------------------------ grants
grant select on public.jobs to anon, authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select on public.subscriptions to authenticated;
grant select, insert, delete on public.saved_jobs to authenticated;
grant select, insert, update, delete on public.readiness_checks to authenticated;
grant select, insert, update, delete on public.apply_kits to authenticated;
grant select, insert, update, delete on public.winner_blueprints to authenticated;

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

-- ------------------------------------------------ demo "checkout" RPC
-- The $9/month upgrade is a demo checkout: no payment provider is wired.
-- Any signed-in user can call this to flip their own subscription to Pro.
create or replace function public.activate_pro()
returns public.subscriptions
language plpgsql
security definer
set search_path = public
as $$
declare
  result public.subscriptions;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  insert into public.subscriptions (user_id, plan, status, current_period_end)
  values (auth.uid(), 'pro', 'active', now() + interval '1 month')
  on conflict (user_id) do update
    set plan = 'pro',
        status = 'active',
        current_period_end = excluded.current_period_end
  returning * into result;

  return result;
end;
$$;

revoke all on function public.activate_pro() from public;
grant execute on function public.activate_pro() to authenticated;


-- ======================= SEED DATA =======================
-- Auto-generated by scripts/gen-seed.mjs — do not edit by hand.
insert into public.jobs
  (id, title, company, company_about, location, level, salary, employment_type, posted_at, description, responsibilities, requirements, skills, recruiter_contacts)
values
  (
    'lumenpath-junior-frontend',
    'Junior Frontend Developer',
    'Lumenpath',
    'Lumenpath builds lightweight analytics dashboards for e-commerce teams. Small team, weekly releases, and a senior engineer who reviews every pull request.',
    'Remote — US/EU',
    'entry',
    '$55,000 – $70,000',
    'Full-time',
    '2026-12-22',
    'Lumenpath is looking for a Junior Frontend Developer to ship UI features in React and TypeScript. You will work directly with a senior engineer and a product designer, turning designs into accessible, fast pages and fixing the small bugs that make dashboards feel great.',
    '["Build and maintain React components in TypeScript","Turn Figma designs into accessible, responsive pages","Fix bugs and improve page performance","Write tests and participate in code reviews"]'::jsonb,
    '["0–2 years of experience building web interfaces (projects count)","Working knowledge of React, JavaScript, and TypeScript","Comfortable with HTML, CSS, and Git","Curiosity and willingness to ask questions"]'::jsonb,
    '["React","TypeScript","JavaScript","HTML","CSS","Git","REST APIs","Accessibility"]'::jsonb,
    '[{"name":"Maya Chen","title":"Engineering Manager","email":"maya.chen@lumenpath.io"},{"name":"Daniel Okafor","title":"Talent Acquisition","email":"daniel.okafor@lumenpath.io"}]'::jsonb
  ),
  (
    'northbeam-support-specialist',
    'Customer Support Specialist',
    'Northbeam',
    'Northbeam is a logistics SaaS used by small freight brokers. Support is chat-first and the team writes its own help docs.',
    'Remote — Global (US hours)',
    'entry',
    '$38,000 – $46,000',
    'Full-time',
    '2026-12-19',
    'Northbeam needs a Customer Support Specialist to answer chat and email tickets from freight brokers, help them get unstuck in the product, and turn recurring questions into help-center articles.',
    '["Answer customer chats and emails within the team''s response targets","Reproduce bugs and write clear tickets for engineering","Write and update help-center articles","Spot recurring issues and flag them to the support lead"]'::jsonb,
    '["Excellent written English","0–2 years in customer service, retail, or a support role","Comfortable learning new software quickly","Reliable internet and a quiet workspace"]'::jsonb,
    '["Customer Support","Zendesk","Written Communication","Problem Solving","CRM","Ticketing Systems","English"]'::jsonb,
    '[{"name":"Priya Raman","title":"Head of Support","email":"priya.raman@northbeamhq.com"},{"name":"Lucas Meyer","title":"Recruiter","email":"lucas.meyer@northbeamhq.com"}]'::jsonb
  ),
  (
    'quarry-data-analyst',
    'Data Analyst (Entry Level)',
    'Quarry Analytics',
    'Quarry Analytics helps retail brands understand store-level sales. Analysts own a set of reports and get mentored by a senior analyst.',
    'Remote — US',
    'entry',
    '$52,000 – $64,000',
    'Full-time',
    '2026-12-18',
    'Quarry Analytics is hiring an entry-level Data Analyst to write SQL, clean messy retail data, and build clear reports in Tableau. You will work with a senior analyst who reviews your queries and helps you grow.',
    '["Write SQL queries to answer business questions","Clean and validate datasets in Excel or Google Sheets","Build and maintain Tableau dashboards","Present findings in short written summaries"]'::jsonb,
    '["0–2 years of experience or a relevant degree/projects","Basic SQL and spreadsheet skills","Ability to explain numbers clearly","Attention to detail"]'::jsonb,
    '["SQL","Excel","Google Sheets","Data Visualization","Tableau","Python","Statistics","Attention to Detail"]'::jsonb,
    '[{"name":"Sofia Alvarez","title":"Analytics Lead","email":"sofia.alvarez@quarryanalytics.com"},{"name":"Ben Whitaker","title":"Talent Partner","email":"ben.whitaker@quarryanalytics.com"}]'::jsonb
  ),
  (
    'brightfern-content-coordinator',
    'Content Marketing Coordinator',
    'Brightfern',
    'Brightfern is a small B2B content studio serving climate-tech startups. You will publish articles, newsletters, and social posts every week.',
    'Remote — Global',
    'entry',
    '$40,000 – $50,000',
    'Full-time',
    '2026-12-17',
    'Brightfern is looking for a Content Marketing Coordinator to write and coordinate blog posts, newsletters, and social content for climate-tech clients. You will research topics, draft posts, and keep the editorial calendar moving.',
    '["Draft blog posts and newsletters from research and interviews","Maintain the editorial calendar","Repurpose articles into social posts","Track post performance and suggest improvements"]'::jsonb,
    '["Strong writing samples (school, blog, or freelance work is fine)","0–2 years of content or marketing experience","Organized and comfortable with deadlines","Basic SEO understanding"]'::jsonb,
    '["Content Writing","SEO","Copywriting","Social Media","Canva","Editorial Calendars","Research"]'::jsonb,
    '[{"name":"Hannah Lee","title":"Content Lead","email":"hannah.lee@brightfern.co"},{"name":"Omar Haddad","title":"People Ops","email":"omar.haddad@brightfern.co"}]'::jsonb
  ),
  (
    'yarrowlabs-qa-tester',
    'QA Tester',
    'Yarrow Labs',
    'Yarrow Labs builds patient-intake software for dental clinics. The QA team works closely with developers in two-week sprints.',
    'Remote — EU',
    'entry',
    '$42,000 – $54,000',
    'Full-time',
    '2026-12-16',
    'Yarrow Labs is hiring a QA Tester to test new releases, write clear bug reports, and help build out the regression test suite. Experience with manual testing matters more than automation, though you will be encouraged to learn Selenium.',
    '["Test web and mobile releases against acceptance criteria","Write reproducible bug reports in Jira","Maintain and run regression checklists","Assist with Selenium test scripts"]'::jsonb,
    '["0–2 years of QA experience or a strong testing portfolio","Familiar with Jira or a similar tracker","Detail-oriented and patient","Basic SQL is a plus"]'::jsonb,
    '["Manual Testing","Test Cases","Jira","Bug Reporting","Selenium","Attention to Detail","SQL"]'::jsonb,
    '[{"name":"Jonas Weber","title":"QA Manager","email":"jonas.weber@yarrowlabs.com"},{"name":"Elena Rossi","title":"Recruiter","email":"elena.rossi@yarrowlabs.com"}]'::jsonb
  ),
  (
    'fernfield-social-coordinator',
    'Social Media Coordinator',
    'Fern & Field',
    'Fern & Field is a direct-to-consumer plant care brand. The marketing team is three people and ships social content daily.',
    'Remote — Global',
    'entry',
    '$36,000 – $45,000',
    'Full-time',
    '2026-12-15',
    'Fern & Field needs a Social Media Coordinator to plan and publish Instagram and TikTok content, reply to comments, and report on what is working. You will work with the brand manager and a part-time video editor.',
    '["Plan the weekly content calendar","Write captions and publish across Instagram and TikTok","Reply to comments and DMs within a day","Pull weekly engagement numbers into a simple report"]'::jsonb,
    '["0–2 years of social media or content experience","Comfortable on camera or directing short-form video","Good eye for visual consistency","Strong written communication"]'::jsonb,
    '["Social Media","Instagram","TikTok","Content Creation","Analytics","Scheduling Tools","Copywriting"]'::jsonb,
    '[{"name":"Aisha Bello","title":"Brand Manager","email":"aisha.bello@fernandfield.com"},{"name":"Tom Park","title":"Recruiter","email":"tom.park@fernandfield.com"}]'::jsonb
  ),
  (
    'kestrel-backend-developer',
    'Backend Developer (Node.js)',
    'Kestrel Stack',
    'Kestrel Stack runs scheduling infrastructure for home-service businesses. The backend team of five owns APIs, billing integrations, and infrastructure.',
    'Remote — US/EU',
    'mid',
    '$85,000 – $105,000',
    'Full-time',
    '2026-12-21',
    'Kestrel Stack is looking for a mid-level Backend Developer to build Node.js and TypeScript services, model data in PostgreSQL, and keep APIs reliable for scheduling customers who depend on them every day.',
    '["Design and build REST APIs in Node.js and TypeScript","Model and optimize data in PostgreSQL","Improve test coverage and CI reliability","Deploy and monitor services on AWS with Docker"]'::jsonb,
    '["2–4 years of backend development experience","Strong Node.js and TypeScript skills","Production experience with PostgreSQL","Comfortable with Docker and cloud hosting"]'::jsonb,
    '["Node.js","TypeScript","PostgreSQL","REST APIs","Docker","AWS","Testing","Git"]'::jsonb,
    '[{"name":"Ravi Patel","title":"CTO","email":"ravi.patel@kestrelstack.dev"},{"name":"Grace Kim","title":"Talent Acquisition","email":"grace.kim@kestrelstack.dev"}]'::jsonb
  ),
  (
    'orbital-product-designer',
    'Product Designer (Mid-Level)',
    'Orbital Craft',
    'Orbital Craft makes project-planning tools for architecture firms. Design works in Figma and ships alongside two product squads.',
    'Remote — Global',
    'mid',
    '$80,000 – $100,000',
    'Full-time',
    '2026-12-20',
    'Orbital Craft is hiring a mid-level Product Designer to own end-to-end feature design: research, wireframes, prototypes, and a maintained design system. You will pair with product managers and engineers in a small, fast team.',
    '["Run light user research and usability tests","Design flows, wireframes, and high-fidelity prototypes in Figma","Maintain and extend the design system","Work with engineers to ship polished UI"]'::jsonb,
    '["2–4 years of product design experience","Strong portfolio showing end-to-end work","Fluent in Figma and design systems","Clear written communication for async work"]'::jsonb,
    '["Figma","UX Research","Prototyping","Design Systems","Wireframing","Usability Testing","HTML","CSS"]'::jsonb,
    '[{"name":"Nia Thompson","title":"Design Director","email":"nia.thompson@orbitalcraft.com"},{"name":"Felix Wagner","title":"Recruiter","email":"felix.wagner@orbitalcraft.com"}]'::jsonb
  ),
  (
    'cobalt-marketing-specialist',
    'Digital Marketing Specialist',
    'Cobalt Crest',
    'Cobalt Crest is a performance-marketing agency for e-commerce brands. You will manage paid and email campaigns for three to four clients.',
    'Remote — US',
    'mid',
    '$60,000 – $75,000',
    'Full-time',
    '2026-12-19',
    'Cobalt Crest is looking for a mid-level Digital Marketing Specialist to run Google and Meta ad campaigns, build email flows in HubSpot, and report on what is working for each client.',
    '["Plan and manage Google Ads and Meta Ads budgets","Build and test email marketing flows","Run A/B tests on landing pages and creative","Write client-facing weekly performance reports"]'::jsonb,
    '["2–4 years of hands-on digital marketing experience","Comfortable in ad platforms and analytics","Can explain performance clearly to clients","Bonus: experience with HubSpot"]'::jsonb,
    '["Google Ads","Meta Ads","SEO","Email Marketing","Analytics","Copywriting","A/B Testing","HubSpot"]'::jsonb,
    '[{"name":"Marcus Bell","title":"Growth Lead","email":"marcus.bell@cobaltcrest.com"},{"name":"Ines Silva","title":"Talent Acquisition","email":"ines.silva@cobaltcrest.com"}]'::jsonb
  ),
  (
    'halcyon-people-ops',
    'People Operations Coordinator',
    'Halcyon People',
    'Halcyon People provides part-time HR support to remote startups. The team is distributed across four time zones.',
    'Remote — US',
    'entry',
    '$45,000 – $55,000',
    'Full-time',
    '2026-12-14',
    'Halcyon People is hiring a People Operations Coordinator to schedule interviews, run onboarding checklists, and keep employee records organized. This is a good first role in HR for someone who is detail-oriented and discreet.',
    '["Schedule interviews and coordinate calendars","Run new-hire onboarding checklists","Keep employee records updated in the ATS and HRIS","Answer routine questions from contractors about policies"]'::jsonb,
    '["0–2 years of administrative, HR, or operations experience","Very organized and reliable with confidential information","Comfortable with Google Workspace and Notion","Clear, friendly written communication"]'::jsonb,
    '["HR","Onboarding","Google Workspace","Notion","Communication","Scheduling","Confidentiality","ATS"]'::jsonb,
    '[{"name":"Leah Brooks","title":"Head of People","email":"leah.brooks@halcyonpeople.com"},{"name":"Samir Khan","title":"Recruiter","email":"samir.khan@halcyonpeople.com"}]'::jsonb
  ),
  (
    'ironbark-support-engineer',
    'Technical Support Engineer',
    'Ironbark Cloud',
    'Ironbark Cloud sells a managed data pipeline product. Support engineers debug customer issues with logs and SQL and work directly with engineers.',
    'Remote — US/EU',
    'mid',
    '$65,000 – $80,000',
    'Full-time',
    '2026-12-18',
    'Ironbark Cloud is looking for a Technical Support Engineer to troubleshoot customer data pipelines, read logs, reproduce issues in SQL, and translate technical fixes into clear updates for customers.',
    '["Troubleshoot customer issues using logs, SQL, and API tracing","Reproduce problems and file detailed tickets","Write runbooks and knowledge-base articles","Escalate clearly to engineering when needed"]'::jsonb,
    '["2–4 years in technical support or a similar role","Working knowledge of Linux, SQL, and APIs","Some scripting experience (Python is a plus)","Calm, clear communicator under pressure"]'::jsonb,
    '["Linux","SQL","APIs","Troubleshooting","Python","Customer Support","Networking","Log Analysis"]'::jsonb,
    '[{"name":"Chris Nolan","title":"Support Manager","email":"chris.nolan@ironbarkcloud.com"},{"name":"Amina Yusuf","title":"Recruiter","email":"amina.yusuf@ironbarkcloud.com"}]'::jsonb
  ),
  (
    'wayline-customer-success',
    'Customer Success Manager',
    'Wayline',
    'Wayline makes delivery-tracking software for mid-sized logistics teams. Customer Success owns onboarding and renewals for about 40 accounts.',
    'Remote — US',
    'mid',
    '$70,000 – $85,000',
    'Full-time',
    '2026-12-13',
    'Wayline is hiring a Customer Success Manager to onboard new logistics customers, run quarterly business reviews, and keep renewals on track. You will own a portfolio of accounts and work closely with sales.',
    '["Onboard new customer accounts and train their teams","Run quarterly business reviews","Monitor health metrics and flag renewal risk","Identify expansion opportunities with sales"]'::jsonb,
    '["2–4 years in customer success or account management","Comfortable with Salesforce or a similar CRM","Confident presenting to small groups","Organized enough to manage 40 accounts"]'::jsonb,
    '["Customer Success","Account Management","Salesforce","Onboarding","Retention","Communication","QBRs","Upselling"]'::jsonb,
    '[{"name":"Jordana Price","title":"VP Customer Success","email":"jordana.price@wayline.co"},{"name":"Peter Lin","title":"Talent Acquisition","email":"peter.lin@wayline.co"}]'::jsonb
  ),
  (
    'signalslate-junior-data-scientist',
    'Junior Data Scientist',
    'Signal & Slate',
    'Signal & Slate builds forecasting models for subscription businesses. Junior scientists own small analyses and work with a senior scientist on model reviews.',
    'Remote — US/EU',
    'entry',
    '$60,000 – $75,000',
    'Full-time',
    '2026-12-12',
    'Signal & Slate is looking for a Junior Data Scientist to build small forecasting and churn analyses in Python, write clear summaries of findings, and help maintain the team''s notebooks and dashboards.',
    '["Analyze customer and revenue data in Python and SQL","Build and evaluate simple forecasting models","Write clear summaries of findings for non-technical stakeholders","Maintain notebooks and reusable analysis code"]'::jsonb,
    '["0–2 years of experience or relevant coursework/projects","Comfortable with Python, pandas, and SQL","Basic statistics and model evaluation knowledge","Good written communication"]'::jsonb,
    '["Python","pandas","SQL","Machine Learning","Statistics","Jupyter","Communication","Forecasting"]'::jsonb,
    '[{"name":"Dr. Anya Petrova","title":"Lead Data Scientist","email":"anya.petrova@signalandslate.com"},{"name":"Joel Martin","title":"Recruiter","email":"joel.martin@signalandslate.com"}]'::jsonb
  )
on conflict (id) do update set
  title = excluded.title,
  company = excluded.company,
  company_about = excluded.company_about,
  location = excluded.location,
  level = excluded.level,
  salary = excluded.salary,
  employment_type = excluded.employment_type,
  posted_at = excluded.posted_at,
  description = excluded.description,
  responsibilities = excluded.responsibilities,
  requirements = excluded.requirements,
  skills = excluded.skills,
  recruiter_contacts = excluded.recruiter_contacts;
