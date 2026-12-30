import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import * as React from 'react'
import { Globe, Search, SlidersHorizontal, X } from 'lucide-react'
import { JobCard } from '../components/JobCard'
import { Alert } from '../components/ui/alert'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import { Card } from '../components/ui/card'
import { Input } from '../components/ui/input'
import { cn } from '../lib/utils'
import { listJobsFn } from '../server/jobs'

type LevelFilter = 'entry' | 'mid' | 'senior' | undefined

export const Route = createFileRoute('/jobs/')({
  validateSearch: (
    search: Record<string, unknown>,
  ): { q?: string; level?: 'entry' | 'mid' | 'senior'; worldwide?: boolean } => ({
    q: typeof search.q === 'string' && search.q.trim() ? search.q.trim().slice(0, 80) : undefined,
    level:
      search.level === 'entry' || search.level === 'mid' || search.level === 'senior'
        ? search.level
        : undefined,
    worldwide:
      search.worldwide === true || search.worldwide === '1' || search.worldwide === 'true'
        ? true
        : undefined,
  }),
  loaderDeps: ({ search: { q, level, worldwide } }) => ({ q, level, worldwide }),
  loader: ({ deps }) =>
    listJobsFn({ data: { q: deps.q, level: deps.level, worldwide: deps.worldwide } }),
  component: JobsPage,
})

const LEVEL_OPTIONS: Array<{ value: LevelFilter; label: string }> = [
  { value: undefined, label: 'All levels' },
  { value: 'entry', label: 'Entry-level' },
  { value: 'mid', label: 'Mid-level' },
  { value: 'senior', label: 'Senior-level' },
]

function JobsPage() {
  const data = Route.useLoaderData()
  const search = Route.useSearch()
  const navigate = useNavigate()
  const { session } = Route.useRouteContext()
  const [query, setQuery] = React.useState(search.q ?? '')

  React.useEffect(() => {
    setQuery(search.q ?? '')
  }, [search.q])

  function applyFilters(next: { q?: string; level?: LevelFilter; worldwide?: boolean }) {
    navigate({
      to: '/jobs',
      search: {
        q: next.q?.trim() ? next.q.trim() : undefined,
        level: next.level,
        worldwide: next.worldwide || undefined,
      },
    })
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    applyFilters({ q: query, level: search.level, worldwide: search.worldwide })
  }

  function clearAll() {
    setQuery('')
    navigate({ to: '/jobs', search: {} })
  }

  const jobs = data.ok ? data.jobs : []
  const hasFilters = Boolean(search.q || search.level || search.worldwide)
  const worldwideCount = jobs.filter((j) => j.locationScope === 'worldwide').length
  const cvReady = Boolean(session.profile?.cvText && session.profile.cvText.trim().length >= 40)

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
          Live remote roles
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
          Remote jobs that are actually open to you
        </h1>
        <p className="mt-3 text-muted-foreground">
          Entry- and mid-level roles from eight live feeds — filtered to jobs open worldwide or
          across Africa, Asia and Latin America. No US-only noise, no expired ghost listings.
        </p>
      </div>

      {!session.user ? (
        <Alert tone="info" className="mt-6">
          <Link to="/login" search={{ redirect: '/jobs' }} className="font-medium underline">
            Log in
          </Link>{' '}
          and add your CV to see a{' '}
          <span className="font-medium">match score on every role</span> — and to run the free
          readiness check and unlock the execution plan.
        </Alert>
      ) : !cvReady ? (
        <Alert tone="info" className="mt-6">
          <Link to="/profile" className="font-medium underline">
            Add your CV
          </Link>{' '}
          to see a match score on every role and unlock the execution plan + 1-click apply.
        </Alert>
      ) : null}

      <div className="mt-8 flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
        <form onSubmit={onSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search role, company, or skill (e.g. support, React, SQL)"
              className="pl-9"
              aria-label="Search jobs"
            />
          </div>
          <Button type="submit">Search</Button>
          {hasFilters ? (
            <Button type="button" variant="ghost" onClick={clearAll}>
              <X className="h-4 w-4" />
              Clear
            </Button>
          ) : null}
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Filter
          </span>
          {LEVEL_OPTIONS.map((option) => {
            const active = search.level === option.value
            return (
              <button
                key={option.label}
                type="button"
                onClick={() =>
                  applyFilters({ q: search.q, level: option.value, worldwide: search.worldwide })
                }
                className={cn(
                  'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                  active
                    ? 'border-indigo-600 bg-indigo-600 text-white'
                    : 'border-border bg-background hover:bg-muted',
                )}
              >
                {option.label}
              </button>
            )
          })}
          <button
            type="button"
            onClick={() =>
              applyFilters({
                q: search.q,
                level: search.level,
                worldwide: !search.worldwide,
              })
            }
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors',
              search.worldwide
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-border bg-background hover:bg-muted',
            )}
          >
            <Globe className="h-3.5 w-3.5" />
            Worldwide only
          </button>
          {search.q ? (
            <Badge variant="secondary" className="ml-auto">
              “{search.q}”
            </Badge>
          ) : null}
        </div>
      </div>

      {!data.ok ? (
        <Alert tone="error" className="mt-8">
          {data.message}{' '}
          <Link to="/" search={{}} className="font-medium underline">
            Back to home
          </Link>
        </Alert>
      ) : jobs.length === 0 ? (
        <Card className="mt-10 flex flex-col items-center gap-3 p-12 text-center">
          <div className="grid h-12 w-12 place-items-center rounded-full bg-muted text-muted-foreground">
            <Search className="h-5 w-5" />
          </div>
          <h2 className="text-lg font-semibold">No roles match those filters</h2>
          <p className="max-w-md text-sm text-muted-foreground">
            Try a broader keyword or turn off the worldwide filter — the feed refreshes often, so
            check back.
          </p>
          <Button variant="outline" onClick={clearAll}>
            Clear filters
          </Button>
        </Card>
      ) : (
        <>
          <div className="mt-8 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">
              <span className="font-medium text-foreground">{jobs.length}</span> roles ·{' '}
              <span className="font-medium text-foreground">{worldwideCount}</span> open worldwide
            </p>
            <p className="text-xs text-muted-foreground">
              Sorted by newest · sources: We Work Remotely, Himalayas, Remote4Africa, Truly Remote
              Work, Remote OK, Jobicy, Working Nomads, Remotive
            </p>
          </div>
          <div className="mt-4 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {jobs.map((job) => (
              <JobCard key={job.id} job={job} matchScore={job.matchScore} blueprint={job.blueprint} />
            ))}
          </div>
        </>
      )}
    </div>
  )
}
