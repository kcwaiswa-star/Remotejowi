import { createServerFn } from '@tanstack/react-start'
import { loadSession } from '../lib/session.server'
import { getSupabaseServerClient, isSupabaseConfigured } from '../lib/supabase.server'

export const saveProfileFn = createServerFn({ method: 'POST' })
  .validator(
    (data: {
      fullName?: string
      targetRole?: string
      experienceLevel?: string
      cvText?: string
      cvFilename?: string
    }) => ({
      fullName: String(data?.fullName ?? '').trim().slice(0, 120),
      targetRole: String(data?.targetRole ?? '').trim().slice(0, 120),
      experienceLevel:
        data?.experienceLevel === 'entry' || data?.experienceLevel === 'mid'
          ? data.experienceLevel
          : null,
      cvText: String(data?.cvText ?? '').slice(0, 30000),
      cvFilename: String(data?.cvFilename ?? '').trim().slice(0, 200) || null,
    }),
  )
  .handler(async ({ data }) => {
    if (!isSupabaseConfigured()) {
      return { ok: false as const, message: 'Supabase is not configured.' }
    }
    const session = await loadSession()
    if (!session.user) {
      return { ok: false as const, message: 'Sign in to save your profile.' }
    }
    const supabase = getSupabaseServerClient()
    const { error } = await supabase.from('profiles').upsert({
      id: session.user.id,
      email: session.user.email,
      full_name: data.fullName || null,
      target_role: data.targetRole || null,
      experience_level: data.experienceLevel,
      cv_text: data.cvText.trim() ? data.cvText : null,
      cv_filename: data.cvText.trim() ? data.cvFilename : null,
      updated_at: new Date().toISOString(),
    })
    if (error) {
      console.error('saveProfileFn error:', error.message)
      return { ok: false as const, message: 'Could not save your profile. Try again.' }
    }
    return { ok: true as const }
  })

export const extractCvFn = createServerFn({ method: 'POST' })
  .validator((data: { filename?: string; base64?: string }) => ({
    filename: String(data?.filename ?? 'cv.pdf').slice(0, 200),
    base64: String(data?.base64 ?? ''),
  }))
  .handler(async ({ data }) => {
    if (!data.base64) {
      return { ok: false as const, message: 'The file was empty.' }
    }
    // ~6MB of binary data in base64
    if (data.base64.length > 8_400_000) {
      return { ok: false as const, message: 'That PDF is too large. Please keep it under 6 MB.' }
    }

    try {
      const { extractText, getDocumentProxy } = await import('unpdf')
      const bytes = new Uint8Array(Buffer.from(data.base64, 'base64'))
      const pdf = await getDocumentProxy(bytes, { verbosity: 0 })
      const { text } = await extractText(pdf, { mergePages: true })
      const clean = String(text ?? '')
        .replace(/\u0000/g, '')
        .replace(/[ \t]+\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
      if (clean.replace(/\s/g, '').length < 40) {
        return {
          ok: false as const,
          message:
            "We couldn't read text from that PDF (it may be a scan or image). Paste your CV text instead.",
        }
      }
      return { ok: true as const, text: clean.slice(0, 30000), filename: data.filename }
    } catch (err) {
      console.error('extractCvFn error:', err)
      return {
        ok: false as const,
        message: "We couldn't read that PDF. Try another file, or paste the text instead.",
      }
    }
  })
