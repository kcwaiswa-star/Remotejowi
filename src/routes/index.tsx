import { Link, createFileRoute } from '@tanstack/react-router'
import {
  ArrowRight,
  BarChart3,
  Check,
  ClipboardList,
  Mail,
  Search,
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
    icon: ClipboardList,
    problem: 'Applications eat your week.',
    feature: '1-Click Apply Kit',
    body: `Stop retyping the same ATS questions for every job. Get tailored answers — "Why us?", "Describe a challenging project", "Tell us about yourself" — grounded strictly in your own CV facts, plus a matching cover letter. Copy each answer straight into the form.`,
  },
  {
    icon: Target,
    problem: 'Rejections with no explanation.',
    feature: 'CV Readiness Score & Booster Tasks',
    body: `A 0–100 score for your CV against the exact job, then concrete tasks with point boosts: the keywords you're missing, the impact you forgot to quantify, the Projects section you never added. Fix a task, raise your score, feel ready before you hit apply.`,
  },
  {
    icon: Mail,
    problem: 'Hundreds of applicants. Zero humans.',
    feature: 'Winner Blueprint & Recruiter Contacts',
    body: `See what winning applicants for this role actually look like: typical profile, must-have keywords, standout signals, and why similar applications get rejected. Then email the hiring manager and talent acquisition directly — Pro unlocks the real addresses.`,
  },
]

const steps = [
  {
    icon: Upload,
    title: 'Upload your CV',
    body: 'Drop in a PDF or paste the text. Set your target role and experience level — saved once, reused on every job.',
  },
  {
    icon: Search,
    title: 'Browse curated remote jobs',
    body: 'Entry- and mid-level roles only. Filter by keyword or level. Save the good ones to your shortlist.',
  },
  {
    icon: BarChart3,
    title: 'Check your readiness',
    body: 'Open a job and run the Readiness Check. Get a score, missing keywords, and booster tasks you can finish today.',
  },
  {
    icon: ClipboardList,
    title: 'Generate the Apply Kit',
    body: 'One click gives you answers to the standard ATS questions and a cover letter, all grounded in your CV.',
  },
  {
    icon: Sparkles,
    title: 'Skip the queue',
    body: 'Read the Winner Blueprint, then reach the recruiter directly with a Pro account and stand out from the pile.',
  },
]

const faqs = [
  {
    q: 'Do I need to pay to start?',
    a: 'No. The Free plan includes 3 CV Readiness Checks per month, 1 Apply Kit, up to 20 saved jobs, and the Winner Blueprint preview. Pro is $9/month and unlocks unlimited checks and Apply Kits plus the recruiter emails.',
  },
  {
    q: 'Will the Apply Kit answers sound like me?',
    a: 'Yes. Every answer is generated only from facts in your CV — your projects, skills, and results. Nothing is invented, and you can edit anything before you paste it.',
  },
  {
    q: 'I have almost no experience yet. Is this for me?',
    a: 'That is exactly who we built it for. Readiness tasks are made for entry-level CVs, where projects, coursework, and volunteering count. We show you the gaps and exactly how to close them.',
  },
  {
    q: 'Who can see my CV?',
    a: 'Only you. Your CV lives in your account and is used to generate your own readiness checks, Apply Kits, and cover letters.',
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
              For entry &amp; mid-level remote job seekers
            </Badge>
            <h1 className="mt-5 text-4xl font-bold tracking-tight sm:text-6xl">
              Stop getting filtered out.
              <br />
              <span className="bg-gradient-to-r from-indigo-600 to-violet-600 bg-clip-text text-transparent">
                Start getting interviews.
              </span>
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-lg text-muted-foreground">
              Remotejowi turns every job posting into a short list of fixes for your CV, a tailored
              set of ATS answers, and the recruiter you should email — so you stop burning hours on
              applications that go nowhere.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              {session.user || !session.configured ? (
                <Link to="/jobs" className={buttonVariants({ size: 'lg' })} search={{}}>
                  Browse remote jobs
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <>
                  <Link to="/signup" className={buttonVariants({ size: 'lg' })} search={{}}>
                    Get started free
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to="/jobs"
                    className={buttonVariants({ size: 'lg', variant: 'outline' })}
                    search={{}}
                  >
                    Browse remote jobs
                  </Link>
                </>
              )}
            </div>
            <p className="mt-4 text-sm text-muted-foreground">
              {session.configured
                ? 'Free to start · Pro $9/month · No credit card for the free plan'
                : 'Preview mode: job browsing is enabled; add Supabase credentials to enable accounts.'}
            </p>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------- problems */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Three problems, three fixes
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
            Everything between applying and hearing back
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

      {/* ----------------------------------------------------- how it works */}
      <section className="border-y border-border bg-muted/40">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
              How it works
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
              From CV upload to recruiter email in one flow
            </h2>
          </div>

          <ol className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-5">
            {steps.map(({ icon: Icon, title, body }, index) => (
              <li key={title} className="rounded-2xl border border-border bg-background p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="grid h-9 w-9 place-items-center rounded-lg bg-indigo-50 text-indigo-600">
                    <Icon className="h-4.5 w-4.5" />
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
        </div>
      </section>

      {/* --------------------------------------------------------- pricing */}
      <section id="pricing" className="mx-auto max-w-5xl px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">Pricing</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
            Free to start. $9 when you want the unfair advantage.
          </h2>
          <p className="mt-3 text-muted-foreground">
            The recruiter contacts are the paywall — everything else is yours to try for free.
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
              Upload your CV, pick a job, and run all three panels in under ten minutes.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link
                to={session.user || !session.configured ? '/jobs' : '/signup'}
                className={buttonVariants({ size: 'lg', variant: 'secondary' })}
              >
                {session.user || !session.configured ? 'Browse jobs' : 'Start free'}
                <ArrowRight className="h-4 w-4" />
              </Link>
              {session.configured ? (
                <span className="inline-flex items-center gap-1.5 text-sm text-indigo-100">
                  <Check className="h-4 w-4" />
                  No credit card needed
                </span>
              ) : null}
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
