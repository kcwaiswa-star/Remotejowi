import { generateBlueprint } from '../lib/ai.server'
import { buildBlueprint } from '../lib/features'
import { findCompanyWebsite, researchBlueprintSources } from '../lib/search.server'
import { getSupabaseAdminClient } from '../lib/supabase.server'
import type { Job, JobBlueprint, SourceLink } from '../lib/types'

type BlueprintRow = {
  typical_profile: string | null
  must_have_keywords: unknown
  standout_signals: unknown
  rejection_reasons: unknown
  source_links: unknown
  website: string | null
}

function toStringArray(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
}

function toSourceLinks(v: unknown): SourceLink[] {
  if (!Array.isArray(v)) return []
  return v
    .map((x) => {
      if (!x || typeof x !== 'object') return null
      const o = x as Record<string, unknown>
      if (typeof o.url !== 'string' || typeof o.title !== 'string') return null
      return { title: o.title, url: o.url }
    })
    .filter((x): x is SourceLink => x !== null)
}

function mapRow(row: BlueprintRow): JobBlueprint {
  return {
    typicalProfile: String(row.typical_profile ?? ''),
    mustHaveKeywords: toStringArray(row.must_have_keywords),
    standoutSignals: toStringArray(row.standout_signals),
    rejectionReasons: toStringArray(row.rejection_reasons),
    sourceLinks: toSourceLinks(row.source_links),
    website: row.website || null,
  }
}

/**
 * Returns the shared, cached Winner Blueprint for a job. Generates it on first
 * view (AI + DuckDuckGo "Verify Sources" research) and stores it for everyone.
 */
export async function getOrCreateJobBlueprint(job: Job): Promise<JobBlueprint> {
  let admin: ReturnType<typeof getSupabaseAdminClient> | null = null
  try {
    admin = getSupabaseAdminClient()
    const { data } = await admin
      .from('job_blueprints')
      .select('typical_profile, must_have_keywords, standout_signals, rejection_reasons, source_links, website')
      .eq('job_id', job.id)
      .maybeSingle()
    if (data) return mapRow(data as BlueprintRow)

    const { result } = await generateBlueprint(job)
    const sourceLinks = await researchBlueprintSources(job).catch(() => [])
    const website =
      job.companyUrl || (await findCompanyWebsite(job.company).catch(() => null))
    const row = {
      job_id: job.id,
      typical_profile: result.typicalProfile,
      must_have_keywords: result.mustHaveKeywords,
      standout_signals: result.standoutSignals,
      rejection_reasons: result.rejectionReasons,
      source_links: sourceLinks,
      website,
    }
    // Ignore race conflicts: another request may have inserted the same job.
    await admin.from('job_blueprints').upsert(row, { onConflict: 'job_id' })
    return { ...result, sourceLinks, website }
  } catch (err) {
    console.error('getOrCreateJobBlueprint falling back to deterministic output:', err)
    return { ...buildBlueprint(job), sourceLinks: [], website: job.companyUrl || null }
  }
}
