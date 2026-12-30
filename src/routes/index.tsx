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
    feature: 'Winner Blueprint + Free Readiness Check',
    body: `See the profile and proof-of-work that got people hired into this exact role — with clickable sources you can verify yourself. Then check your CV against it for free, unlimited, and see the exact gaps to close.`,
  },
  {
    icon: ClipboardList,
    problem: 'You know what is missing, but not what to do about it.',
    feature: 'Step-by-Step Execution Plan',
    body: `Unlock a precise plan built from your CV and this role's blueprint: one small proof-of-work project to ship, before/after rewrites of your CV bullets, and a fix for every gap — in the order that raises your odds fastest.`,
  },
  {
    icon: Mail,
    problem: 'Hundreds apply. Nobody ever sees a human.',
    feature: '1-Click Apply to the Hiring Manager',
    body: `Reveal the verified hiring manager or recruiter — name, role and email — and send a pre-written application message that references your tailored proof-of-work. Skip the pile entirely.`,
  },
]

const steps = [
  {
    icon: Upload,
    title: 'Upload your CV once',
    body: 'Drop in a PDF or paste the text. Every score, plan and message is built from it.',
  },
  {
    icon: Search,
    title: 'Pick a role open to you',
    body: 'Entry- and mid-level roles open worldwide or across Africa, Asia and LATAM. Refreshed every 5 minutes; nothing older than 48 hours survives.',
  },
  {
    icon: Target,
    title: 'Check My Readiness — free forever',
    body: 'Get your score against the role and the exact gaps compared with the Winner Blueprint. Unlimited checks, no card.',
  },
  {
    icon: ClipboardList,
    title: 'Unlock the Step-by-Step Execution Plan',
    body: 'On Pro ($10/mo): the mini-project to build, the CV bullets to rewrite, and the fixes that close every gap.',
  },
  {
    icon: Send,
    title: '1-Click Apply to the hiring manager',
    body: 'Reveal the verified contact and send your pre-written application message. Track every stage in one board.',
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
    a: 'That is exactly who we built it for. Entry-level roles and gap checks are designed for CVs built from projects, coursework, volunteering and early work — we show you the gaps and exactly how to close them.',
  },
  {
    q: 'Are the Winner Blueprints and sources real?',
    a: 'Yes. Every blueprint is researched for the role and ends with a Verify Sources list of real, clickable public links returned by web search — we never invent URLs. Your readiness result is scored only against facts in your CV and this role’s blueprint.',
  },
  {
    q: 'What do I get with Pro?',
    a: '$10/month unlocks the Step-by-Step Execution Plan and the 1-Click Apply package (verified hiring-manager contact + pre-written outreach message). Readiness checks are free forever, and free accounts keep the Winner Blueprint, tracker and up to 20 saved jobs.',
  },
  {
    q: 'How fresh are the listings?',
    a: 'They come from We Work Remotely, Himalayas, Remote4Africa, Truly Remote Work, Remote OK, Jobicy, Working Nomads and Remotive. The scraper runs every 5 minutes and deletes any role older than 48 hours — expired jobs never show up.',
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
              Land your remote job today.
              <br />
              <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
                Apply only where you are a top applicant.
              </span>
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-lg font-medium text-foreground">
              Apply where you are a top applicant, save hundreds of hours.
            </p>
            <p className="mx-auto mt-3 max-w-2xl text-base text-muted-foreground">
              See the Winner Blueprint for each role, check your CV against it free forever, unlock
              a step-by-step plan to close every gap, then 1-click apply to the hiring manager.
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
                ? 'Free to start · Pro $10/month · No credit card for the free plan'
                : 'Preview mode: job browsing is enabled; add Supabase credentials to enable accounts.'}
            </p>

            <div className="mx-auto mt-10 grid max-w-2xl gap-3 text-left sm:grid-cols-3">
              {[
                ['8 live feeds', 'refreshed every 5 minutes'],
                ['48-hour freshness', 'expired roles auto-removed'],
                ['Free forever', 'unlimited CV readiness checks'],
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
            Free to start. $10 when you want the execution plan and the manager.
          </h2>
          <p className="mt-3 text-muted-foreground">
            Readiness checks, the Winner Blueprint and the tracker are free. Pro unlocks the
            Step-by-Step Execution Plan and the 1-Click Apply to the verified hiring manager.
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
              Upload your CV, pick a role open to you, and check your readiness — free forever — in
              under five minutes.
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
                See Pro — $10/month
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
