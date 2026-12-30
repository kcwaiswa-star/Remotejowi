import * as React from 'react'
import { Link } from '@tanstack/react-router'
import {
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ClipboardList,
  FileText,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  Sparkles,
  Target,
  XCircle,
} from 'lucide-react'
import type {
  ApplyKitResult,
  Job,
  Plan,
  ReadinessResult,
  WinnerBlueprint,
} from '~/lib/types'
import { cn } from '~/lib/utils'
import { runApplyKitFn, runBlueprintFn, runReadinessFn } from '~/server/features'
import { toggleSavedFn } from '~/server/jobs'
import { CopyButton } from './CopyButton'
import { ScoreRing } from './ScoreRing'
import { SourceBadge } from './SourceBadge'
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
  applyKit: ApplyKitResult | null
  blueprint: WinnerBlueprint | null
  usage: JobWorkspaceUsage | null
  cvReady: boolean
}

type PanelError = { message: string; limit?: boolean } | null

function Spinner() {
  return <Loader2 className="h-4 w-4 animate-spin" />
}

export function JobWorkspace({ data }: { data: JobWorkspaceData }) {
  const { job } = data
  const [signedIn, setSignedIn] = React.useState(data.signedIn)
  const [plan, setPlan] = React.useState(data.plan)
  const [saved, setSaved] = React.useState(data.saved)
  const [readiness, setReadiness] = React.useState(data.readiness)
  const [applyKit, setApplyKit] = React.useState(data.applyKit)
  const [blueprint, setBlueprint] = React.useState(data.blueprint)
  const [usage, setUsage] = React.useState(data.usage)
  const [cvReady, setCvReady] = React.useState(data.cvReady)
  const [busy, setBusy] = React.useState<null | 'save' | 'readiness' | 'applyKit' | 'blueprint'>(null)
  const [sources, setSources] = React.useState<{
    readiness?: 'openai' | 'fallback'
    applyKit?: 'openai' | 'fallback'
    blueprint?: 'openai' | 'fallback'
  }>({})
  const [errors, setErrors] = React.useState<{
    save: PanelError
    readiness: PanelError
    applyKit: PanelError
    blueprint: PanelError
  }>({ save: null, readiness: null, applyKit: null, blueprint: null })
  const [doneTasks, setDoneTasks] = React.useState<Set<string>>(new Set())

  React.useEffect(() => {
    setSignedIn(data.signedIn)
    setPlan(data.plan)
    setSaved(data.saved)
    setReadiness(data.readiness)
    setApplyKit(data.applyKit)
    setBlueprint(data.blueprint)
    setUsage(data.usage)
    setCvReady(data.cvReady)
  }, [data])

  React.useEffect(() => {
    setDoneTasks(new Set())
  }, [readiness])

  function setError(key: keyof typeof errors, value: PanelError) {
    setErrors((prev) => ({ ...prev, [key]: value }))
  }

  function requireSignIn() {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-border p-4">
        <p className="text-sm text-muted-foreground">Sign in to use this panel on {job.title}.</p>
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

  function requireCv(action: string) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-border p-4">
        <p className="max-w-md text-sm text-muted-foreground">
          {action} reads your CV and only uses facts from it. Add your CV once and every job uses it.
        </p>
        <Link to="/profile" className={buttonVariants({ size: 'sm' })}>
          <FileText className="h-3.5 w-3.5" />
          Add my CV
        </Link>
      </div>
    )
  }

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

  async function handleReadiness() {
    setBusy('readiness')
    setError('readiness', null)
    const res = await runReadinessFn({ data: { jobId: job.id } })
    if (res.ok) {
      setReadiness(res.result)
      setSources((s) => ({ ...s, readiness: res.source }))
      setUsage((u) =>
        u
          ? {
              ...u,
              readinessUsedThisMonth: u.readinessUsedThisMonth + 1,
              readinessLeftThisMonth:
                u.readinessLeftThisMonth === null
                  ? null
                  : Math.max(0, u.readinessLeftThisMonth - 1),
            }
          : u,
      )
    } else {
      setError('readiness', { message: res.message, limit: res.code === 'LIMIT' })
    }
    setBusy(null)
  }

  async function handleApplyKit() {
    setBusy('applyKit')
    setError('applyKit', null)
    const res = await runApplyKitFn({ data: { jobId: job.id } })
    if (res.ok) {
      setApplyKit(res.result)
      setSources((s) => ({ ...s, applyKit: res.source }))
      setUsage((u) =>
        u
          ? {
              ...u,
              applyKitsUsed: u.applyKitsUsed + 1,
              applyKitsLeft:
                u.applyKitsLeft === null ? null : Math.max(0, u.applyKitsLeft - 1),
            }
          : u,
      )
    } else {
      setError('applyKit', { message: res.message, limit: res.code === 'LIMIT' })
    }
    setBusy(null)
  }

  async function handleBlueprint() {
    setBusy('blueprint')
    setError('blueprint', null)
    const res = await runBlueprintFn({ data: { jobId: job.id } })
    if (res.ok) {
      setBlueprint(res.blueprint)
      setSources((s) => ({ ...s, blueprint: res.source }))
    } else {
      setError('blueprint', { message: res.message, limit: res.code === 'LIMIT' })
    }
    setBusy(null)
  }

  const readinessLeft = usage?.readinessLeftThisMonth ?? null
  const applyKitsLeft = usage?.applyKitsLeft ?? null
  const readinessLimitReached = plan === 'free' && readinessLeft !== null && readinessLeft <= 0
  const applyKitLimitReached = plan === 'free' && applyKitsLeft !== null && applyKitsLeft <= 0

  const projectedScore = readiness
    ? Math.min(
        100,
        readiness.score +
          readiness.tasks
            .filter((t) => doneTasks.has(t.title))
            .reduce((sum, t) => sum + t.boost, 0),
      )
    : null

  return (
    <div className="space-y-6">
      {/* ------------------------------------------------ save / shortlist */}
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
          {saved ? 'Saved to shortlist' : 'Save to shortlist'}
        </Button>
        {!signedIn ? (
          <span className="text-sm text-muted-foreground">
            <Link to="/login" search={{ redirect: `/jobs/${job.id}` }} className="text-primary hover:underline">
              Log in
            </Link>{' '}
            to save jobs and run the panels.
          </span>
        ) : usage ? (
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
      </div>

      {/* ------------------------------------------------------ readiness */}
      <section aria-labelledby="readiness-heading">
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                Panel 1
              </p>
              <CardTitle id="readiness-heading">CV Readiness Check</CardTitle>
              <CardDescription>
                An honest 0–100 score for this exact job, plus booster tasks that close the gap.
              </CardDescription>
            </div>
            {signedIn && plan === 'free' && usage ? (
              <Badge variant="secondary">
                {usage.readinessLeftThisMonth ?? 0} of 3 checks left this month
              </Badge>
            ) : signedIn && plan === 'pro' ? (
              <Badge variant="pro">Unlimited</Badge>
            ) : null}
          </CardHeader>
          <CardContent className="space-y-4">
            {!signedIn ? (
              requireSignIn()
            ) : !cvReady ? (
              requireCv('The readiness check')
            ) : readiness ? (
              <div className="grid gap-6 md:grid-cols-[auto_1fr]">
                <div className="flex flex-col items-center gap-3">
                  <ScoreRing score={readiness.score} />
                  <SourceBadge source={sources.readiness} />
                  {projectedScore !== null && projectedScore > readiness.score ? (
                    <p className="max-w-36 text-center text-xs text-muted-foreground">
                      Projected with finished tasks:{' '}
                      <span className="font-semibold text-emerald-700">{projectedScore}/100</span>
                    </p>
                  ) : null}
                </div>

                <div className="space-y-4">
                  <p className="text-sm text-muted-foreground">{readiness.summary}</p>

                  {readiness.missingKeywords.length > 0 ? (
                    <div>
                      <p className="mb-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        Missing keywords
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

                  <div className="space-y-2">
                    {readiness.tasks.map((task) => {
                      const checked = doneTasks.has(task.title)
                      return (
                        <label
                          key={task.title}
                          className={cn(
                            'flex cursor-pointer gap-3 rounded-xl border p-3 transition-colors',
                            checked ? 'border-emerald-200 bg-emerald-50/60' : 'border-border hover:bg-muted/60',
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
                                  checked && 'text-emerald-800 line-through decoration-emerald-500/60',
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

                  <div className="flex flex-wrap items-center gap-3">
                    {readinessLimitReached ? (
                      <>
                        <p className="text-sm text-muted-foreground">
                          That was your last free check this month.
                        </p>
                        <Link to="/upgrade" className={buttonVariants({ size: 'sm' })}>
                          <Sparkles className="h-3.5 w-3.5" />
                          Upgrade to Pro
                        </Link>
                      </>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={handleReadiness}
                        disabled={busy === 'readiness'}
                      >
                        {busy === 'readiness' ? <Spinner /> : <RefreshCw className="h-4 w-4" />}
                        Re-run check
                      </Button>
                    )}
                    {plan === 'free' && readinessLimitReached ? (
                      <span className="text-xs text-muted-foreground">
                        Free plan: 3 checks per month. Pro is $9/month, unlimited.
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  See exactly how well your CV matches this job before you hit apply — and get a
                  shortlist of tasks that each raise your score.
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  {readinessLimitReached ? (
                    <>
                      <Button disabled={true}>
                        <Target className="h-4 w-4" />
                        Run readiness check
                      </Button>
                      <span className="text-sm text-muted-foreground">
                        Free checks used this month.{' '}
                        <Link to="/upgrade" className="font-medium text-primary hover:underline">
                          Upgrade for unlimited →
                        </Link>
                      </span>
                    </>
                  ) : (
                    <Button type="button" onClick={handleReadiness} disabled={busy === 'readiness'}>
                      {busy === 'readiness' ? <Spinner /> : <Target className="h-4 w-4" />}
                      Run readiness check
                    </Button>
                  )}
                </div>
              </div>
            )}

            {errors.readiness ? (
              <Alert tone="error">
                {errors.readiness.message}{' '}
                {errors.readiness.limit ? (
                  <Link to="/upgrade" className="font-medium underline">
                    Upgrade to Pro
                  </Link>
                ) : null}
              </Alert>
            ) : null}
          </CardContent>
        </Card>
      </section>

      {/* ------------------------------------------------------ apply kit */}
      <section aria-labelledby="apply-kit-heading">
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                Panel 2
              </p>
              <CardTitle id="apply-kit-heading">1-Click Apply Kit</CardTitle>
              <CardDescription>
                Tailored answers to the usual ATS questions, grounded in your CV — plus a matching
                cover letter. Copy and paste straight into the form.
              </CardDescription>
            </div>
            {signedIn && plan === 'free' && usage ? (
              <Badge variant="secondary">
                {usage.applyKitsLeft ?? 0} of 1 free Apply Kit left
              </Badge>
            ) : signedIn && plan === 'pro' ? (
              <Badge variant="pro">Unlimited</Badge>
            ) : null}
          </CardHeader>
          <CardContent className="space-y-4">
            {!signedIn ? (
              requireSignIn()
            ) : !cvReady ? (
              requireCv('The Apply Kit')
            ) : applyKit ? (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center gap-2">
                  <SourceBadge source={sources.applyKit} />
                  <span className="text-xs text-muted-foreground">
                    Every answer is built from your CV — nothing invented.
                  </span>
                </div>

                <div className="space-y-3">
                  {applyKit.answers.map((item) => (
                    <div key={item.question} className="rounded-xl border border-border p-4">
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-sm font-semibold">{item.question}</p>
                        <CopyButton value={item.answer} />
                      </div>
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                        {item.answer}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl border border-border bg-muted/40 p-4">
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <p className="flex items-center gap-2 text-sm font-semibold">
                      <ClipboardList className="h-4 w-4 text-indigo-600" />
                      Cover letter — {job.title} at {job.company}
                    </p>
                    <CopyButton value={applyKit.coverLetter} />
                  </div>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/85">
                    {applyKit.coverLetter}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {applyKitLimitReached ? (
                    <span className="text-sm text-muted-foreground">
                      Free plan includes 1 Apply Kit total.{' '}
                      <Link to="/upgrade" className="font-medium text-primary hover:underline">
                        Go Pro for unlimited →
                      </Link>
                    </span>
                  ) : null}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Stop retyping the same questions. Generate a tailored set of answers and a cover
                  letter for this posting in one click.
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  {applyKitLimitReached ? (
                    <>
                      <Button disabled={true}>
                        <ClipboardList className="h-4 w-4" />
                        Generate Apply Kit
                      </Button>
                      <span className="text-sm text-muted-foreground">
                        Your free Apply Kit has been used.{' '}
                        <Link to="/upgrade" className="font-medium text-primary hover:underline">
                          Upgrade for unlimited →
                        </Link>
                      </span>
                    </>
                  ) : (
                    <Button type="button" onClick={handleApplyKit} disabled={busy === 'applyKit'}>
                      {busy === 'applyKit' ? <Spinner /> : <ClipboardList className="h-4 w-4" />}
                      Generate Apply Kit
                    </Button>
                  )}
                </div>
              </div>
            )}

            {errors.applyKit ? (
              <Alert tone="error">
                {errors.applyKit.message}{' '}
                {errors.applyKit.limit ? (
                  <Link to="/upgrade" className="font-medium underline">
                    Upgrade to Pro
                  </Link>
                ) : null}
              </Alert>
            ) : null}
          </CardContent>
        </Card>
      </section>

      {/* ----------------------------------------- blueprint + contacts */}
      <section aria-labelledby="blueprint-heading">
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                Panel 3
              </p>
              <CardTitle id="blueprint-heading">Winner Blueprint &amp; Recruiter Contacts</CardTitle>
              <CardDescription>
                See what the applicants who win this role look like — and, on Pro, the hiring
                manager and recruiter emails so you can skip the ATS queue.
              </CardDescription>
            </div>
            {plan === 'pro' ? <Badge variant="pro">Pro unlocked</Badge> : null}
          </CardHeader>
          <CardContent className="space-y-5">
            {!signedIn ? (
              requireSignIn()
            ) : blueprint ? (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center gap-2">
                  <SourceBadge source={sources.blueprint} />
                </div>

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

                <div className="border-t border-border pt-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="flex items-center gap-2 text-sm font-semibold">
                      <Mail className="h-4 w-4 text-indigo-600" />
                      Recruiter contacts
                    </h4>
                    {plan === 'pro' ? (
                      <Badge variant="pro">Unlocked</Badge>
                    ) : (
                      <Badge variant="warning">Pro only</Badge>
                    )}
                  </div>

                  {blueprint.contactsLocked ? (
                    <div className="relative mt-3 overflow-hidden rounded-xl border border-border">
                      <div
                        aria-hidden="true"
                        className="pointer-events-none grid select-none gap-3 p-4 blur-[5px]"
                      >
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
                          Recruiter emails are locked on the Free plan
                        </p>
                        <p className="max-w-sm text-xs text-muted-foreground">
                          Pro reveals the hiring manager and talent acquisition emails for every
                          job — clickable mailto links you can copy in one tap.
                        </p>
                        <Link to="/upgrade" className={buttonVariants({ size: 'sm' })}>
                          <Sparkles className="h-3.5 w-3.5" />
                          Unlock with Pro — $9/month
                        </Link>
                      </div>
                    </div>
                  ) : blueprint.contacts.length > 0 ? (
                    <div className="mt-3 space-y-2">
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
                            <CopyButton value={contact.email} label="Copy email" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-2 text-sm text-muted-foreground">
                      No contacts are listed for this job yet.
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  Competing blindly is hopeless. See the profile that wins this role, the signals
                  that stand out, the reasons similar applications get rejected — and who to email.
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <Button type="button" onClick={handleBlueprint} disabled={busy === 'blueprint'}>
                    {busy === 'blueprint' ? <Spinner /> : <Sparkles className="h-4 w-4" />}
                    Show Winner Blueprint
                  </Button>
                  {plan === 'free' ? (
                    <span className="text-xs text-muted-foreground">
                      Blueprint is free to view — recruiter emails are Pro-only.
                    </span>
                  ) : null}
                </div>
              </div>
            )}

            {errors.blueprint ? (
              <Alert tone="error">
                {errors.blueprint.message}{' '}
                {errors.blueprint.limit ? (
                  <Link to="/upgrade" className="font-medium underline">
                    Upgrade to Pro
                  </Link>
                ) : null}
              </Alert>
            ) : null}
          </CardContent>
        </Card>
      </section>
    </div>
  )
}
