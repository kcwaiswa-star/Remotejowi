import { createServerFn } from '@tanstack/react-start'
import { getRequestUrl } from '@tanstack/react-start/server'
import { loadSession } from '../lib/session.server'
import { getSupabaseServerClient, isSupabaseConfigured } from '../lib/supabase.server'
import type { Session } from '../lib/types'

const NOT_CONFIGURED =
  'Supabase is not configured. Add SUPABASE_URL and SUPABASE_ANON_KEY to your environment, then restart the app.'

export const getSessionFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<Session> => {
    return await loadSession()
  },
)

export const loginFn = createServerFn({ method: 'POST' })
  .validator((data: { email: string; password: string }) => ({
    email: String(data?.email ?? '').trim().toLowerCase(),
    password: String(data?.password ?? ''),
  }))
  .handler(async ({ data }) => {
    if (!isSupabaseConfigured()) {
      return { ok: false as const, message: NOT_CONFIGURED }
    }
    if (!data.email || !data.password) {
      return { ok: false as const, message: 'Enter your email and password.' }
    }
    const supabase = getSupabaseServerClient()
    const { error } = await supabase.auth.signInWithPassword({
      email: data.email,
      password: data.password,
    })
    if (error) {
      return { ok: false as const, message: error.message }
    }
    return { ok: true as const }
  })

export const signupFn = createServerFn({ method: 'POST' })
  .validator((data: { email: string; password: string; fullName?: string }) => ({
    email: String(data?.email ?? '').trim().toLowerCase(),
    password: String(data?.password ?? ''),
    fullName: String(data?.fullName ?? '').trim(),
  }))
  .handler(async ({ data }) => {
    if (!isSupabaseConfigured()) {
      return { ok: false as const, message: NOT_CONFIGURED }
    }
    if (!data.email || !data.password) {
      return { ok: false as const, message: 'Enter your email and password.' }
    }
    if (data.password.length < 8) {
      return { ok: false as const, message: 'Password must be at least 8 characters.' }
    }

    const origin = getRequestUrl().origin
    const supabase = getSupabaseServerClient()
    const { data: result, error } = await supabase.auth.signUp({
      email: data.email,
      password: data.password,
      options: {
        data: { full_name: data.fullName || undefined },
        emailRedirectTo: `${origin}/auth/callback?next=/profile`,
      },
    })
    if (error) {
      return { ok: false as const, message: error.message }
    }
    const needsConfirmation = !result.session
    return { ok: true as const, needsConfirmation }
  })

export const googleSignInFn = createServerFn({ method: 'POST' }).handler(async () => {
  if (!isSupabaseConfigured()) {
    return { ok: false as const, message: NOT_CONFIGURED }
  }
  const origin = getRequestUrl().origin
  const supabase = getSupabaseServerClient()
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${origin}/auth/callback?next=/jobs`,
      skipBrowserRedirect: true,
    },
  })
  if (error || !data?.url) {
    return {
      ok: false as const,
      message: error?.message ?? 'Could not start Google sign-in.',
    }
  }
  return { ok: true as const, url: data.url }
})

export const exchangeCodeFn = createServerFn({ method: 'POST' })
  .validator((data: { code: string }) => ({ code: String(data?.code ?? '') }))
  .handler(async ({ data }) => {
    if (!isSupabaseConfigured() || !data.code) {
      return { ok: false as const, message: 'This sign-in link is invalid or has expired.' }
    }
    const supabase = getSupabaseServerClient()
    const { error } = await supabase.auth.exchangeCodeForSession(data.code)
    if (error) {
      return { ok: false as const, message: error.message }
    }
    return { ok: true as const }
  })

export const logoutFn = createServerFn({ method: 'POST' }).handler(async () => {
  if (!isSupabaseConfigured()) return { ok: true as const }
  const supabase = getSupabaseServerClient()
  await supabase.auth.signOut()
  return { ok: true as const }
})
