# Remotejowi

**The job-search copilot for entry- and mid-level remote job seekers.**

Stop getting filtered out. Start getting interviews.

Remotejowi helps early-career candidates apply faster, fix the gaps in their CV before applying,
and reach recruiters directly instead of disappearing into an ATS black hole.

| Problem | Feature |
| --- | --- |
| Applications eat your week | **1-Click Apply Kit** — tailored answers to standard ATS questions + a matching cover letter, grounded strictly in your CV |
| Rejections with no explanation | **CV Readiness Score & Booster Tasks** — a 0–100 score for a specific job plus concrete, finishable tasks with point boosts |
| Hundreds of applicants, zero humans | **Winner Blueprint & Recruiter Contacts** — the winning profile for the role, plus hiring-manager / recruiter emails (Pro) |

## Stack

- **TanStack Start** (React 19, SSR, server functions) + Vite 8
- **Supabase** — Auth (email/password + Google OAuth) and Postgres storage with Row Level Security
- **AI** — any OpenAI-compatible provider (DeepInfra `openai/gpt-oss-120b` by default; OpenAI also supported). Every AI feature has a deterministic fallback so the app works without a key
- **Tailwind CSS v4** + shadcn-style components
- **Nitro** server preset → deploys to **Vercel** (Cloudflare Workers also supported by Nitro)
- CV parsing via `unpdf` (PDF text extraction on the server)

## What's in the app

- Public landing page + job board (filter by keyword and level)
- Sign up / sign in with email + password or Google
- Profile: upload a CV (PDF → text) or paste it, set target role and experience level
- Live job board: 124 real remote roles, entry/mid filters, “Worldwide only” toggle, and a
  deterministic **match score** on every card once your CV is saved
- Job page with a guided “Your next step” strip and three panels:
  1. **ATS Readiness Score** — score, missing keywords, booster tasks with point boosts
  2. **Instant Apply Kit** — five tailored screening answers + cover letter, each with a copy button
  3. **Winner Blueprint & Recruiter Emails** — typical profile, must-have keywords, standout
     signals, rejection reasons; Pro sees verified contacts and can generate an **outreach email**
- **Application tracker** (`/tracker`): move roles Applied → Interviewing → Offer / Rejected
- Saved jobs shortlist (persists in Postgres)
- Upgrade page that flips the account to Pro (demo checkout — see below)

### Plans

| | Free | Pro ($9/month) |
| --- | --- | --- |
| CV readiness scores | 3 per calendar month | Unlimited |
| Apply Kits | 1 total | Unlimited |
| Saved jobs | 20 | Unlimited |
| Application tracker | ✅ Included | ✅ Included |
| Winner Blueprint | Visible | Visible |
| Recruiter emails | 🔒 Locked (teaser only) | ✅ Unlocked (`mailto:` links) |
| AI outreach email writer | 🔒 Locked | ✅ Unlimited |

Limits are enforced **server-side** in the server functions (`src/server/features.ts`,
`src/server/jobs.ts`). The recruiter emails are stripped from the response for Free users — they
never reach the browser on the free tier.

## Local setup

Requirements: Node 20+ (Node 24 recommended), npm.

```bash
cp .env.example .env      # fill in the values below
npm install
npm run dev               # http://localhost:3000
```

### Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `SUPABASE_URL` | yes | Supabase project URL |
| `SUPABASE_ANON_KEY` | yes | Supabase anon/public key |
| `DEEPINFRA_API_KEY` | no | Enables AI-assisted panels via DeepInfra (model `openai/gpt-oss-120b` by default) |
| `AI_MODEL` | no | Model override for the OpenAI-compatible endpoint |
| `AI_BASE_URL` | no | OpenAI-compatible base URL override (defaults: DeepInfra or OpenAI) |
| `OPENAI_API_KEY` | no | Alternative provider (takes priority when set) |
| `OPENAI_MODEL` | no | Defaults to `gpt-4o-mini` |
| `HUNTER_API_KEY` | no | Used only by the job ingestion script (`--enrich`) to add recruiter emails |

If Supabase env vars are missing the app still boots (pages render), but auth and the job list show
a "Supabase is not configured" notice.

### Supabase project setup

1. Create a project at [supabase.com](https://supabase.com).
2. In **SQL Editor**, paste **`supabase/setup.sql`** (all tables, RLS, triggers and RPCs) and click Run.
   (Or run `supabase/migrations/0001_schema.sql` then `0003_job_links.sql`.)
   If an older prototype left a `public.jobs` table with a different shape, the migration renames it to
   `jobs_legacy_stub` instead of dropping it.
3. Populate the board with **real, live listings**:
   ```bash
   npm run ingest:jobs              # fetch + sync from 6 public job feeds
   npm run ingest:jobs -- --dry-run # inspect what would be imported
   npm run ingest:jobs -- --enrich  # also look up recruiter emails via Hunter (credit-limited)
   ```
3. Copy **Project Settings → API → Project URL** and **anon public key** into `.env`.
4. **Authentication → URL Configuration**:
   - Site URL: `http://localhost:3000`
   - Redirect URLs (add both local + production):
     - `http://localhost:3000/auth/callback`
     - `https://<your-vercel-domain>/auth/callback`
5. **Authentication → Providers**:
   - **Email** is enabled by default. Tip: turn off *Confirm email* during development if you want
     instant sign-up; with it on, new users get a confirmation link that routes through
     `/auth/callback`.
   - **Google** (optional): enable the provider, paste your Google OAuth client ID/secret, and add
     `https://<project-ref>.supabase.co/auth/v1/callback` as an authorized redirect URI in Google
     Cloud Console.

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start Vite dev server on port 3000 |
| `npm run build` | Production build (Vite + Nitro) and TypeScript check |
| `npm run preview` | Preview the production build |
| `npm run start` | Run the Node server from `.output/` |
| `npm run typecheck` | `tsc --noEmit` |

Seed listings are regenerated from `src/data/jobs.json` with `node scripts/gen-seed.mjs`.

## Deploying to Vercel

Vercel is the chosen target (this app has server functions, auth and AI calls — static hosting like
GitHub Pages cannot run it).

The repo already includes `vercel.json` and Nitro is configured in `vite.config.ts`, so the build
writes `.vercel/output` (Vercel Build Output API v3). To ship:

1. Push this repo to GitHub (public).
2. In Vercel: **Add New… → Project → Import Git Repository**.
3. Build command `npm run build` (already pinned in `vercel.json`; framework: Other).
4. Add environment variables for **Production and Preview**:
   - `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `OPENAI_API_KEY` (optional), `OPENAI_MODEL` (optional).
5. Deploy. Then copy the deployment URL into Supabase **Redirect URLs** as
   `https://<domain>/auth/callback`, and set the Supabase **Site URL** to that domain.
6. Optional: run `vercel --prod` locally with `VERCEL_TOKEN` set for CLI deploys.

### Demo checkout

The $9/month upgrade calls the `activate_pro()` SQL function (security definer, scoped to
`auth.uid()`), so clicking **Upgrade** flips the signed-in user to Pro immediately. **No payment
provider is wired and no card is collected.** Before taking real payments, replace the
`upgradeToProFn` handler in `src/server/billing.ts` with a checkout session from Stripe/Paddle and
flip the plan from your webhook instead.

### Real job listings

The board is populated from live public feeds by `scripts/ingest-jobs.mjs`:

- **We Work Remotely** RSS (customer support, design, programming, all-other)
- **Himalayas** API (26 pages per sync)
- **Remote4Africa** (entry-level and general listing pages — Africa & worldwide roles)
- **Truly Remote Work** RSS (worldwide-only roles)
- **RemoteOK**, **Jobicy**, **Working Nomads**, **Remotive** APIs

The script filters for entry/mid-level relevance, removes senior roles and non-target verticals,
and keeps only roles open **worldwide or across emerging markets** (Africa, Asia-Pacific, Latin
America, EMEA). US/EU/UK-only listings are dropped. It normalises locations/salaries, extracts
responsibilities/requirements/skills, stores the original posting URL (`apply_url`), source and
`location_scope` (`worldwide` / `emerging`), and upserts into `jobs`. Jobs no longer present in
the fetched selection are removed. Re-run it on a schedule (e.g. GitHub Actions/Cron) to keep the
board fresh.

**Recruiter emails** come only from the database (`jobs.recruiter_contacts`). With `--enrich`,
the script uses the Hunter.io API against company domains found in job posts (up to
`HUNTER_MAX` per run) and stores the best matching personal contacts. Jobs without enrichment
simply show “No contacts are listed for this job yet.” The model never generates email addresses.

## How the AI and fallbacks work

The generators (readiness, Apply Kit, Winner Blueprint, outreach email) live in
`src/lib/ai.server.ts` and `src/lib/features.ts`.

- Provider order: `OPENAI_API_KEY` if set, otherwise `DEEPINFRA_API_KEY` (default model
  `openai/gpt-oss-120b`, `reasoning_effort: low`), or `AI_BASE_URL`/`AI_MODEL` overrides. The
  server asks for strict JSON (temperature 0.3), validates every field, and retries without
  `response_format` if a provider rejects it. Job facts are supplied in the prompt, so the model
  does not rely on training data for company/role facts.
- If the key is missing, the request fails, or the response is malformed, the deterministic
  generator is used and the response is tagged `source: 'fallback'` (shown as "Deterministic mode"
  in the UI).
- **Grounding rule:** deterministic answers quote or paraphrase only sentences from the CV, and the
  AI prompts explicitly forbid inventing employers, schools, dates, metrics, or skills.
- Recruiter emails always come from the `jobs.recruiter_contacts` column — the AI never generates
  contact addresses.

## Project structure

```
src/
  routes/               TanStack Start file routes
    __root.tsx          Shell, nav/footer, session context (beforeLoad → getSessionFn)
    index.tsx           Landing page
    jobs.index.tsx      Job board with ?q=, ?level=, ?worldwide= search params + match scores
    jobs.$jobId.tsx     Job detail + 3-panel workspace + tracker + outreach
    _authed.tsx         Pathless auth guard (redirects to /login)
    _authed/profile.tsx CV upload (PDF/paste), target role, experience level
    _authed/saved.tsx   Shortlist
    _authed/tracker.tsx Application tracker board
    _authed/upgrade.tsx Pricing + demo checkout
    login.tsx / signup.tsx / logout.tsx / auth.callback.tsx
  server/               Server functions (server-side auth, limits, AI calls)
    auth.ts             login / signup / Google OAuth / callback / session
    jobs.ts             list, job workspace, save/unsave, saved list
    features.ts         runReadiness / runApplyKit / runBlueprint / runOutreach (limits)
    applications.ts     tracker status get/set (RLS-scoped)
    profile.ts          save profile, extract text from PDF
    billing.ts          demo upgrade → activate_pro()
  lib/
    cv.ts               deterministic CV analysis (keywords, sections, metrics, evidence)
    features.ts         deterministic generators for all three panels
    ai.server.ts        OpenAI JSON calls + validation + fallback
    supabase.server.ts  @supabase/ssr server client (cookies)
    session.server.ts   loadSession(): user + profile + plan
    limits.ts           free-tier limits and pricing constants
    types.ts            shared types
  components/           Navbar, JobCard, ScoreRing, JobWorkspace, PricingCards, ui/*
supabase/migrations/    SQL schema (0001, 0003)
supabase/setup.sql      one-paste schema
scripts/ingest-jobs.mjs real-job feed ingestion (+ optional Hunter enrichment)
```

## Security model

- **RLS on every table.** Profiles, saved jobs, checks, kits and blueprints are readable/writable
  only by their owner (`auth.uid()`). Jobs are public read.
- **Subscriptions are read-only for users.** The only write path is `activate_pro()` (security
  definer, revokes public execute, grants authenticated) — the demo checkout.
- **The paywall is enforced in server functions**, not the UI: free users get `contactsLocked:
  true` with an empty `contacts` array. The emails are not serialized to the client.
- **Login redirects are sanitized** (`safeRedirectPath`) to same-origin paths only.
- **Inputs are constrained** in validators (lengths, enum checks) and CV text is capped at 30k chars.

## Acceptance checklist

- [x] Sign up / sign in (email + password, Google OAuth)
- [x] Upload a CV as PDF (text extracted) or paste it; saved to profile
- [x] Browse curated entry/mid remote jobs; filter by keyword + level
- [x] Open a job and run all three panels end to end
- [x] Readiness Check returns a score and ≥1 actionable task with a score boost
- [x] Apply Kit returns tailored answers grounded in the CV + a cover letter
- [x] Winner Blueprint returns typical profile, must-have keywords, standout signals, rejection reasons
- [x] Free tier enforces 3 checks/month, 1 Apply Kit, 20 saved jobs; emails hidden
- [x] Pro tier unlocks recruiter emails (`mailto:` links)
- [x] Upgrade flips the user to Pro and emails become visible
- [x] Saved jobs persist across reloads (Postgres)
- [x] Runs locally with `npm run dev`, builds with `npm run build`
