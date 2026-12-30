import type { JobLevel, Plan, Profile, Session } from './types'
import { getSupabaseServerClient, isSupabaseConfigured } from './supabase.server'

export const EMPTY_SESSION: Session = {
  user: null,
  plan: 'free',
  profile: null,
  configured: false,
}

type ProfileRow = {
  id: string
  email: string | null
  full_name: string | null
  cv_text: string | null
  cv_filename: string | null
  target_role: string | null
  experience_level: string | null
}

function mapProfile(row: ProfileRow, fallbackEmail: string): Profile {
  return {
    id: row.id,
    email: row.email ?? fallbackEmail,
    fullName: row.full_name,
    cvText: row.cv_text,
    cvFilename: row.cv_filename,
    targetRole: row.target_role,
    experienceLevel:
      row.experience_level === 'entry' || row.experience_level === 'mid'
        ? (row.experience_level as JobLevel)
        : null,
  }
}

/**
 * Reads the signed-in user, profile and plan from Supabase (cookies).
 * Never throws: the UI should not crash when env vars are missing.
 */
export async function loadSession(): Promise<Session> {
  if (!isSupabaseConfigured()) {
    return { ...EMPTY_SESSION, configured: false }
  }

  try {
    const supabase = getSupabaseServerClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user || !user.email) {
      return { user: null, plan: 'free', profile: null, configured: true }
    }

    const [{ data: profileRow }, { data: subRow }] = await Promise.all([
      supabase
        .from('profiles')
        .select('id, email, full_name, cv_text, cv_filename, target_role, experience_level')
        .eq('id', user.id)
        .maybeSingle(),
      supabase
        .from('subscriptions')
        .select('plan, status')
        .eq('user_id', user.id)
        .maybeSingle(),
    ])

    let row = profileRow as ProfileRow | null
    if (!row) {
      // Self-heal accounts created before the DB trigger existed.
      const { data: inserted } = await supabase
        .from('profiles')
        .insert({
          id: user.id,
          email: user.email,
          full_name:
            typeof user.user_metadata?.full_name === 'string'
              ? user.user_metadata.full_name
              : typeof user.user_metadata?.name === 'string'
                ? user.user_metadata.name
                : '',
        })
        .select('id, email, full_name, cv_text, cv_filename, target_role, experience_level')
        .maybeSingle()
      row = inserted as ProfileRow | null
    }

    const plan: Plan =
      subRow?.plan === 'pro' && subRow?.status === 'active' ? 'pro' : 'free'

    return {
      user: { id: user.id, email: user.email },
      plan,
      profile: row ? mapProfile(row, user.email) : null,
      configured: true,
    }
  } catch (err) {
    console.error('loadSession failed:', err)
    return { user: null, plan: 'free', profile: null, configured: true }
  }
}
