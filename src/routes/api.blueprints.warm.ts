import { createFileRoute } from '@tanstack/react-router'
import { getSupabaseAdminClient } from '../lib/supabase.server'
import { getOrCreateJobBlueprint } from '../server/blueprints'
import { mapJobRow } from '../server/helpers'

async function handle(request: Request): Promise<Response> {
  const auth = request.headers.get('authorization') || ''
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || ''
  if (!serviceKey || auth !== `Bearer ${serviceKey}`) {
    return Response.json({ ok: false, message: 'Unauthorized' }, { status: 401 })
  }
  const url = new URL(request.url)
  const limit = Math.min(12, Math.max(1, Number(url.searchParams.get('limit') || 4) || 4))
  const admin = getSupabaseAdminClient()
  const [{ data: bpRows }, { data: jobRows }] = await Promise.all([
    admin.from('job_blueprints').select('job_id'),
    admin.from('jobs').select('*').order('posted_at', { ascending: false }).limit(500),
  ])
  const have = new Set((bpRows ?? []).map((r) => String((r as Record<string, unknown>).job_id)))
  const pending = (jobRows ?? [])
    .filter((r) => !have.has(String((r as Record<string, unknown>).id)))
    .slice(0, limit)

  const results: Array<Record<string, unknown>> = []
  for (const row of pending) {
    try {
      const blueprint = await getOrCreateJobBlueprint(
        mapJobRow(row as Record<string, unknown>),
      )
      results.push({
        jobId: (row as Record<string, unknown>).id,
        sources: blueprint.sourceLinks.length,
        website: Boolean(blueprint.website),
      })
    } catch (err: any) {
      results.push({ jobId: (row as Record<string, unknown>).id, error: err?.message || 'failed' })
    }
  }

  return Response.json({
    ok: true,
    processed: results.length,
    remaining: Math.max(0, (jobRows ?? []).length - have.size - results.length),
    results,
  })
}

export const Route = createFileRoute('/api/blueprints/warm')({
  server: {
    handlers: {
      POST: async ({ request }) => handle(request),
    },
  },
})
