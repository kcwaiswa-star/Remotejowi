import { createServerFn } from '@tanstack/react-start'
import {
  generateApplyKit,
  generateBlueprint,
  generateExecutionPlan,
  generateOutreach,
  generateReadiness,
} from '../lib/ai.server'
import { buildBlueprint } from '../lib/features'
import { FREE_LIMITS } from '../lib/limits'
import { loadSession } from '../lib/session.server'
import { getSupabaseServerClient, isSupabaseConfigured } from '../lib/supabase.server'
import type { WinnerBlueprint } from '../lib/types'
import { fail, fetchJobById } from './helpers'

function monthStartIso(): string {
  const now = new Date()
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString()
}

export const runReadinessFn = createServerFn({ method: 'POST' })
  .validator((data: { jobId: string }) => ({ jobId: String(data?.jobId ?? '') }))
  .handler(async ({ data }) => {
    if (!isSupabaseConfigured()) return fail('ERROR', 'Supabase is not configured.')
    const session = await loadSession()
    if (!session.user) return fail('AUTH', 'Sign in to run a CV Readiness Check.')
    const cvText = session.profile?.cvText ?? ''
    if (cvText.trim().length < 40) {
      return fail('CV_REQUIRED', 'Add your CV in Profile first — the check needs something to read.')
    }

    const supabase = getSupabaseServerClient()
    const job = await fetchJobById(supabase, data.jobId)
    if (!job) return fail('NOT_FOUND', 'That job could not be found.')

    // Readiness is free forever — no monthly limits.
    const { data: bp } = await supabase
      .from('job_blueprints')
      .select('must_have_keywords')
      .eq('job_id', job.id)
      .maybeSingle()
    const extraKeywords = Array.isArray(bp?.must_have_keywords)
      ? (bp!.must_have_keywords as string[])
      : []
    const analysisJob = extraKeywords.length
      ? { ...job, skills: [...new Set([...job.skills, ...extraKeywords])] }
      : job
    const { result, source } = await generateReadiness(analysisJob, cvText)
    const { data: saved, error } = await supabase
      .from('readiness_checks')
      .insert({
        user_id: session.user.id,
        job_id: job.id,
        score: result.score,
        summary: result.summary,
        tasks: result.tasks,
        missing_keywords: result.missingKeywords,
        source,
      })
      .select('created_at')
      .single()
    if (error) {
      console.error('runReadinessFn insert error:', error.message)
      return fail('ERROR', 'Could not save the readiness result. Try again.')
    }

    return {
      ok: true as const,
      result,
      source,
      createdAt: saved?.created_at ?? new Date().toISOString(),
    }
  })

export const runExecutionPlanFn = createServerFn({ method: 'POST' })
  .validator((data: { jobId: string }) => ({ jobId: String(data?.jobId ?? '') }))
  .handler(async ({ data }) => {
    if (!isSupabaseConfigured()) return fail('ERROR', 'Supabase is not configured.')
    const session = await loadSession()
    if (!session.user) return fail('AUTH', 'Sign in to build your execution plan.')
    if (session.plan !== 'pro') {
      return fail(
        'LIMIT',
        'The Step-by-Step Execution Plan is part of Pro ($10/month). Upgrade to unlock it.',
      )
    }
    const cvText = session.profile?.cvText ?? ''
    if (cvText.trim().length < 40) {
      return fail('CV_REQUIRED', 'Add your CV in Profile first — the plan is built from it.')
    }

    const supabase = getSupabaseServerClient()
    const job = await fetchJobById(supabase, data.jobId)
    if (!job) return fail('NOT_FOUND', 'That job could not be found.')

    const { data: existing } = await supabase
      .from('execution_plans')
      .select('plan, source, created_at')
      .eq('user_id', session.user.id)
      .eq('job_id', job.id)
      .maybeSingle()
    if (existing?.plan) {
      return {
        ok: true as const,
        plan: existing.plan as import('../lib/types').ExecutionPlan,
        source: (existing.source === 'ai' ? 'ai' : 'fallback') as 'ai' | 'fallback',
        createdAt: existing.created_at as string,
      }
    }

    const { data: bpRow } = await supabase
      .from('job_blueprints')
      .select('typical_profile, must_have_keywords, standout_signals, rejection_reasons')
      .eq('job_id', job.id)
      .maybeSingle()
    const blueprint = bpRow
      ? {
          typicalProfile: String(bpRow.typical_profile ?? ''),
          mustHaveKeywords: (bpRow.must_have_keywords as string[]) ?? [],
          standoutSignals: (bpRow.standout_signals as string[]) ?? [],
          rejectionReasons: (bpRow.rejection_reasons as string[]) ?? [],
        }
      : buildBlueprint(job)

    const { result, source } = await generateExecutionPlan(job, cvText, blueprint)
    const { error } = await supabase.from('execution_plans').upsert(
      {
        user_id: session.user.id,
        job_id: job.id,
        plan: result,
        source,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,job_id' },
    )
    if (error) console.error('runExecutionPlanFn upsert:', error.message)

    return {
      ok: true as const,
      plan: result,
      source,
      createdAt: new Date().toISOString(),
    }
  })

export const runOutreachFn = createServerFn({ method: 'POST' })
  .validator((data: { jobId: string; email: string }) => ({
    jobId: String(data?.jobId ?? ''),
    email: String(data?.email ?? ''),
  }))
  .handler(async ({ data }) => {
    if (!isSupabaseConfigured()) return fail('ERROR', 'Supabase is not configured.')
    const session = await loadSession()
    if (!session.user) return fail('AUTH', 'Sign in to draft an application message.')
    if (session.plan !== 'pro') {
      return fail(
        'LIMIT',
        '1-Click Apply to the hiring manager is part of Pro ($10/month). Upgrade to unlock it.',
      )
    }
    const supabase = getSupabaseServerClient()
    const job = await fetchJobById(supabase, data.jobId)
    if (!job) return fail('NOT_FOUND', 'That job could not be found.')
    const contact = job.recruiterContacts.find(
      (c) => c.email.toLowerCase() === data.email.toLowerCase(),
    )
    if (!contact) return fail('NOT_FOUND', 'That hiring manager contact is no longer listed.')
    const cvText = session.profile?.cvText ?? ''
    const { result, source } = await generateOutreach(job, cvText, {
      name: contact.name,
      title: contact.title,
    })
    return {
      ok: true as const,
      email: result,
      source,
      contact: { name: contact.name, email: contact.email },
    }
  })
