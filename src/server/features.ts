import { createServerFn } from '@tanstack/react-start'
import {
  generateApplyKit,
  generateBlueprint,
  generateReadiness,
} from '../lib/ai.server'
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

    if (session.plan === 'free') {
      const { count, error } = await supabase
        .from('readiness_checks')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', session.user.id)
        .gte('created_at', monthStartIso())
      if (error) return fail('ERROR', 'Could not check your usage. Try again.')
      if ((count ?? 0) >= FREE_LIMITS.readinessPerMonth) {
        return fail(
          'LIMIT',
          `You've used all ${FREE_LIMITS.readinessPerMonth} free Readiness Checks this month. Upgrade to Pro for unlimited checks.`,
        )
      }
    }

    const { result, source } = await generateReadiness(job, cvText)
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

export const runApplyKitFn = createServerFn({ method: 'POST' })
  .validator((data: { jobId: string }) => ({ jobId: String(data?.jobId ?? '') }))
  .handler(async ({ data }) => {
    if (!isSupabaseConfigured()) return fail('ERROR', 'Supabase is not configured.')
    const session = await loadSession()
    if (!session.user) return fail('AUTH', 'Sign in to generate an Apply Kit.')
    const cvText = session.profile?.cvText ?? ''
    if (cvText.trim().length < 40) {
      return fail('CV_REQUIRED', 'Add your CV in Profile first — the Apply Kit only uses facts from your CV.')
    }

    const supabase = getSupabaseServerClient()
    const job = await fetchJobById(supabase, data.jobId)
    if (!job) return fail('NOT_FOUND', 'That job could not be found.')

    if (session.plan === 'free') {
      const { count, error } = await supabase
        .from('apply_kits')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', session.user.id)
      if (error) return fail('ERROR', 'Could not check your usage. Try again.')
      if ((count ?? 0) >= FREE_LIMITS.applyKitsTotal) {
        return fail(
          'LIMIT',
          `Your free Apply Kit has been used. Upgrade to Pro for unlimited Apply Kits.`,
        )
      }
    }

    const { result, source } = await generateApplyKit(job, cvText)
    const { data: saved, error } = await supabase
      .from('apply_kits')
      .insert({
        user_id: session.user.id,
        job_id: job.id,
        answers: result.answers,
        cover_letter: result.coverLetter,
        source,
      })
      .select('created_at')
      .single()
    if (error) {
      console.error('runApplyKitFn insert error:', error.message)
      return fail('ERROR', 'Could not save the Apply Kit. Try again.')
    }

    return {
      ok: true as const,
      result,
      source,
      createdAt: saved?.created_at ?? new Date().toISOString(),
    }
  })

export const runBlueprintFn = createServerFn({ method: 'POST' })
  .validator((data: { jobId: string }) => ({ jobId: String(data?.jobId ?? '') }))
  .handler(async ({ data }) => {
    if (!isSupabaseConfigured()) return fail('ERROR', 'Supabase is not configured.')
    const session = await loadSession()
    if (!session.user) return fail('AUTH', 'Sign in to see the Winner Blueprint.')

    const supabase = getSupabaseServerClient()
    const job = await fetchJobById(supabase, data.jobId)
    if (!job) return fail('NOT_FOUND', 'That job could not be found.')

    const { result, source } = await generateBlueprint(job)
    const { error } = await supabase.from('winner_blueprints').insert({
      user_id: session.user.id,
      job_id: job.id,
      typical_profile: result.typicalProfile,
      must_have_keywords: result.mustHaveKeywords,
      standout_signals: result.standoutSignals,
      rejection_reasons: result.rejectionReasons,
      source,
    })
    if (error) {
      console.error('runBlueprintFn insert error:', error.message)
      return fail('ERROR', 'Could not save the Winner Blueprint. Try again.')
    }

    const isPro = session.plan === 'pro'
    const blueprint: WinnerBlueprint = {
      ...result,
      contactsLocked: !isPro,
      contacts: isPro ? job.recruiterContacts : [],
    }
    return { ok: true as const, blueprint, source }
  })
