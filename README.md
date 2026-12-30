# Remotejowi

**Land your remote job today. Apply where you are a top applicant and save hundreds of hours.**

Remotejowi is a full-stack job-search copilot for entry- and mid-level remote roles, focused on
worldwide and emerging-market openings.

## Stack

- **TanStack Start** (React 19, SSR, server functions) + Vite 8, deployed on **Vercel** (Nitro)
- **Supabase** — Auth (email/password + Google OAuth) and Postgres with Row Level Security
- **AI** — free-tier failover across OpenAI-compatible providers: **Gemini → Groq → OpenRouter**
  (`openai` SDK), with deterministic fallbacks so every feature also works without AI keys
- **Pesapal API v3** — $10/month Pro checkout (Mobile Money & card), callback + IPN verification
- **DuckDuckGo → Bing** HTML search — builds the "Verify Sources" links for blueprints
- Tailwind CSS v4 + shadcn-style components · CV parsing via `unpdf`

## Product flow (job detail page)

Strict top-to-bottom order:

1. **Job header** — role title, company, salary, posted time (`Posted 3h ago`) and a high-contrast
   **Accepted locations** badge.
2. **Winner Blueprint (free)** — typical winning profile, must-have keywords, standout signals,
   rejection reasons, plus a **Verify Sources** list of real public URLs (search-grounded; never
   fabricated) and the official company website. Cached per job in `job_blueprints` and surfaced
directly on the job card in the feed.
3. **Step 1 — Check My Readiness for This Role (free forever; expands into a to-do task list)** — unlimited CV readiness score and
   the exact missing gaps compared with the Winner Blueprint.
4. **Step 2 — Step-by-Step Execution Plan (Pro, $10/month)** — mini-project to build, CV bullet
   rewrites, gap fixes, ordered steps. Locked for free users; generated server-side only for active
   Pro subscriptions.
5. **Step 3 — 1-Click Apply to Direct Hiring Manager (Pro, $10/month)** — verified contact (name,
   role, email) plus a pre-written outreach/application message grounded in the CV. Contacts are
   never sent to free accounts.

Supporting features: **application tracker** (`/tracker`), saved shortlist (20 on Free), match
scores on every job card, and a Worldwide-only filter. Each **job card in the feed already shows
the Winner Blueprint preview** and a “Check My Readiness for This Role” CTA — blueprint first, not
job-board-first. When a job has no verified recruiter email, Step 3 always falls back to the
official company website (resolved via search, cached in `job_blueprints.website`) plus the
original posting.

## Plans

| | Free | Pro ($10/month) |
| --- | --- | --- |
| CV readiness checks | Unlimited — free forever | Unlimited |
| Winner Blueprint + Verify Sources | ✅ | ✅ |
| Application tracker | ✅ | ✅ |
| Saved jobs | 20 | Unlimited |
| Step-by-Step Execution Plan | 🔒 | ✅ |
| 1-Click Apply (hiring-manager contact + message) | 🔒 | ✅ |

All Pro outputs are gated server-side (plan check in server functions; RLS on user data; service
role only used for billing/caches).

## Real job pipeline

`scripts/ingest-jobs.mjs` pulls live listings from **We Work Remotely** (RSS), **Himalayas**,
**Remote4Africa**, **Truly Remote Work**, **Remote OK**, **Jobicy**, **Working Nomads** and
**Remotive**.

- Keeps **entry, mid and senior** roles across all locations — worldwide, emerging markets and
  US/EU-only — with the exact accepted region shown on every card.
- Stores the exact accepted-location scope (`location_scope` + normalized location text).
- **14-day expiry:** jobs with `posted_at` older than 14 days are rejected during ingestion and
  permanently deleted from Supabase (plus cascade cleanup); the job feed query also filters
  `posted_at >= now - 14d` so expired roles never show between runs.
- **5-minute schedule:** `.github/workflows/ingest.yml` runs `node scripts/ingest-jobs.mjs` every
  5 minutes (`*/5 * * * *`). Add repo secrets: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`,
  `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `HUNTER_API_KEY` (optional).
- Enrichment: `npm run ingest:jobs -- --enrich` attaches verified recruiter contacts via Hunter.io
  (credit-limited; `HUNTER_MAX` per run).
- Local run: `npm run ingest:jobs` (`--dry-run` to preview).

## AI provider failover

`src/lib/ai.server.ts` uses the `openai` SDK with three providers (skipping any without a key):

| Task | Order |
| --- | --- |
| Readiness / gap analysis | Groq `openai/gpt-oss-120b` → Gemini → OpenRouter |
| Blueprint research, execution plan, outreach | Gemini → Groq → OpenRouter |

- Models are configurable via `GEMINI_MODEL` (default `gemini-3.5-flash-lite`), `GROQ_MODEL`
  (`openai/gpt-oss-120b`), `OPENROUTER_MODEL` (`openrouter/free`).
- Requests ask for strict JSON, retry without `response_format` if a provider rejects it, and land
  on deterministic generators if all providers fail.
- Gemini 2.5 Flash is no longer available to new users; 3.5 Flash Lite is used instead.

## Pesapal checkout

- `startPesapalCheckoutFn` gets a token, registers the IPN URL, submits a $10 USD order, stores it in
  `pesapal_orders`, and redirects the user to Pesapal.
- `/billing/callback` verifies the order (`GetTransactionStatus`) and activates Pro (30 days).
- `/api/pesapal/ipn` (GET/POST) is the server-to-server notification; it verifies and activates the
  subscription without needing a browser session.
- `DEV_BYPASS_CODE` on `/upgrade` lets a developer/QA redeem a code instead of paying.
- The old demo `activate_pro()` RPC has been removed.

## Local setup

```bash
cp .env.example .env
npm install
npm run dev              # http://localhost:3000
npm run build            # Vite + Nitro build + TypeScript check
npm run ingest:jobs      # refresh the job board (48h window)
```

Supabase setup: run `supabase/setup.sql` in the SQL editor (or the migrations in order:
`0001_schema.sql`, `0003_job_links.sql`, `0004_upgrade.sql`, `0005_upgrade2.sql`). Then set
`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` and the AI/Pesapal keys.

## Project structure

```
src/
  routes/               TanStack Start file routes
    index.tsx           Landing (hero: "Land your remote job today…")
    jobs.index.tsx      Job board (q / level / worldwide) + match scores
    jobs.$jobId.tsx     Job header + 5-step workspace
    _authed/            profile, tracker, saved, upgrade
    billing.callback.tsx  Pesapal redirect handler
    api.pesapal.ipn.ts    Pesapal IPN endpoint
  server/
    jobs.ts             list, workspace (blueprint cache, 48h guard), saved
    features.ts         readiness (free), execution plan (Pro), outreach (Pro)
    blueprints.ts       shared job_blueprints cache + source research
    billing.ts          Pesapal checkout/verify server fns + dev bypass
    pesapal.server.ts   Pesapal API v3 client (token, IPN, order, status, activatePro)
    applications.ts     tracker
  lib/
    ai.server.ts        openai SDK failover (Gemini/Groq/OpenRouter) + prompts
    search.server.ts    DuckDuckGo → Bing source research
    features.ts         deterministic fallbacks (readiness, blueprint, plan, outreach)
    supabase.server.ts  user + admin clients
supabase/migrations/    schema (0001/0003/0004/0005)
supabase/setup.sql      one-paste schema
scripts/ingest-jobs.mjs scraper + 48h purge + optional Hunter enrichment
.github/workflows/ingest.yml  5-minute ingestion schedule
```

## Security

- RLS on all user tables; `job_blueprints` public read; `pesapal_orders` service-role only.
- Pro gating is server-side: contacts and execution plans are never returned to free accounts.
- No AI attribution labels are shown anywhere in the UI.
