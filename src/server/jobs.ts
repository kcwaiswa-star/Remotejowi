import { createServerFn } from '@tanstack/react-start'
import { buildReadiness } from '../lib/features'
import { getOrCreateJobBlueprint } from './blueprints'
import { FREE_LIMITS } from '../lib/limits'
import { loadSession } from '../lib/session.server'
import { getSupabaseServerClient, isSupabaseConfigured } from '../lib/supabase.server'
import type { ExecutionPlan, Job, JobLevel, SavedJobRow } from '../lib/types'
import {
  fetchJobById,
  mapApplyKitRow,
  mapBlueprintRow,
  mapJobBlueprintRow,
  mapJobRow,
  mapReadinessRow,
} from './helpers'
import { fail } from './helpers'

export const listJobsFn = createServerFn({ method: 'GET' })
  .validator((data: { q?: string; level?: string; worldwide?: boolean } | undefined) => ({
    q: String(data?.q ?? '').trim().toLowerCase(),
    level:
      data?.level === 'entry' || data?.level === 'mid' || data?.level === 'senior'
        ? (data.level as JobLevel)
        : null,
    worldwide: data?.worldwide === true,
  }))
  .handler(async ({ data }) => {
    if (!isSupabaseConfigured()) {
      return {
        ok: false as const,
        code: 'ERROR' as const,
        message: 'Supabase is not configured.',
        jobs: [] as Job[],
      }
    }
    const supabase = getSupabaseServerClient()
    const { data: rows, error } = await supabase
      .from('jobs')
      .select('*')
      .gte('posted_at', cutoffDate())
      .order('posted_at', { ascending: false })
    if (error) {
      console.error('listJobsFn error:', error.message)
      return { ok: false as const, code: 'ERROR' as const, message: 'Could not load jobs.', jobs: [] as Job[] }
    }
    let jobs = (rows ?? []).map((r) => mapJobRow(r as Record<string, unknown>))
    if (data.level) jobs = jobs.filter((j) => j.level === data.level)
    if (data.worldwide) jobs = jobs.filter((j) => j.locationScope === 'worldwide')
    if (data.q) {
      const q = data.q
      jobs = jobs.filter((j) =>
        [j.title, j.company, j.location, j.description, ...j.skills]
          .join(' ')
          .toLowerCase()
          .includes(q),
      )
    }
    const session = await loadSession()
    const cvText = session.user ? (session.profile?.cvText ?? '') : ''
    const { data: bpRows } = await supabase.from('job_blueprints').select('*')
    const bpMap = new Map<string, import('../lib/types').JobBlueprint>()
    for (const row of bpRows ?? []) {
      bpMap.set(String((row as Record<string, unknown>).job_id), mapJobBlueprintRow(row as Record<string, unknown>))
    }
    const scored = jobs.map((job) => ({
      ...job,
      recruiterContacts: [] as import('../lib/types').RecruiterContact[],
      matchScore: cvText.trim().length >= 40 ? buildReadiness(job, cvText).score : null,
      blueprint: bpMap.get(job.id) ?? null,
    }))
    return { ok: true as const, jobs: scored }
  })

export const getJobWorkspaceFn = createServerFn({ method: 'GET' })
  .validator((data: { jobId: string }) => ({ jobId: String(data?.jobId ?? '') }))
  .handler(async ({ data }) => {
    if (!isSupabaseConfigured()) return fail('ERROR', 'Supabase is not configured.')
    const supabase = getSupabaseServerClient()
    const job = await fetchJobById(supabase, data.jobId)
    if (!job) return fail('NOT_FOUND', 'That job could not be found.')
    if (!isFresh(job.postedAt)) return fail('NOT_FOUND', 'That role has expired — it was posted more than 48 hours ago.')

    const jobBlueprint = await getOrCreateJobBlueprint(job)
    const session = await loadSession()

    if (!session.user) {
      return {
        ok: true as const,
        job: { ...job, recruiterContacts: [] },
        signedIn: false as const,
        plan: 'free' as const,
        saved: false,
        readiness: null,
        applyKit: null,
        blueprint: { ...jobBlueprint, contactsLocked: true, contacts: [] },
        executionPlan: null,
        usage: null,
        cvReady: false,
        matchScore: null,
        application: null,
      }
    }

    const userId = session.user.id
    const [
      savedRow,
      readinessRow,
      applyKitRow,
      applyKitCountRes,
      savedCountRes,
      applicationRes,
      executionRow,
    ] = await Promise.all([
      supabase
        .from('saved_jobs')
        .select('job_id')
        .eq('user_id', userId)
        .eq('job_id', job.id)
        .maybeSingle(),
      supabase
        .from('readiness_checks')
        .select('*')
        .eq('user_id', userId)
        .eq('job_id', job.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from('apply_kits')
        .select('*')
        .eq('user_id', userId)
        .eq('job_id', job.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from('apply_kits')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', userId),
      supabase
        .from('saved_jobs')
        .select('user_id', { count: 'exact', head: true })
        .eq('user_id', userId),
      supabase
        .from('applications')
        .select('status, note')
        .eq('user_id', userId)
        .eq('job_id', job.id)
        .maybeSingle(),
      supabase
        .from('execution_plans')
        .select('plan, source, created_at')
        .eq('user_id', userId)
        .eq('job_id', job.id)
        .maybeSingle(),
    ])

    const isPro = session.plan === 'pro'
    const applyKitCount = applyKitCountRes.count ?? 0
    const savedCount = savedCountRes.count ?? 0
    const cvText = session.profile?.cvText ?? ''
    const cvReady = cvText.trim().length >= 40

    return {
      ok: true as const,
      job: { ...job, recruiterContacts: [] },
      signedIn: true as const,
      plan: session.plan,
      saved: Boolean(savedRow.data),
      readiness: readinessRow.data
        ? mapReadinessRow(readinessRow.data as Record<string, unknown>)
        : null,
      applyKit: applyKitRow.data
        ? mapApplyKitRow(applyKitRow.data as Record<string, unknown>)
        : null,
      blueprint: {
        ...jobBlueprint,
        contactsLocked: !isPro,
        contacts: isPro ? job.recruiterContacts : [],
      },
      executionPlan:
        isPro && executionRow.data?.plan
          ? {
              plan: executionRow.data.plan as unknown as ExecutionPlan,
              source: (executionRow.data.source === 'ai' ? 'ai' : 'fallback') as
                | 'ai'
                | 'fallback',
              createdAt: executionRow.data.created_at as string,
            }
          : null,
      usage: {
        readinessUsedThisMonth: 0,
        readinessLeftThisMonth: null,
        applyKitsUsed: applyKitCount,
        applyKitsLeft: isPro ? null : Math.max(0, FREE_LIMITS.applyKitsTotal - applyKitCount),
        savedCount,
        savedLimit: isPro ? null : FREE_LIMITS.savedJobs,
      },
      cvReady,
      matchScore: cvReady ? buildReadiness(job, cvText).score : null,
      application: applicationRes.data
        ? {
            status: applicationRes.data.status,
            note: applicationRes.data.note ?? null,
          }
        : null,
    }
  })

export const toggleSavedFn = createServerFn({ method: 'POST' })
  .validator((data: { jobId: string }) => ({ jobId: String(data?.jobId ?? '') }))
  .handler(async ({ data }) => {
    if (!isSupabaseConfigured()) return fail('ERROR', 'Supabase is not configured.')
    const session = await loadSession()
    if (!session.user) return fail('AUTH', 'Sign in to save jobs.')
    const supabase = getSupabaseServerClient()
    const userId = session.user.id

    const { data: existing, error: findError } = await supabase
      .from('saved_jobs')
      .select('job_id')
      .eq('user_id', userId)
      .eq('job_id', data.jobId)
      .maybeSingle()
    if (findError) {
      console.error('toggleSavedFn lookup error:', findError.message)
      return fail('ERROR', 'Could not update your shortlist.')
    }

    let saved: boolean
    if (existing) {
      const { error } = await supabase
        .from('saved_jobs')
        .delete()
        .eq('user_id', userId)
        .eq('job_id', data.jobId)
      if (error) return fail('ERROR', 'Could not remove the job from your shortlist.')
      saved = false
    } else {
      if (session.plan === 'free') {
        const { count } = await supabase
          .from('saved_jobs')
          .select('user_id', { count: 'exact', head: true })
          .eq('user_id', userId)
        if ((count ?? 0) >= FREE_LIMITS.savedJobs) {
          return fail(
            'LIMIT',
            `Free accounts can save up to ${FREE_LIMITS.savedJobs} jobs. Upgrade to Pro for unlimited saves.`,
          )
        }
      }
      const { error } = await supabase
        .from('saved_jobs')
        .insert({ user_id: userId, job_id: data.jobId })
      if (error) return fail('ERROR', 'Could not save this job.')
      saved = true
    }

    const { count } = await supabase
      .from('saved_jobs')
      .select('user_id', { count: 'exact', head: true })
      .eq('user_id', userId)

    return { ok: true as const, saved, savedCount: count ?? 0 }
  })

export const listSavedFn = createServerFn({ method: 'GET' }).handler(async () => {
  if (!isSupabaseConfigured()) return fail('ERROR', 'Supabase is not configured.')
  const session = await loadSession()
  if (!session.user) return fail('AUTH', 'Sign in to see your shortlist.')
  const supabase = getSupabaseServerClient()
  const { data: rows, error } = await supabase
    .from('saved_jobs')
    .select('created_at, jobs (*)')
    .eq('user_id', session.user.id)
    .order('created_at', { ascending: false })
  if (error) {
    console.error('listSavedFn error:', error.message)
    return fail('ERROR', 'Could not load your saved jobs.')
  }
  const jobs: SavedJobRow[] = (rows ?? [])
    .map((row) => {
      const r = row as unknown as {
        created_at: string
        jobs: Record<string, unknown> | null
      }
      if (!r.jobs) return null
      return {
        jobId: String(r.jobs.id),
        createdAt: r.created_at,
        job: { ...mapJobRow(r.jobs), recruiterContacts: [] as import('../lib/types').RecruiterContact[] },
      }
    })
    .filter((j): j is SavedJobRow => j !== null)

  return {
    ok: true as const,
    jobs,
    savedCount: jobs.length,
    savedLimit: session.plan === 'free' ? FREE_LIMITS.savedJobs : null,
    plan: session.plan,
  }
})

function cutoffDate(): string {
  return new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
}

function isFresh(postedAt: string | null): boolean {
  if (!postedAt) return true
  const t = new Date(postedAt).getTime()
  if (Number.isNaN(t)) return true
  return Date.now() - t <= 14 * 24 * 60 * 60 * 1000
}

function monthStartIso(): string {
  const now = new Date()
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString()
}
