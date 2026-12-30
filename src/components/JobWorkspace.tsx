import * as React from 'react'
import { Link } from '@tanstack/react-router'
import {
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ExternalLink,
  FileText,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  Send,
  Sparkles,
  Target,
  XCircle,
} from 'lucide-react'
import type {
  ApplicationInfo,
  ApplicationStatus,
  ApplyKitResult,
  ExecutionPlan,
  Job,
  Plan,
  ReadinessResult,
  WinnerBlueprint,
} from '~/lib/types'
import { cn } from '~/lib/utils'
import { setApplicationStatusFn } from '~/server/applications'
import { runExecutionPlanFn, runOutreachFn, runReadinessFn } from '~/server/features'
import { toggleSavedFn } from '~/server/jobs'
import { CopyButton } from './CopyButton'
import { ScoreRing } from './ScoreRing'
import { Alert } from './ui/alert'
import { Badge } from './ui/badge'
import { Button, buttonVariants } from './ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card'

export type JobWorkspaceUsage = {
  readinessUsedThisMonth: number
  readinessLeftThisMonth: number | null
  applyKitsUsed: number
  applyKitsLeft: number | null
  savedCount: number
  savedLimit: number | null
}

export type JobWorkspaceData = {
  job: Job
  signedIn: boolean
  plan: Plan
  saved: boolean
  readiness: ReadinessResult | null
  applyKit?: ApplyKitResult | null
  blueprint: WinnerBlueprint | null
  executionPlan?: { plan: ExecutionPlan; source: string; createdAt: string } | null
  usage: JobWorkspaceUsage | null
  cvReady: boolean
  matchScore?: number | null
  application?: ApplicationInfo | null
}

type PanelError = { message: string; limit?: boolean } | null

const STAGE_LABELS: Record<ApplicationStatus, string> = {
  applied: 'Applied',
  interviewing: 'Interviewing',
  offer: 'Offer',
  rejected: 'Rejected',
}

function Spinner() {
  return <Loader2 className="h-4 w-4 animate-spin" />
}

export function JobWorkspace({ data }: { data: JobWorkspaceData }) {
  const { job, plan } = data
  const isPro = plan === 'pro'
  const [signedIn, setSignedIn] = React.useState(data.signedIn)
  const [saved, setSaved] = React.useState(data.saved)
  const [readiness, setReadiness] = React.useState(data.readiness)
  const [usage, setUsage] = React.useState(data.usage)
  const [cvReady, setCvReady] = React.useState(data.cvReady)
  const [application, setApplication] = React.useState<ApplicationInfo | null>(
    data.application ?? null,
  )
  const [execPlan, setExecPlan] = React.useState<ExecutionPlan | null>(
    data.executionPlan?.plan ?? null,
  )
  const [outreach, setOutreach] = React.useState<{
    email: string
    subject: string
    body: string
  } | null>(null)
  const [busy, setBusy] = React.useState<
    null | 'save' | 'application' | 'readiness' | 'execution' | 'outreach'
  >(null)
  const [outreachFor, setOutreachFor] = React.useState<string | null>(null)
  const [errors, setErrors] = React.useState<{
    save: PanelError
    application: PanelError
    readiness: PanelError
    execution: PanelError
    outreach: PanelError
  }>({
    save: null,
    application: null,
    readiness: null,
    execution: null,
    outreach: null,
  })
  const [doneTasks, setDoneTasks] = React.useState<Set<string>>(new Set())

  React.useEffect(() => {
    setSignedIn(data.signedIn)
    setSaved(data.saved)
    setReadiness(data.readiness)
    setUsage(data.usage)
    setCvReady(data.cvReady)
    setApplication(data.application ?? null)
    setExecPlan(data.executionPlan?.plan ?? null)
  }, [data])

  React.useEffect(() => {
    setDoneTasks(new Set())
  }, [readiness])

  function setError(key: keyof typeof errors, value: PanelError) {
    setErrors((prev) => ({ ...prev, [key]: value }))
  }

  const blueprint = data.blueprint

  async function handleSave() {
    if (!signedIn) {
      setError('save', { message: 'Sign in to save this job.' })
      return
    }
    setBusy('save')
    setError('save', null)
    const res = await toggleSavedFn({ data: { jobId: job.id } })
    if (res.ok) {
      setSaved(res.saved)
      setUsage((u) => (u ? { ...u, savedCount: res.savedCount } : u))
    } else {
      setError('save', { message: res.message, limit: res.code === 'LIMIT' })
    }
    setBusy(null)
  }

  async function handleApplication(status: string) {
    if (!signedIn) return
    setBusy('application')
    setError('application', null)
    const res = await setApplicationStatusFn({ data: { jobId: job.id, status: status || null } })
    if (res.ok) {
      setApplication(res.status ? { status: res.status as ApplicationStatus, note: null } : null)
    } else {
      setError('application', { message: res.message })
    }
    setBusy(null)
  }

  async function handleReadiness() {
    setBusy('readiness')
    setError('readiness', null)
    const res = await runReadinessFn({ data: { jobId: job.id } })
    if (res.ok) {
      setReadiness(res.result)
    } else {
      setError('readiness', { message: res.message, limit: res.code === 'LIMIT' })
    }
    setBusy(null)
  }

  async function handleExecutionPlan() {
    setBusy('execution')
    setError('execution', null)
    const res = await runExecutionPlanFn({ data: { jobId: job.id } })
    if (res.ok) {
      setExecPlan(res.plan)
    } else {
      setError('execution', { message: res.message, limit: res.code === 'LIMIT' })
    }
    setBusy(null)
  }

  async function handleOutreach(email: string) {
    setBusy('outreach')
    setOutreachFor(email)
    setError('outreach', null)
    const res = await runOutreachFn({ data: { jobId: job.id, email } })
    if (res.ok) {
      setOutreach({ email: res.contact.email, subject: res.email.subject, body: res.email.body })
    } else {
      setError('outreach', { message: res.message, limit: res.code === 'LIMIT' })
    }
    setBusy(null)
    setOutreachFor(null)
  }

  const projectedScore = readiness
    ? Math.min(
        100,
        readiness.score +
          readiness.tasks
            .filter((t) => doneTasks.has(t.title))
            .reduce((sum, t) => sum + t.boost, 0),
      )
    : null

  function signInPrompt(copy: string) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-border p-4">
        <p className="text-sm text-muted-foreground">{copy}</p>
        <Link
          to="/login"
          search={{ redirect: `/jobs/${job.id}` }}
          className={buttonVariants({ size: 'sm' })}
        >
          Log in
        </Link>
      </div>
    )
  }

  function addCvPrompt(copy: string) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-border p-4">
        <p className="max-w-md text-sm text-muted-foreground">{copy}</p>
        <Link to="/profile" className={buttonVariants({ size: 'sm' })}>
          <FileText className="h-3.5 w-3.5" />
          Add my CV
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* ------------------------------------------------ save + tracker */}
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant={saved ? 'secondary' : 'default'}
          onClick={handleSave}
          disabled={busy === 'save'}
        >
          {busy === 'save' ? (
            <Spinner />
          ) : saved ? (
            <BookmarkCheck className="h-4 w-4" />
          ) : (
            <Bookmark className="h-4 w-4" />
          )}
          {saved ? 'Saved' : 'Save to shortlist'}
        </Button>

        {signedIn ? (
          <label className="inline-flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">Application stage</span>
            <select
              value={application?.status ?? ''}
              onChange={(e) => handleApplication(e.target.value)}
              disabled={busy === 'application'}
              className="h-9 rounded-lg border border-input bg-background px-2.5 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">Not tracked</option>
              <option value="applied">Applied</option>
              <option value="interviewing">Interviewing</option>
              <option value="offer">Offer</option>
              <option value="rejected">Rejected</option>
            </select>
          </label>
        ) : (
          <span className="text-sm text-muted-foreground">
            <Link
              to="/login"
              search={{ redirect: `/jobs/${job.id}` }}
              className="text-primary hover:underline"
            >
              Log in
            </Link>{' '}
            to save this role and run the step-by-step flow.
          </span>
        )}

        {signedIn && usage ? (
          <span className="text-sm text-muted-foreground">
            {usage.savedCount} saved
            {usage.savedLimit !== null ? ` of ${usage.savedLimit} (free limit)` : ''}
          </span>
        ) : null}
        {errors.save ? (
          <span className="text-sm text-red-600">
            {errors.save.message}{' '}
            {errors.save.limit ? (
              <Link to="/upgrade" className="font-medium underline">
                Upgrade
              </Link>
            ) : null}
          </span>
        ) : null}
        {errors.application ? (
          <span className="text-sm text-red-600">{errors.application.message}</span>
        ) : null}
      </div>

      {/* ------------------------------------------------ winner blueprint */}
      <section id="blueprint" aria-labelledby="blueprint-heading" className="scroll-mt-24">
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                Researched for this role
              </p>
              <CardTitle id="blueprint-heading">Winner Blueprint</CardTitle>
              <CardDescription>
                The profile, proof-of-work and signals of candidates who actually got hired for
                this role or equivalent roles — plus why similar applications get rejected.
              </CardDescription>
            </div>
            <Badge variant="success">Free</Badge>
          </CardHeader>
          <CardContent className="space-y-6">
            {!blueprint ? (
              <Alert tone="info">
                We&apos;re researching this blueprint. Check back in a moment.
              </Alert>
            ) : (
              <>
                <div>
                  <h4 className="text-sm font-semibold">Typical winning profile</h4>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    {blueprint.typicalProfile}
                  </p>
                </div>

                <div>
                  <h4 className="text-sm font-semibold">Must-have keywords</h4>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {blueprint.mustHaveKeywords.map((kw) => (
                      <Badge key={kw} variant="secondary">
                        {kw}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="grid gap-6 md:grid-cols-2">
                  <div>
                    <h4 className="text-sm font-semibold">Standout signals</h4>
                    <ul className="mt-2 space-y-2">
                      {blueprint.standoutSignals.map((signal) => (
                        <li key={signal} className="flex gap-2 text-sm text-muted-foreground">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                          <span>{signal}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold">Why similar applications get rejected</h4>
                    <ul className="mt-2 space-y-2">
                      {blueprint.rejectionReasons.map((reason) => (
                        <li key={reason} className="flex gap-2 text-sm text-muted-foreground">
                          <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                          <span>{reason}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="border-t border-border pt-4">
                  <h4 className="flex items-center gap-2 text-sm font-semibold">
                    <ExternalLink className="h-4 w-4 text-indigo-600" />
                    Verify Sources
                  </h4>
                  {blueprint.sourceLinks.length > 0 ? (
                    <ul className="mt-2 space-y-1.5">
                      {blueprint.sourceLinks.map((src) => (
                        <li key={src.url} className="text-sm">
                          <a
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary hover:underline"
                          >
                            {src.title}
                          </a>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-sm text-muted-foreground">
                      No independent public sources were returned for this role yet.
                    </p>
                  )}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </section>

      {/* -------------------------------------- step 1: free readiness */}
      <section id="readiness" aria-labelledby="readiness-heading" className="scroll-mt-24">
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                Step 1 · Free forever
              </p>
              <CardTitle id="readiness-heading">Check My Readiness for This Role</CardTitle>
              <CardDescription>
                Score your CV against this exact role and list every gap compared with the Winner
                Blueprint. Unlimited checks, always free.
              </CardDescription>
            </div>
            <Badge variant="success">Free forever</Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            {!signedIn ? (
              signInPrompt('Sign in to check your CV against this role — it is 100% free.')
            ) : !cvReady ? (
              addCvPrompt(
                'Add your CV once to get an instant readiness score and the exact gaps to close.',
              )
            ) : readiness ? (
              <div className="grid gap-6 md:grid-cols-[auto_1fr]">
                <div className="flex flex-col items-center gap-3">
                  <ScoreRing score={readiness.score} />
                  {projectedScore !== null && projectedScore > readiness.score ? (
                    <p className="max-w-36 text-center text-xs text-muted-foreground">
                      With all gaps closed:{' '}
                      <span className="font-semibold text-emerald-700">{projectedScore}/100</span>
                    </p>
                  ) : null}
                </div>

                <div className="space-y-4">
                  <p className="text-sm text-muted-foreground">{readiness.summary}</p>

                  {readiness.missingKeywords.length > 0 ? (
                    <div>
                      <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Missing gaps vs the Winner Blueprint
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {readiness.missingKeywords.map((kw) => (
                          <Badge key={kw} variant="warning">
                            {kw}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  <div>
                    <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Gap-closing checklist
                    </p>
                    <div className="space-y-2">
                      {readiness.tasks.map((task) => {
                        const checked = doneTasks.has(task.title)
                        return (
                          <label
                            key={task.title}
                            className={cn(
                              'flex cursor-pointer gap-3 rounded-xl border p-3 transition-colors',
                              checked
                                ? 'border-emerald-200 bg-emerald-50/60'
                                : 'border-border hover:bg-muted/60',
                            )}
                          >
                            <input
                              type="checkbox"
                              className="mt-0.5 h-4 w-4 shrink-0 accent-indigo-600"
                              checked={checked}
                              onChange={(e) => {
                                setDoneTasks((prev) => {
                                  const next = new Set(prev)
                                  if (e.target.checked) next.add(task.title)
                                  else next.delete(task.title)
                                  return next
                                })
                              }}
                            />
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={cn(
                                    'text-sm font-medium',
                                    checked &&
                                      'text-emerald-800 line-through decoration-emerald-500/60',
                                  )}
                                >
                                  {task.title}
                                </span>
                                <Badge variant="success">+{task.boost} pts</Badge>
                              </div>
                              <p className="text-sm text-muted-foreground">{task.detail}</p>
                            </div>
                          </label>
                        )
                      })}
                    </div>
                  </div>

                  <div>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleReadiness}
                      disabled={busy === 'readiness'}
                    >
                      {busy === 'readiness' ? <Spinner /> : <RefreshCw className="h-4 w-4" />}
                      Check my readiness again
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Most rejections start before a human sees your CV. Get a 0–100 readiness score
                  for this role and the exact gaps compared with the Winner Blueprint.
                </p>
                <Button type="button" onClick={handleReadiness} disabled={busy === 'readiness'}>
                  {busy === 'readiness' ? <Spinner /> : <Target className="h-4 w-4" />}
                  Check My Readiness for This Role
                </Button>
              </div>
            )}

            {errors.readiness ? <Alert tone="error">{errors.readiness.message}</Alert> : null}
          </CardContent>
        </Card>
      </section>

      {/* ------------------------------ step 2: execution plan (Pro) */}
      <section id="execution" aria-labelledby="execution-heading" className="scroll-mt-24">
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                Step 2 · Pro
              </p>
              <CardTitle id="execution-heading">Step-by-Step Execution Plan</CardTitle>
              <CardDescription>
                A deep-dive plan tailored to your CV and this role&apos;s Winner Blueprint — the
                mini-project to build, the exact CV bullets to rewrite, and how to close every gap
                before applying.
              </CardDescription>
            </div>
            <Badge variant="pro">Pro · $10/month</Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            {!signedIn ? (
              signInPrompt('Sign in to unlock your step-by-step execution plan.')
            ) : !cvReady ? (
              addCvPrompt(
                'Add your CV first — the plan rewrites your actual bullets and closes your actual gaps.',
              )
            ) : !isPro ? (
              <div className="relative overflow-hidden rounded-xl border border-indigo-200 bg-indigo-50/40 p-5">
                <p className="text-sm text-muted-foreground">
                  Get a precise, ordered plan for this role: the small proof-of-work project to
                  ship, before/after rewrites for your CV bullets, and a fix for every missing gap.
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <Link to="/upgrade" className={buttonVariants()}>
                    <Lock className="h-4 w-4" />
                    Unlock Step-by-Step Execution Plan to Become a Top Applicant
                  </Link>
                  <span className="text-xs text-muted-foreground">$10/month · cancel anytime</span>
                </div>
              </div>
            ) : execPlan ? (
              <div className="space-y-5">
                <p className="text-sm text-muted-foreground">{execPlan.summary}</p>

                <ol className="space-y-2">
                  {execPlan.steps.map((step, i) => (
                    <li key={step.title} className="rounded-xl border border-border p-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="grid h-6 w-6 place-items-center rounded-full bg-indigo-600 text-xs font-semibold text-white">
                          {i + 1}
                        </span>
                        <span className="text-sm font-semibold">{step.title}</span>
                        <Badge variant="secondary">{step.effort}</Badge>
                      </div>
                      <p className="mt-2 text-sm text-muted-foreground">{step.detail}</p>
                    </li>
                  ))}
                </ol>

                <div className="rounded-xl border border-border bg-muted/40 p-4">
                  <p className="flex items-center gap-2 text-sm font-semibold">
                    <Sparkles className="h-4 w-4 text-indigo-600" />
                    Mini-project: {execPlan.miniProject.title}
                  </p>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {execPlan.miniProject.description}
                  </p>
                  <ul className="mt-2 space-y-1">
                    {execPlan.miniProject.deliverables.map((d) => (
                      <li key={d} className="flex gap-2 text-sm text-muted-foreground">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                        <span>{d}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {execPlan.bulletRewrites.length > 0 ? (
                  <div>
                    <h4 className="text-sm font-semibold">CV bullet rewrites</h4>
                    <div className="mt-2 space-y-2">
                      {execPlan.bulletRewrites.map((b, i) => (
                        <div key={i} className="rounded-xl border border-border p-3 text-sm">
                          <p className="text-muted-foreground line-through decoration-red-400/60">
                            {b.before}
                          </p>
                          <p className="mt-1 font-medium text-emerald-800">{b.after}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {execPlan.gapFixes.length > 0 ? (
                  <div>
                    <h4 className="text-sm font-semibold">Gap fixes</h4>
                    <ul className="mt-2 space-y-1.5">
                      {execPlan.gapFixes.map((g) => (
                        <li key={g.gap} className="text-sm">
                          <span className="font-medium">{g.gap}:</span>{' '}
                          <span className="text-muted-foreground">{g.fix}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                <Button
                  type="button"
                  variant="outline"
                  onClick={handleExecutionPlan}
                  disabled={busy === 'execution'}
                >
                  {busy === 'execution' ? <Spinner /> : <RefreshCw className="h-4 w-4" />}
                  Refresh plan
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  You have Pro. Generate your tailored execution plan for this role.
                </p>
                <Button type="button" onClick={handleExecutionPlan} disabled={busy === 'execution'}>
                  {busy === 'execution' ? <Spinner /> : <Sparkles className="h-4 w-4" />}
                  Build my Step-by-Step Execution Plan
                </Button>
              </div>
            )}

            {errors.execution ? (
              <Alert tone="error">
                {errors.execution.message}{' '}
                {errors.execution.limit ? (
                  <Link to="/upgrade" className="font-medium underline">
                    Upgrade to Pro
                  </Link>
                ) : null}
              </Alert>
            ) : null}
          </CardContent>
        </Card>
      </section>

      {/* ---------------------------- step 3: 1-click apply (Pro) */}
      <section id="apply" aria-labelledby="apply-heading" className="scroll-mt-24">
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                Step 3 · Pro
              </p>
              <CardTitle id="apply-heading">1-Click Apply to Direct Hiring Manager</CardTitle>
              <CardDescription>
                Reveal the verified hiring manager or recruiter contact — name, role, email and
                outreach channel — alongside a pre-written application message that references your
                tailored proof-of-work.
              </CardDescription>
            </div>
            {isPro ? <Badge variant="pro">Pro unlocked</Badge> : <Badge variant="warning">Pro only</Badge>}
          </CardHeader>
          <CardContent className="space-y-4">
            {!signedIn ? (
              signInPrompt('Sign in to access the verified hiring manager contact.')
            ) : !isPro ? (
              <div className="relative overflow-hidden rounded-xl border border-border">
                <div aria-hidden="true" className="pointer-events-none grid select-none gap-3 p-4 blur-[5px]">
                  {[0, 1].map((i) => (
                    <div key={i} className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-full bg-secondary" />
                      <div className="space-y-1.5">
                        <div className="h-3 w-32 rounded bg-secondary" />
                        <div className="h-3 w-52 rounded bg-secondary" />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-white/70 p-4 text-center backdrop-blur-[1px]">
                  <Lock className="h-5 w-5 text-slate-500" />
                  <p className="text-sm font-medium">
                    Direct hiring-manager contact is part of Pro
                  </p>
                  <Link to="/upgrade" className={buttonVariants({ size: 'sm' })}>
                    <Sparkles className="h-3.5 w-3.5" />
                    1-Click Apply to Direct Hiring Manager — $10/month
                  </Link>
                </div>
              </div>
            ) : !blueprint || blueprint.contacts.length === 0 ? (
              (() => {
                const site = blueprint?.website || job.companyUrl || null
                const link =
                  site ||
                  job.applyUrl ||
                  `https://www.bing.com/search?q=${encodeURIComponent(`${job.company} official website`)}`
                return (
                  <div className="space-y-3 rounded-xl border border-border p-4">
                    <p className="text-sm text-muted-foreground">
                      No recruiter email is on file for this role yet — go straight to the official
                      company website to reach the hiring team.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <a
                        href={link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={buttonVariants()}
                      >
                        <ExternalLink className="h-4 w-4" />
                        {site ? 'Open official company website' : 'Find the official company website'}
                      </a>
                      {job.applyUrl ? (
                        <a
                          href={job.applyUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={buttonVariants({ variant: 'outline' })}
                        >
                          <ExternalLink className="h-4 w-4" />
                          Open original posting
                        </a>
                      ) : null}
                    </div>
                  </div>
                )
              })()
            ) : (
              <div className="space-y-3">
                {blueprint.contacts.map((contact) => (
                  <div
                    key={contact.email}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4"
                  >
                    <div>
                      <p className="text-sm font-medium">{contact.name}</p>
                      <p className="text-xs text-muted-foreground">{contact.title}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={`mailto:${contact.email}`}
                        className="text-sm font-medium text-primary hover:underline"
                      >
                        {contact.email}
                      </a>
                      <CopyButton value={contact.email} label="Copy" />
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => handleOutreach(contact.email)}
                        disabled={busy === 'outreach'}
                      >
                        {busy === 'outreach' && outreachFor === contact.email ? (
                          <Spinner />
                        ) : (
                          <Send className="h-3.5 w-3.5" />
                        )}
                        1-Click Apply
                      </Button>
                    </div>
                  </div>
                ))}

                {outreach ? (
                  <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="flex items-center gap-2 text-sm font-semibold">
                        <Mail className="h-4 w-4 text-indigo-600" />
                        Application message to {outreach.email}
                      </p>
                      <CopyButton
                        value={`Subject: ${outreach.subject}\n\n${outreach.body}`}
                        label="Copy email"
                      />
                    </div>
                    <p className="mt-3 text-sm font-medium">Subject: {outreach.subject}</p>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-foreground/85">
                      {outreach.body}
                    </p>
                    <a
                      href={`mailto:${outreach.email}?subject=${encodeURIComponent(outreach.subject)}&body=${encodeURIComponent(outreach.body)}`}
                      className={buttonVariants({ size: 'sm', className: 'mt-3' })}
                    >
                      <Mail className="h-3.5 w-3.5" />
                      Open in mail app
                    </a>
                  </div>
                ) : null}

                {errors.outreach ? (
                  <Alert tone="error">
                    {errors.outreach.message}{' '}
                    {errors.outreach.limit ? (
                      <Link to="/upgrade" className="font-medium underline">
                        Upgrade to Pro
                      </Link>
                    ) : null}
                  </Alert>
                ) : null}
              </div>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  )
}
