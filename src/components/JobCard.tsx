import { Link } from '@tanstack/react-router'
import { CheckCircle2, Clock, DollarSign, MapPin } from 'lucide-react'
import type { Job, JobBlueprint } from '~/lib/types'
import { acceptedLocation, formatLevel, formatPostedAgo } from '~/lib/utils'
import { Badge } from './ui/badge'
import { buttonVariants } from './ui/button'
import { Card } from './ui/card'

function matchTone(score: number): string {
  if (score >= 75) return 'border-emerald-200 bg-emerald-50 text-emerald-700'
  if (score >= 50) return 'border-amber-200 bg-amber-50 text-amber-700'
  return 'border-slate-200 bg-slate-100 text-slate-600'
}

export function JobCard({
  job,
  matchScore,
  blueprint,
}: {
  job: Job
  matchScore?: number | null
  blueprint?: JobBlueprint | null
}) {
  const posted = formatPostedAgo(job.postedAt)
  return (
    <Card className="flex h-full flex-col p-5 transition-all hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md">
      <Link to="/jobs/$jobId" params={{ jobId: job.id }} className="group block">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-base font-semibold leading-snug group-hover:text-primary">
              {job.title}
            </h3>
            <p className="mt-0.5 truncate text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {job.company}
            </p>
          </div>
          {typeof matchScore === 'number' ? (
            <span
              className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums ${matchTone(matchScore)}`}
              title="Match of your CV against this job"
            >
              {matchScore}% match
            </span>
          ) : null}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          {job.salary ? (
            <span className="inline-flex items-center gap-1 font-medium text-foreground/80">
              <DollarSign className="h-3.5 w-3.5" />
              {job.salary}
            </span>
          ) : null}
          {posted ? (
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              {posted}
            </span>
          ) : null}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white">
            <MapPin className="h-3.5 w-3.5" />
            Accepted: {acceptedLocation(job)}
          </span>
          <Badge
            variant={
              job.level === 'entry' ? 'success' : job.level === 'senior' ? 'warning' : 'default'
            }
          >
            {formatLevel(job.level)}
          </Badge>
        </div>

        <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">{job.description}</p>
      </Link>

      {/* Winner Blueprint — the aha moment, directly on the card */}
      {blueprint ? (
        <div className="mt-4 rounded-xl border border-indigo-100 bg-indigo-50/50 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-700">
              Winner Blueprint
            </span>
            <Badge variant="success">Free</Badge>
          </div>
          <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-slate-700">
            {blueprint.typicalProfile}
          </p>
          {blueprint.mustHaveKeywords.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1">
              {blueprint.mustHaveKeywords.slice(0, 4).map((kw) => (
                <span
                  key={kw}
                  className="rounded-md bg-white/80 px-1.5 py-0.5 text-[10px] font-medium text-slate-600"
                >
                  {kw}
                </span>
              ))}
              {blueprint.mustHaveKeywords.length > 4 ? (
                <span className="text-[10px] text-slate-500">
                  +{blueprint.mustHaveKeywords.length - 4}
                </span>
              ) : null}
            </div>
          ) : null}
          {blueprint.standoutSignals.length > 0 ? (
            <ul className="mt-2 space-y-1">
              {blueprint.standoutSignals.slice(0, 2).map((s) => (
                <li key={s} className="flex gap-1.5 text-[11px] leading-snug text-slate-600">
                  <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-emerald-600" />
                  <span className="line-clamp-2">{s}</span>
                </li>
              ))}
            </ul>
          ) : null}
          {blueprint.sourceLinks.length > 0 ? (
            <p className="mt-2 text-[10px] text-slate-500">
              {blueprint.sourceLinks.length} verifiable source
              {blueprint.sourceLinks.length === 1 ? '' : 's'}
            </p>
          ) : null}
        </div>
      ) : (
        <div className="mt-4 rounded-xl border border-dashed border-border p-3 text-xs text-muted-foreground">
          Winner Blueprint is being researched for this role…
        </div>
      )}

      <div className="mt-auto pt-4">
        <a
          href={`/jobs/${job.id}#readiness`}
          className={buttonVariants({ size: 'sm', className: 'w-full' })}
        >
          Check My Readiness for This Role
        </a>
      </div>
    </Card>
  )
}
