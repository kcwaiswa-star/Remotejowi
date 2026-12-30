import { Link, createFileRoute, useRouter } from '@tanstack/react-router'
import * as React from 'react'
import { Bookmark, Loader2, Trash2 } from 'lucide-react'
import { JobCard } from '../../components/JobCard'
import { Alert } from '../../components/ui/alert'
import { Badge } from '../../components/ui/badge'
import { buttonVariants } from '../../components/ui/button'
import { Card } from '../../components/ui/card'
import type { SavedJobRow } from '../../lib/types'
import { listSavedFn, toggleSavedFn } from '../../server/jobs'

export const Route = createFileRoute('/_authed/saved')({
  loader: () => listSavedFn(),
  component: SavedPage,
})

function SavedPage() {
  const data = Route.useLoaderData()
  const router = useRouter()
  const [jobs, setJobs] = React.useState<SavedJobRow[]>(data.ok ? data.jobs : [])
  const [busy, setBusy] = React.useState<string | null>(null)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (data.ok) setJobs(data.jobs)
  }, [data])

  async function remove(jobId: string) {
    setBusy(jobId)
    setError(null)
    const res = await toggleSavedFn({ data: { jobId } })
    if (res.ok) {
      setJobs((prev) => prev.filter((j) => j.jobId !== jobId))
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

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Saved jobs</h1>
          <p className="mt-1 text-muted-foreground">
            Your shortlist — come back and run the panels when you&apos;re ready to apply.
          </p>
        </div>
        <Badge variant="secondary">
          {jobs.length}
          {data.savedLimit !== null ? ` of ${data.savedLimit}` : ''} saved
        </Badge>
      </div>

      {error ? (
        <Alert tone="error" className="mt-6">
          {error}
        </Alert>
      ) : null}

      {jobs.length === 0 ? (
        <Card className="mt-10 flex flex-col items-center gap-4 p-12 text-center">
          <div className="grid h-12 w-12 place-items-center rounded-full bg-indigo-50 text-indigo-600">
            <Bookmark className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-semibold">Nothing saved yet</h2>
            <p className="max-w-md text-sm text-muted-foreground">
              Open a job and hit “Save to shortlist” to keep it here for later.
            </p>
          </div>
          <Link to="/jobs" className={buttonVariants()} search={{}}>
            Browse remote jobs
          </Link>
        </Card>
      ) : (
        <>
          {data.savedLimit !== null && jobs.length >= data.savedLimit ? (
            <Alert tone="info" className="mt-6">
              You&apos;ve reached the free limit of {data.savedLimit} saved jobs.{' '}
              <Link to="/upgrade" className="font-medium underline">
                Upgrade to Pro
              </Link>{' '}
              for unlimited saves.
            </Alert>
          ) : null}
          <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {jobs.map((row) => (
              <div key={row.jobId} className="flex flex-col gap-2">
                <JobCard job={row.job} />
                <button
                  type="button"
                  onClick={() => remove(row.jobId)}
                  disabled={busy === row.jobId}
                  className="inline-flex items-center gap-1.5 self-start px-1 text-xs text-muted-foreground transition-colors hover:text-red-600 disabled:opacity-60"
                >
                  {busy === row.jobId ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Trash2 className="h-3 w-3" />
                  )}
                  Remove from shortlist
                </button>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
