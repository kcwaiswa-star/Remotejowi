import { createServerFn } from '@tanstack/react-start'
import { buildReadiness } from '../lib/features'
import { loadSession } from '../lib/session.server'
import { getSupabaseServerClient, isSupabaseConfigured } from '../lib/supabase.server'
import type { ApplicationStatus } from '../lib/types'
import { fail, mapJobRow } from './helpers'

const STATUSES: ApplicationStatus[] = ['applied', 'interviewing', 'offer', 'rejected']

export const setApplicationStatusFn = createServerFn({ method: 'POST' })
  .validator((data: { jobId: string; status: string | null }) => ({
    jobId: String(data?.jobId ?? ''),
    status: data?.status ? String(data.status) : null,
  }))
  .handler(async ({ data }) => {
    if (!isSupabaseConfigured()) return fail('ERROR', 'Supabase is not configured.')
    const session = await loadSession()
    if (!session.user) return fail('AUTH', 'Sign in to track your applications.')
    if (data.status && !STATUSES.includes(data.status as ApplicationStatus)) {
      return fail('ERROR', 'Unknown application status.')
    }

    const supabase = getSupabaseServerClient()
    const userId = session.user.id

    if (!data.status) {
      const { error } = await supabase
        .from('applications')
        .delete()
        .eq('user_id', userId)
        .eq('job_id', data.jobId)
      if (error) {
        console.error('setApplicationStatusFn delete:', error.message)
        return fail('ERROR', 'Could not update your tracker.')
      }
      return { ok: true as const, status: null }
    }

    const { error } = await supabase.from('applications').upsert(
      {
        user_id: userId,
        job_id: data.jobId,
        status: data.status,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,job_id' },
    )
    if (error) {
      console.error('setApplicationStatusFn upsert:', error.message)
      return fail('ERROR', 'Could not update your tracker.')
    }
    return { ok: true as const, status: data.status as ApplicationStatus }
  })

export const listApplicationsFn = createServerFn({ method: 'GET' }).handler(async () => {
  if (!isSupabaseConfigured()) return fail('ERROR', 'Supabase is not configured.')
  const session = await loadSession()
  if (!session.user) return fail('AUTH', 'Sign in to see your application tracker.')

  const supabase = getSupabaseServerClient()
  const { data: rows, error } = await supabase
    .from('applications')
    .select('status, note, updated_at, jobs (*)')
    .eq('user_id', session.user.id)
    .order('updated_at', { ascending: false })
  if (error) {
    console.error('listApplicationsFn:', error.message)
    return fail('ERROR', 'Could not load your application tracker.')
  }

  const cv = session.profile?.cvText ?? ''
  const hasCv = cv.trim().length >= 40

  const items = (rows ?? [])
    .map((row) => {
      const r = row as unknown as {
        status: ApplicationStatus
        note: string | null
        updated_at: string
        jobs: Record<string, unknown> | null
      }
      if (!r.jobs) return null
      const job = { ...mapJobRow(r.jobs), recruiterContacts: [] }
      return {
        job: { ...job, matchScore: hasCv ? buildReadiness(job, cv).score : null },
        status: r.status,
        note: r.note,
        updatedAt: r.updated_at,
      }
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)

  return { ok: true as const, items }
})
