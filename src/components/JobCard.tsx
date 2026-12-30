import { Link } from '@tanstack/react-router'
import { ArrowUpRight, Clock, DollarSign, Globe } from 'lucide-react'
import type { Job } from '~/lib/types'
import { formatDate, formatLevel } from '~/lib/utils'
import { Badge } from './ui/badge'
import { Card } from './ui/card'

function matchTone(score: number): string {
  if (score >= 75) return 'border-emerald-200 bg-emerald-50 text-emerald-700'
  if (score >= 50) return 'border-amber-200 bg-amber-50 text-amber-700'
  return 'border-slate-200 bg-slate-100 text-slate-600'
}

export function JobCard({ job, matchScore }: { job: Job; matchScore?: number | null }) {
  return (
    <Link to="/jobs/$jobId" params={{ jobId: job.id }} className="group block h-full">
      <Card className="flex h-full flex-col p-5 transition-all group-hover:-translate-y-0.5 group-hover:border-indigo-200 group-hover:shadow-md">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {job.company}
            </p>
            <h3 className="mt-1 text-base font-semibold leading-snug group-hover:text-primary">
              {job.title}
            </h3>
          </div>
          {typeof matchScore === 'number' ? (
            <span
              className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold tabular-nums ${matchTone(matchScore)}`}
              title="Deterministic match of your CV against this job"
            >
              {matchScore}% match
            </span>
          ) : (
            <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Badge variant={job.level === 'entry' ? 'success' : 'default'}>
            {formatLevel(job.level)}
          </Badge>
          {job.locationScope === 'worldwide' ? (
            <Badge variant="outline" className="gap-1">
              <Globe className="h-3 w-3" />
              Worldwide
            </Badge>
          ) : null}
          <span className="text-xs text-muted-foreground">{job.location}</span>
        </div>

        <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">{job.description}</p>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {job.skills.slice(0, 4).map((skill) => (
            <span
              key={skill}
              className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
            >
              {skill}
            </span>
          ))}
          {job.skills.length > 4 ? (
            <span className="rounded-md px-2 py-0.5 text-[11px] text-muted-foreground">
              +{job.skills.length - 4}
            </span>
          ) : null}
        </div>

        <div className="mt-auto flex flex-wrap items-center gap-3 pt-4 text-xs text-muted-foreground">
          {job.salary ? (
            <span className="inline-flex items-center gap-1">
              <DollarSign className="h-3.5 w-3.5" />
              {job.salary}
            </span>
          ) : null}
          {job.postedAt ? (
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              {formatDate(job.postedAt)}
            </span>
          ) : null}
        </div>
      </Card>
    </Link>
  )
}
