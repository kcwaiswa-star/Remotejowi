import { Link, createFileRoute } from '@tanstack/react-router'
import {
  ArrowRight,
  ClipboardList,
  Globe,
  ListChecks,
  Mail,
  Search,
  Send,
  Sparkles,
  Target,
  Upload,
} from 'lucide-react'
import { PricingCards } from '../components/PricingCards'
import { Badge } from '../components/ui/badge'
import { buttonVariants } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'

export const Route = createFileRoute('/')({
  component: LandingPage,
})

const problems = [
  {
    icon: Target,
    problem: 'Your CV is filtered out before a human reads it.',
    feature: 'ATS Readiness Score + Boosters',
    body: `Get a 0–100 score for your CV against the exact job, then a short list of concrete fixes with point boosts — missing keywords, unquantified impact, no projects section. Tick them off and watch your score rise before you apply.`,
  },
  {
    icon: ClipboardList,
    problem: 'Every application asks the same five questions.',
    feature: 'Instant Apply Kit',
    body: `Stop retyping “Why do you want to work here?” Get tailored answers and a matching cover letter, grounded strictly in your own CV facts — never invented — ready to paste into the form.`,
  },
  {
    icon: Mail,
    problem: 'Hundreds apply. Nobody ever sees a human.',
    feature: 'Winner Blueprint + Recruiter Emails',
    body: `See what winning applicants for this role look like, why similar applications get rejected — then email the hiring team directly. Pro unlocks verified recruiter contacts and writes your outreach email from your CV.`,
  },
]

const steps = [
  {
    icon: Upload,
    title: 'Upload your CV once',
    body: 'Drop in a PDF or paste the text. Every score, answer and email is built from it.',
  },
  {
    icon: Search,
    title: 'Pick a role open to you',
    body: 'Entry- and mid-level roles filtered to worldwide and emerging-market openings — not US-only noise.',
  },
  {
    icon: Target,
    title: 'Score and fix your CV',
    body: 'Run the ATS readiness score and finish the booster tasks until your CV clears the filter.',
  },
  {
    icon: ClipboardList,
    title: 'Generate the Apply Kit',
    body: 'Tailored answers + cover letter in one click. Copy, paste, apply.',
  },
  {
    icon: Send,
    title: 'Reach the recruiter. Track it.',
    body: 'On Pro, email the hiring team with an AI outreach note. Move every application through your tracker.',
  },
]

const advantage = [
  {
    icon: Globe,
    title: 'Open worldwide, not US-only',
    body: 'We filter live feeds to roles open worldwide or across Africa, Asia and Latin America. The worst time-sink on remote boards — region-locked listings — is gone.',
  },
  {
    icon: Sparkles,
    title: 'Match score on every role',
    body: 'Your CV is compared against every job’s skills and requirements the moment you open the board — so you know where you stand before spending a score.',
  },
  {
    icon: ListChecks,
    title: 'Application tracker built in',
    body: 'Move roles from Applied → Interviewing → Offer, and see your whole search in one board. No spreadsheet needed.',
  },
]

const faqs = [
  {
    q: 'Is this another US-only job board?',
    a: 'No. We pull from eight live feeds and drop US/EU-only roles. What remains is open worldwide or across Africa, Asia-Pacific, Latin America and EMEA — and you can toggle “Worldwide only” to see just roles with no location limits.',
  },
  {
    q: 'I have almost no experience yet. Is this for me?',
    a: 'That is exactly who we built it for. Entry-level roles and booster tasks are designed for CVs built from projects, coursework, volunteering and early work — we show you the gaps and exactly how to close them.',
  },
  {
    q: 'Will the Apply Kit and outreach email sound like me?',
    a: 'Every answer is generated only from facts in your CV — your projects, skills and results. Nothing is invented, and you can edit anything before you paste or send it.',
  },
  {
    q: 'What do I get with Pro?',
    a: 'Unlimited readiness scores and Apply Kits, unlimited saved jobs, the full Winner Blueprint, direct recruiter emails, and the AI outreach email writer. $9/month — the free plan covers 3 scores a month, 1 Apply Kit, and contacts stay locked.',
  },
  {
    q: 'How fresh are the listings?',
    a: 'They come from We Work Remotely, Himalayas, Remote4Africa, Truly Remote Work, Remote OK, Jobicy, Working Nomads and Remotive. Every sync removes stale roles and stores a direct link to the original posting, so no expired ghost jobs.',
  },
]

function LandingPage() {
  const { session } = Route.useRouteContext()

  return (
    <div>
      {/* ----------------------------------------------------------- hero */}
      <section className="relative overflow-hidden border-b border-border">
        <div className="absolute inset-0 grid-bg opacity-70" aria-hidden="true" />
        <div
          className="absolute -top-48 left-1/2 h-[34rem] w-[56rem] -translate-x-1/2 rounded-full bg-indigo-100/70 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6 md:py-28">
          <div className="mx-auto max-w-3xl text-center">
            <Badge variant="outline" className="bg-white/80">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              For early-career remote job seekers worldwide
            </Badge>
            <h1 className="mt-5 text-4xl font-bold tracking-tight sm:text-6xl">
              Stop applying blind.
              <br />
              <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
                Start getting replies.
              </span>
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-lg text-muted-foreground">
              Remotejowi is the career copilot for entry- and mid-level remote roles. Score your CV
              against each job, fix what blocks the ATS, generate tailored answers in one click,
              and reach the recruiter directly — from anywhere.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              {session.user || !session.configured ? (
                <Link to="/jobs" search={{}} className={buttonVariants({ size: 'lg' })}>
                  Browse roles open to you
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <>
                  <Link to="/signup" search={{}} className={buttonVariants({ size: 'lg' })}>
                    Get my free CV score
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to="/jobs"
                    search={{}}
                    className={buttonVariants({ size: 'lg', variant: 'outline' })}
                  >
                    Browse jobs
                  </Link>
                </>
              )}
            </div>
            <p className="mt-4 text-sm text-muted-foreground">
              {session.configured
                ? 'Free to start · Pro $9/month · No credit card for the free plan'
                : 'Preview mode: job browsing is enabled; add Supabase credentials to enable accounts.'}
            </p>

            <div className="mx-auto mt-10 grid max-w-2xl gap-3 text-left sm:grid-cols-3">
              {[
                ['8 live feeds', 'filtered for global access'],
                ['0 US-only listings', 'worldwide + emerging markets'],
                ['$0 to start', '3 scores a month, no card'],
              ].map(([headline, sub]) => (
                <div key={headline} className="rounded-2xl border border-border bg-white/70 px-4 py-3 backdrop-blur">
                  <p className="text-sm font-semibold">{headline}</p>
                  <p className="text-xs text-muted-foreground">{sub}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------- problems */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Why applications go nowhere
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
            Three walls between you and the interview
          </h2>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {problems.map(({ icon: Icon, problem, feature, body }) => (
            <Card key={feature} className="flex flex-col">
              <CardHeader>
                <div className="mb-2 grid h-10 w-10 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
                  <Icon className="h-5 w-5" />
                </div>
                <p className="text-sm font-medium text-muted-foreground">{problem}</p>
                <CardTitle>{feature}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-muted-foreground">{body}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* ------------------------------------------- worldwide advantage */}
      <section className="border-y border-border bg-muted/40">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                Built for candidates worldwide
              </p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
                Remote jobs that are actually open to where you live
              </h2>
              <p className="mt-4 text-muted-foreground">
                Most “remote” boards are US-only boards in disguise. We pull from eight live feeds
                and filter out roles restricted to US, UK or EU residents — keeping the ones open
                worldwide or across Africa, Asia-Pacific, Latin America and EMEA.
              </p>
              <p className="mt-3 text-muted-foreground">
                Every listing links straight to the original posting. No expired ghost roles, no
                invented companies, no paywalled apply links.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link to="/jobs" search={{}} className={buttonVariants()}>
                  See roles open to you
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Badge variant="outline" className="bg-white">
                  <Globe className="h-3.5 w-3.5" />
                  Worldwide-only filter
                </Badge>
              </div>
            </div>

            <div className="grid gap-4">
              {advantage.map(({ icon: Icon, title, body }) => (
                <div key={title} className="flex gap-4 rounded-2xl border border-border bg-background p-5 shadow-sm">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold">{title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------- how it works */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            How it works
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
            From CV upload to recruiter email in five steps
          </h2>
        </div>

        <ol className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-5">
          {steps.map(({ icon: Icon, title, body }, index) => (
            <li key={title} className="rounded-2xl border border-border bg-background p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="grid h-9 w-9 place-items-center rounded-lg bg-indigo-50 text-indigo-600">
                  <Icon className="h-4 w-4" />
                </span>
                <span className="text-xs font-semibold text-muted-foreground">
                  Step {index + 1}
                </span>
              </div>
              <h3 className="mt-4 text-sm font-semibold">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* --------------------------------------------------------- pricing */}
      <section id="pricing" className="mx-auto max-w-5xl px-4 pb-20 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">Pricing</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
            Free to start. $9 when you want to reach a human.
          </h2>
          <p className="mt-3 text-muted-foreground">
            Scores, kits and the tracker are yours to try. Pro unlocks the recruiter emails and the
            outreach writer — the shortcuts that skip the queue.
          </p>
        </div>

        <div className="mt-12">
          <PricingCards
            currentPlan={session.user ? session.plan : undefined}
            renderCta={(tier) =>
              tier === 'free' ? (
                <Link
                  to={session.user || !session.configured ? '/jobs' : '/signup'}
                  search={{}}
                  className={buttonVariants({ variant: 'outline', className: 'w-full' })}
                >
                  {session.user || !session.configured ? 'Browse jobs' : 'Sign up free'}
                </Link>
              ) : !session.configured ? (
                <span
                  className={buttonVariants({
                    variant: 'secondary',
                    className: 'pointer-events-none w-full opacity-60',
                  })}
                >
                  <Sparkles className="h-4 w-4" />
                  Enable Supabase to upgrade
                </span>
              ) : (
                <Link to="/upgrade" className={buttonVariants({ className: 'w-full' })}>
                  <Sparkles className="h-4 w-4" />
                  {session.plan === 'pro' ? 'You are on Pro' : 'Go Pro'}
                </Link>
              )
            }
          />
        </div>
      </section>

      {/* ------------------------------------------------------------- faq */}
      <section className="mx-auto max-w-3xl px-4 pb-20 sm:px-6">
        <h2 className="text-center text-2xl font-bold tracking-tight">Questions, answered</h2>
        <div className="mt-8 space-y-3">
          {faqs.map(({ q, a }) => (
            <details
              key={q}
              className="group rounded-2xl border border-border bg-card p-5 open:shadow-sm"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold">
                {q}
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-border text-muted-foreground transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* ----------------------------------------------------- final cta */}
      <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-700 px-6 py-14 text-center text-white sm:px-12">
          <div
            className="absolute inset-0 opacity-20"
            style={{
              backgroundImage:
                'radial-gradient(circle at 20% 20%, white 1px, transparent 1px), radial-gradient(circle at 70% 60%, white 1px, transparent 1px)',
              backgroundSize: '42px 42px',
            }}
            aria-hidden="true"
          />
          <div className="relative mx-auto max-w-2xl">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Your next application can be the one that gets a reply.
            </h2>
            <p className="mt-3 text-indigo-100">
              Upload your CV, pick a role open to you, and run the readiness score in under five
              minutes.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link
                to={session.user || !session.configured ? '/jobs' : '/signup'}
                search={{}}
                className={buttonVariants({ size: 'lg', variant: 'secondary' })}
              >
                {session.user || !session.configured ? 'Browse jobs' : 'Get my free CV score'}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/upgrade"
                className={buttonVariants({
                  size: 'lg',
                  variant: 'outline',
                  className: 'border-white/40 bg-white/10 text-white hover:bg-white/20',
                })}
              >
                See Pro — $9/month
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
