import { createServerFn } from '@tanstack/react-start'
import { loadSession } from '../lib/session.server'
import { getSupabaseServerClient, isSupabaseConfigured } from '../lib/supabase.server'

/**
 * Demo checkout: there is no payment provider wired up in this build.
 * The RPC `activate_pro()` flips the signed-in user's own subscription to Pro.
 */
export const upgradeToProFn = createServerFn({ method: 'POST' }).handler(async () => {
  if (!isSupabaseConfigured()) {
    return { ok: false as const, message: 'Supabase is not configured.' }
  }
  const session = await loadSession()
  if (!session.user) {
    return { ok: false as const, message: 'Sign in to upgrade.' }
  }
  if (session.plan === 'pro') {
    return { ok: true as const, alreadyPro: true }
  }
  const supabase = getSupabaseServerClient()
  const { error } = await supabase.rpc('activate_pro')
  if (error) {
    console.error('upgradeToProFn error:', error.message)
    return {
      ok: false as const,
      message:
        "Could not upgrade your account. Make sure the activate_pro() SQL function from the migration exists.",
    }
  }
  return { ok: true as const, alreadyPro: false }
})
