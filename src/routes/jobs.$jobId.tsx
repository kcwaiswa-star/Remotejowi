import { Link, createFileRoute } from '@tanstack/react-router'
import { ArrowLeft, ArrowUpRight, Building2, Clock, DollarSign, MapPin } from 'lucide-react'
import { JobWorkspace } from '../components/JobWorkspace'
import { Alert } from '../components/ui/alert'
import { Badge } from '../components/ui/badge'
import { buttonVariants } from '../components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { acceptedLocation, formatLevel, formatPostedAgo } from '../lib/utils'
import { getJobWorkspaceFn } from '../server/jobs'
import { seo } from '../utils/seo'

export const Route = createFileRoute('/jobs/$jobId')({
  loader: ({ params }) => getJobWorkspaceFn({ data: { jobId: params.jobId } }),
  head: ({ loaderData }) => ({
    meta: seo({
      title:
        loaderData && loaderData.ok
          ? `${loaderData.job.title} at ${loaderData.job.company} — Remotejowi`
          : 'Job — Remotejowi',
      description:
        loaderData && loaderData.ok
          ? `Check your CV readiness, see the Winner Blueprint with verified sources, and 1-click apply to the hiring manager for ${loaderData.job.title} at ${loaderData.job.company}.`
          : 'Remote remote jobs for entry and mid-level candidates.',
    }),
  }),
  component: JobPage,
})

function JobPage() {
  const data = Route.useLoaderData()

  if (!data.ok) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <Alert tone="error">{data.message}</Alert>
        <div className="mt-6">
          <Link to="/jobs" className={buttonVariants({ variant: 'outline' })} search={{}}>
            <ArrowLeft className="h-4 w-4" />
            Back to jobs
          </Link>
        </div>
      </div>
    )
  }

  const job = data.job

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <Link
        to="/jobs" search={{}}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        All jobs
      </Link>

      <header className="mt-5">
        <p className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
          <Building2 className="h-4 w-4" />
          {job.company}
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">{job.title}</h1>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          {job.salary ? (
            <span className="inline-flex items-center gap-1 font-medium text-foreground/85">
              <DollarSign className="h-3.5 w-3.5" />
              {job.salary}
            </span>
          ) : null}
          {job.employmentType ? <span>{job.employmentType}</span> : null}
          {job.postedAt ? (
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              {formatPostedAgo(job.postedAt)}
            </span>
          ) : null}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white">
            <MapPin className="h-3.5 w-3.5" />
            Accepted: {acceptedLocation(job)}
          </span>
          <Badge variant={job.level === 'entry' ? 'success' : 'default'}>
            {formatLevel(job.level)}
          </Badge>
          {typeof data.matchScore === 'number' ? (
            <Badge variant="outline">{data.matchScore}% match</Badge>
          ) : null}
        </div>
        {job.companyAbout ? (
          <p className="mt-4 max-w-3xl text-sm leading-relaxed text-muted-foreground">
            {job.companyAbout}
          </p>
        ) : null}
        {job.applyUrl ? (
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <a
              href={job.applyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ size: 'lg' })}
            >
              Open posting &amp; apply
              <ArrowUpRight className="h-4 w-4" />
            </a>
            {job.source ? (
              <span className="text-xs text-muted-foreground">Live listing via {job.source}</span>
            ) : null}
          </div>
        ) : null}
      </header>

      <Card className="mt-8">
        <CardHeader>
          <CardTitle>About the role</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <p className="text-sm leading-relaxed text-foreground/85">{job.description}</p>

          <div className="grid gap-6 sm:grid-cols-2">
            {job.responsibilities.length > 0 ? (
              <div>
                <h3 className="text-sm font-semibold">What you&apos;ll do</h3>
                <ul className="mt-2 space-y-1.5">
                  {job.responsibilities.map((item) => (
                    <li key={item} className="flex gap-2 text-sm text-muted-foreground">
                      <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-indigo-500" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {job.requirements.length > 0 ? (
              <div>
                <h3 className="text-sm font-semibold">What they&apos;re looking for</h3>
                <ul className="mt-2 space-y-1.5">
                  {job.requirements.map((item) => (
                    <li key={item} className="flex gap-2 text-sm text-muted-foreground">
                      <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-emerald-500" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>

          {job.skills.length > 0 ? (
            <div>
              <h3 className="text-sm font-semibold">Key skills for ATS</h3>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {job.skills.map((skill) => (
                  <Badge key={skill} variant="secondary">
                    {skill}
                  </Badge>
                ))}
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <div className="mt-10">
        <h2 className="text-xl font-semibold tracking-tight">Your application workspace</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Run all three panels for this job. Nothing is invented — every answer is grounded in your
          CV.
        </p>
        <div className="mt-5">
          <JobWorkspace
            data={{
              job: data.job,
              signedIn: data.signedIn,
              plan: data.plan,
              saved: data.saved,
              readiness: data.readiness,
              applyKit: data.applyKit,
              blueprint: data.blueprint,
              usage: data.usage,
              cvReady: data.cvReady,
              matchScore: data.matchScore,
              application: data.application,
              executionPlan: data.executionPlan,
            }}
          />
        </div>
      </div>
    </div>
  )
}
