import { Link, createFileRoute, useRouter } from '@tanstack/react-router'
import * as React from 'react'
import { ArrowRight, Briefcase, PhoneCall, Trophy, XCircle } from 'lucide-react'
import { Alert } from '../../components/ui/alert'
import { buttonVariants } from '../../components/ui/button'
import { Card } from '../../components/ui/card'
import type { ApplicationStatus } from '../../lib/types'
import { formatDate } from '../../lib/utils'
import { listApplicationsFn, setApplicationStatusFn } from '../../server/applications'

export const Route = createFileRoute('/_authed/tracker')({
  loader: () => listApplicationsFn(),
  component: TrackerPage,
})

type TrackerItem = {
  job: {
    id: string
    title: string
    company: string
    location: string
    locationScope: string | null
    applyUrl: string | null
    matchScore: number | null
  }
  status: ApplicationStatus
  note: string | null
  updatedAt: string
}

const COLUMNS: Array<{
  key: ApplicationStatus
  label: string
  icon: typeof Briefcase
  hint: string
}> = [
  { key: 'applied', label: 'Applied', icon: Briefcase, hint: 'Waiting to hear back' },
  { key: 'interviewing', label: 'Interviewing', icon: PhoneCall, hint: 'Calls and tasks booked' },
  { key: 'offer', label: 'Offer', icon: Trophy, hint: 'Decide and negotiate' },
  { key: 'rejected', label: 'Rejected', icon: XCircle, hint: 'Learn and move on' },
]

function TrackerPage() {
  const data = Route.useLoaderData()
  const router = useRouter()
  const [items, setItems] = React.useState<TrackerItem[]>(data.ok ? data.items : [])
  const [busy, setBusy] = React.useState<string | null>(null)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (data.ok) setItems(data.items)
  }, [data])

  async function move(jobId: string, status: string) {
    setBusy(`${jobId}:${status}`)
    setError(null)
    const res = await setApplicationStatusFn({
      data: { jobId, status: status || null },
    })
    if (res.ok) {
      if (!res.status) {
        setItems((prev) => prev.filter((item) => item.job.id !== jobId))
      } else {
        setItems((prev) =>
          prev.map((item) =>
            item.job.id === jobId
              ? { ...item, status: res.status as ApplicationStatus, updatedAt: new Date().toISOString() }
              : item,
          ),
        )
      }
      await router.invalidate()
    } else {
      setError(res.message)
    }
    setBusy(null)
  }

  if (!data.ok) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
        <Alert tone="error">{data.message}</Alert>
      </div>
    )
  }

  const counts = COLUMNS.reduce<Record<string, number>>((acc, col) => {
    acc[col.key] = items.filter((item) => item.status === col.key).length
    return acc
  }, {})

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            Your pipeline
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">Application tracker</h1>
          <p className="mt-1 text-muted-foreground">
            Every role you&apos;ve moved on, in one board. Change a stage here or on any job page —
            it stays in sync.
          </p>
        </div>
        <Link to="/jobs" search={{}} className={buttonVariants({ variant: 'outline' })}>
          Browse jobs
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {error ? (
        <Alert tone="error" className="mt-6">
          {error}
        </Alert>
      ) : null}

      {items.length === 0 ? (
        <Card className="mt-10 flex flex-col items-center gap-4 p-12 text-center">
          <div className="grid h-12 w-12 place-items-center rounded-full bg-indigo-50 text-indigo-600">
            <Briefcase className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">Nothing tracked yet</h2>
            <p className="max-w-md text-sm text-muted-foreground">
              Open a role, apply through the original posting, then set its application stage to
              “Applied”. It will show up here.
            </p>
          </div>
          <Link to="/jobs" search={{}} className={buttonVariants()}>
            Find roles open to you
          </Link>
        </Card>
      ) : (
        <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {COLUMNS.map((col) => {
            const Icon = col.icon
            const colItems = items.filter((item) => item.status === col.key)
            return (
              <div key={col.key} className="flex flex-col rounded-2xl border border-border bg-muted/30 p-3">
                <div className="flex items-center justify-between px-1 py-1.5">
                  <div className="flex items-center gap-2">
                    <Icon className="h-4 w-4 text-indigo-600" />
                    <span className="text-sm font-semibold">{col.label}</span>
                  </div>
                  <span className="rounded-full bg-background px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
                    {counts[col.key] ?? 0}
                  </span>
                </div>
                <p className="px-1 pb-2 text-[11px] text-muted-foreground">{col.hint}</p>

                <div className="flex-1 space-y-2">
                  {colItems.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                      Nothing here yet
                    </div>
                  ) : (
                    colItems.map((item) => (
                      <div key={item.job.id} className="rounded-xl border border-border bg-background p-3 shadow-sm">
                        <Link
                          to="/jobs/$jobId"
                          params={{ jobId: item.job.id }}
                          className="line-clamp-2 text-sm font-semibold hover:text-primary"
                        >
                          {item.job.title}
                        </Link>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {item.job.company} · {item.job.location}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                          {typeof item.job.matchScore === 'number' ? (
                            <span className="rounded-full bg-muted px-2 py-0.5 font-medium">
                              {item.job.matchScore}% match
                            </span>
                          ) : null}
                          {item.updatedAt ? <span>Updated {formatDate(item.updatedAt)}</span> : null}
                        </div>
                        <select
                          value={item.status}
                          onChange={(e) => move(item.job.id, e.target.value)}
                          disabled={busy?.startsWith(`${item.job.id}:`) ?? false}
                          className="mt-3 h-8 w-full rounded-lg border border-input bg-background px-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          aria-label={`Application stage for ${item.job.title}`}
                        >
                          <option value="applied">Applied</option>
                          <option value="interviewing">Interviewing</option>
                          <option value="offer">Offer</option>
                          <option value="rejected">Rejected</option>
                          <option value="">Remove from tracker</option>
                        </select>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
