import { getCookies, setCookie } from '@tanstack/react-start/server'
import { createServerClient } from '@supabase/ssr'

export function isSupabaseConfigured(): boolean {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY)
}

export function getSupabaseServerClient() {
  const url = process.env.SUPABASE_URL
  const anonKey = process.env.SUPABASE_ANON_KEY
  if (!url || !anonKey) {
    throw new Error(
      'Supabase is not configured. Set SUPABASE_URL and SUPABASE_ANON_KEY in your environment.',
    )
  }

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        const cookies = getCookies() ?? {}
        return Object.entries(cookies).map(([name, value]) => ({
          name,
          value: typeof value === 'string' ? value : '',
        }))
      },
      setAll(cookiesToSet) {
        for (const { name, value, options } of cookiesToSet) {
          try {
            setCookie(name, value, options)
          } catch (err) {
            // During SSR, response headers may already be flushed. The session
            // refresh still happens on the next server-function call.
            console.error('Could not set Supabase cookie:', name, err)
          }
        }
      },
    },
  })
}
