import type { SupabaseClient } from '@supabase/supabase-js'
import type {
  ApplyKitResult,
  Failure,
  Job,
  JobLevel,
  LimitErrorCode,
  ReadinessResult,
  RecruiterContact,
  WinnerBlueprint,
} from '../lib/types'

export function fail(code: LimitErrorCode, message: string): Failure {
  return { ok: false, code, message }
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value.filter((v): v is string => typeof v === 'string')
}

function toContacts(value: unknown): RecruiterContact[] {
  if (!Array.isArray(value)) return []
  return value
    .map((raw) => {
      if (!raw || typeof raw !== 'object') return null
      const c = raw as Record<string, unknown>
      if (typeof c.name !== 'string' || typeof c.email !== 'string') return null
      return {
        name: c.name,
        title: typeof c.title === 'string' ? c.title : 'Recruiter',
        email: c.email,
        ...(typeof c.linkedin === 'string' ? { linkedin: c.linkedin } : {}),
      }
    })
    .filter((c): c is RecruiterContact => c !== null)
}

export function mapJobRow(row: Record<string, unknown>): Job {
  return {
    id: String(row.id),
    title: String(row.title ?? ''),
    company: String(row.company ?? ''),
    companyAbout: typeof row.company_about === 'string' ? row.company_about : null,
    location: typeof row.location === 'string' && row.location ? row.location : 'Remote',
    level: (row.level === 'mid' ? 'mid' : 'entry') as JobLevel,
    salary: typeof row.salary === 'string' ? row.salary : null,
    employmentType: typeof row.employment_type === 'string' ? row.employment_type : null,
    postedAt: typeof row.posted_at === 'string' ? row.posted_at : null,
    description: String(row.description ?? ''),
    responsibilities: toStringArray(row.responsibilities),
    requirements: toStringArray(row.requirements),
    skills: toStringArray(row.skills),
    recruiterContacts: toContacts(row.recruiter_contacts),
    applyUrl: typeof row.apply_url === 'string' && row.apply_url ? row.apply_url : null,
    source: typeof row.source === 'string' && row.source ? row.source : null,
    locationScope: typeof row.location_scope === 'string' ? row.location_scope : null,
    companyUrl: typeof row.company_url === 'string' ? row.company_url : null,
  }
}

export async function fetchJobById(
  supabase: SupabaseClient,
  jobId: string,
): Promise<Job | null> {
  const { data, error } = await supabase
    .from('jobs')
    .select('*')
    .eq('id', jobId)
    .maybeSingle()
  if (error) {
    console.error('fetchJobById error:', error.message)
    return null
  }
  return data ? mapJobRow(data as Record<string, unknown>) : null
}

export function mapJobBlueprintRow(row: Record<string, unknown>): import('../lib/types').JobBlueprint {
  const arr = (v: unknown): string[] =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  const links = Array.isArray(row.source_links)
    ? (row.source_links as Array<Record<string, unknown>>)
        .map((l) =>
          l && typeof l.url === 'string' && typeof l.title === 'string'
            ? { title: l.title, url: l.url }
            : null,
        )
        .filter((l): l is { title: string; url: string } => l !== null)
    : []
  return {
    typicalProfile: String(row.typical_profile ?? ''),
    mustHaveKeywords: arr(row.must_have_keywords),
    standoutSignals: arr(row.standout_signals),
    rejectionReasons: arr(row.rejection_reasons),
    sourceLinks: links,
    website: typeof row.website === 'string' ? row.website : null,
  }
}

export function mapReadinessRow(row: Record<string, unknown>): ReadinessResult {
  return {
    score: Number(row.score ?? 0),
    summary: String(row.summary ?? ''),
    tasks: Array.isArray(row.tasks) ? (row.tasks as ReadinessResult['tasks']) : [],
    missingKeywords: toStringArray(row.missing_keywords),
  }
}

export function mapApplyKitRow(row: Record<string, unknown>): ApplyKitResult {
  return {
    answers: Array.isArray(row.answers) ? (row.answers as ApplyKitResult['answers']) : [],
    coverLetter: String(row.cover_letter ?? ''),
  }
}

export function mapBlueprintRow(
  row: Record<string, unknown>,
  contacts: RecruiterContact[],
  contactsLocked: boolean,
): WinnerBlueprint {
  return {
    typicalProfile: String(row.typical_profile ?? ''),
    mustHaveKeywords: toStringArray(row.must_have_keywords),
    standoutSignals: toStringArray(row.standout_signals),
    rejectionReasons: toStringArray(row.rejection_reasons),
    contactsLocked,
    contacts,
    sourceLinks: [],
    website: null,
  }
}
