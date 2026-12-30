import { buildApplyKit, buildBlueprint, buildExecutionPlan, buildOutreach, buildReadiness } from './features'
import type {
  ApplyKitAnswer,
  ApplyKitResult,
  BlueprintResult,
  Job,
  OutreachEmail,
  ReadinessResult,
  ReadinessTask,
} from './types'

import OpenAI from 'openai'

type Source = 'ai' | 'fallback'
type Task = 'readiness' | 'kit' | 'blueprint' | 'outreach' | 'execution'

type ProviderDef = {
  name: 'gemini' | 'groq' | 'openrouter'
  apiKey?: string
  baseURL: string
  model: string
}

function getProviders(): ProviderDef[] {
  return [
    {
      name: 'gemini',
      apiKey: (process.env.GEMINI_API_KEY || '').trim() || undefined,
      baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai/',
      model: (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim(),
    },
    {
      name: 'groq',
      apiKey: (process.env.GROQ_API_KEY || '').trim() || undefined,
      baseURL: 'https://api.groq.com/openai/v1',
      model: (process.env.GROQ_MODEL || 'openai/gpt-oss-120b').trim(),
    },
    {
      name: 'openrouter',
      apiKey: (process.env.OPENROUTER_API_KEY || '').trim() || undefined,
      baseURL: 'https://openrouter.ai/api/v1',
      model: (process.env.OPENROUTER_MODEL || 'openrouter/free').trim(),
    },
  ]
}

/** Per-task provider order (free-tier failover). */
const TASK_ORDER: Record<Task, Array<ProviderDef['name']>> = {
  readiness: ['groq', 'gemini', 'openrouter'],
  kit: ['gemini', 'groq', 'openrouter'],
  blueprint: ['gemini', 'groq', 'openrouter'],
  outreach: ['gemini', 'groq', 'openrouter'],
  execution: ['gemini', 'groq', 'openrouter'],
}

const clientCache = new Map<string, OpenAI>()

function clientFor(provider: ProviderDef): OpenAI {
  const cacheKey = provider.name
  const cached = clientCache.get(cacheKey)
  if (cached) return cached
  const client = new OpenAI({
    apiKey: provider.apiKey!,
    baseURL: provider.baseURL,
    timeout: 45_000,
    maxRetries: 0,
    defaultHeaders:
      provider.name === 'openrouter'
        ? { 'HTTP-Referer': 'https://remotejowi.vercel.app', 'X-Title': 'Remotejowi' }
        : undefined,
  })
  clientCache.set(cacheKey, client)
  return client
}

function stripFences(text: string): string {
  const t = text.trim()
  const fenced = t.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i)
  return fenced ? fenced[1].trim() : t
}

async function chatJson<T>(system: string, user: string, task: Task): Promise<T | null> {
  const providers = getProviders()
  for (const name of TASK_ORDER[task] || ['gemini', 'groq', 'openrouter']) {
    const provider = providers.find((p) => p.name === name && p.apiKey)
    if (!provider) continue
    try {
      const client = clientFor(provider)
      const base = {
        model: provider.model,
        temperature: 0.3,
        max_tokens: 1800,
        messages: [
          { role: 'system' as const, content: system },
          { role: 'user' as const, content: user },
        ],
      }
      let completion
      try {
        completion = await client.chat.completions.create({
          ...base,
          response_format: { type: 'json_object' },
        })
      } catch (err: any) {
        const msg = String(err?.message || err)
        if (/response_format|json_object|unsupported/i.test(msg)) {
          completion = await client.chat.completions.create(base)
        } else {
          throw err
        }
      }
      const content = completion.choices?.[0]?.message?.content
      if (!content) throw new Error('empty completion')
      return JSON.parse(stripFences(content)) as T
    } catch (err: any) {
      console.warn(`[ai] ${task} via ${provider.name} failed (${err?.status || err?.message || 'error'}), switching...`)
    }
  }
  return null
}

function makeAsk(task: Task) {
  return <T>(system: string, user: string) => chatJson<T>(system, user, task)
}

function jobContext(job: Job): string {
  return JSON.stringify(
    {
      title: job.title,
      company: job.company,
      companyAbout: job.companyAbout,
      level: job.level,
      location: job.location,
      description: job.description,
      responsibilities: job.responsibilities,
      requirements: job.requirements,
      skills: job.skills,
    },
    null,
    2,
  )
}

function cvContext(cvText: string): string {
  return cvText.slice(0, 7000)
}

export function hasAI(): boolean {
  return getProviders().some((p) => Boolean(p.apiKey))
}

function clampScore(value: unknown, fallback: number): number {
  const num = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(num)) return fallback
  return Math.max(0, Math.min(100, Math.round(num)))
}

function stringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return value
    .filter((v) => typeof v === 'string')
    .map((v) => v.trim())
    .filter(Boolean)
}

function nonEmptyString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null
}

function fitBoosts(score: number, tasks: ReadinessTask[]): ReadinessTask[] {
  const room = Math.max(0, 100 - score)
  const total = tasks.reduce((sum, t) => sum + t.boost, 0)
  if (total <= room) return tasks
  const scale = room / total
  let remaining = room
  const out: ReadinessTask[] = []
  for (const t of tasks) {
    if (remaining <= 0) break
    const boost = Math.max(1, Math.min(Math.round(t.boost * scale), remaining))
    out.push({ ...t, boost })
    remaining -= boost
  }
  return out
}

export async function generateReadiness(
  job: Job,
  cvText: string,
): Promise<{ result: ReadinessResult; source: Source }> {
  const ask = makeAsk('readiness')
  const fallback = buildReadiness(job, cvText)
  const ai = await ask<{
    score?: unknown
    summary?: unknown
    tasks?: unknown
    missingKeywords?: unknown
  }>(
    `You are an expert ATS CV reviewer and career coach for entry- and mid-level remote job seekers.
Review the candidate's CV against the specific job and return ONLY valid JSON with this shape:
{
  "score": number (0-100),
  "summary": string (2 sentences, direct and encouraging),
  "missingKeywords": string[] (job skills that genuinely do not appear in the CV),
  "tasks": [ { "title": string (under 60 chars), "detail": string (1-2 sentences, concrete and finishable), "boost": number (1-10) } ]
}
Rules:
- 3 to 5 tasks, each something the candidate can finish today. Never suggest lying or inventing experience.
- "score" must reflect keyword coverage plus evidence quality (projects, metrics, links, structure).
- Never claim the candidate has skills, employers, degrees or metrics that are not in the CV.
- Return at most 8 missing keywords.`,
    `JOB:\n${jobContext(job)}\n\nCANDIDATE CV:\n${cvContext(cvText)}\n\nReturn JSON only.`,
  )

  if (!ai) return { result: fallback, source: 'fallback' }

  let tasks: ReadinessTask[] = Array.isArray(ai.tasks)
    ? (ai.tasks as unknown[])
        .map((raw) => {
          if (!raw || typeof raw !== 'object') return null
          const t = raw as { title?: unknown; detail?: unknown; boost?: unknown }
          const title = nonEmptyString(t.title)
          const detail = nonEmptyString(t.detail)
          if (!title || !detail) return null
          const b = typeof t.boost === 'number' ? Math.round(t.boost) : 4
          return { title, detail, boost: Math.max(1, Math.min(10, b)) }
        })
        .filter((t): t is ReadinessTask => t !== null)
        .slice(0, 5)
    : []
  if (tasks.length === 0) tasks = fallback.tasks

  let score = clampScore(ai.score, fallback.score)
  score = Math.min(score, 95)
  tasks = fitBoosts(score, tasks)
  if (tasks.length === 0) {
    tasks = fitBoosts(score, fallback.tasks)
  }

  const missing = stringArray(ai.missingKeywords).slice(0, 8)
  const result: ReadinessResult = {
    score,
    summary: nonEmptyString(ai.summary) ?? fallback.summary,
    tasks,
    missingKeywords: missing.length ? missing : fallback.missingKeywords,
  }
  return { result, source: 'ai' }
}

export async function generateApplyKit(
  job: Job,
  cvText: string,
): Promise<{ result: ApplyKitResult; source: Source }> {
  const ask = makeAsk('kit')
  const fallback = buildApplyKit(job, cvText)
  const ai = await ask<{
    answers?: unknown
    coverLetter?: unknown
  }>(
    `You write concise, honest ATS application answers for entry- and mid-level remote job seekers.
Ground every claim STRICTLY in the candidate's CV. Never invent employers, schools, dates, metrics, or skills.
Return ONLY valid JSON with this shape:
{
  "answers": [ { "question": string, "answer": string } ],
  "coverLetter": string
}
Rules:
- Return exactly ${fallback.answers.length} answers, in the same order as the questions given.
- Each answer is 3-5 sentences, specific to this job and company, and quotes or paraphrases only facts present in the CV.
- No clichés like "I am passionate about". No placeholders.
- coverLetter is 180-260 words, addressed "Dear Hiring Team,", with a simple sign-off using the candidate's name and email only if present in the CV.`,
    `JOB:\n${jobContext(job)}\n\nQUESTIONS (answer in this order):\n${fallback.answers.map((a, i) => `${i + 1}. ${a.question}`).join('\n')}\n\nCANDIDATE CV:\n${cvContext(cvText)}\n\nReturn JSON only.`,
  )

  if (!ai) return { result: fallback, source: 'fallback' }

  const rawAnswers = Array.isArray(ai.answers) ? (ai.answers as unknown[]) : []
  const answers: ApplyKitAnswer[] = fallback.answers.map((fb, index) => {
    const raw = rawAnswers[index]
    const candidate =
      raw && typeof raw === 'object'
        ? nonEmptyString((raw as { answer?: unknown }).answer)
        : typeof raw === 'string'
          ? raw
          : null
    return {
      question: fb.question,
      answer: candidate && candidate.length >= 40 ? candidate : fb.answer,
    }
  })

  const coverLetter =
    nonEmptyString(ai.coverLetter) && (ai.coverLetter as string).length >= 150
      ? (ai.coverLetter as string).trim()
      : fallback.coverLetter

  return { result: { answers, coverLetter }, source: 'ai' }
}

export async function generateBlueprint(
  job: Job,
): Promise<{ result: BlueprintResult; source: Source }> {
  const ask = makeAsk('blueprint')
  const fallback = buildBlueprint(job)
  const ai = await ask<{
    typicalProfile?: unknown
    mustHaveKeywords?: unknown
    standoutSignals?: unknown
    rejectionReasons?: unknown
  }>(
    `You are a career coach who knows how remote hiring teams screen entry- and mid-level candidates.
Based only on the job posting, return ONLY valid JSON:
{
  "typicalProfile": string (2-3 sentences describing the profile of winning applicants),
  "mustHaveKeywords": string[] (5-8 ATS keywords from the job),
  "standoutSignals": string[] (4-5 concrete things that make an application stand out),
  "rejectionReasons": string[] (4-5 realistic reasons this kind of application gets rejected)
}
Do not invent salary or company facts. Never include email addresses.`,
    `JOB:\n${jobContext(job)}\n\nReturn JSON only.`,
  )

  if (!ai) return { result: fallback, source: 'fallback' }

  const must = stringArray(ai.mustHaveKeywords)
  const result: BlueprintResult = {
    typicalProfile: nonEmptyString(ai.typicalProfile) ?? fallback.typicalProfile,
    mustHaveKeywords: must.length ? must.slice(0, 10) : fallback.mustHaveKeywords,
    standoutSignals: stringArray(ai.standoutSignals).slice(0, 6).length
      ? stringArray(ai.standoutSignals).slice(0, 6)
      : fallback.standoutSignals,
    rejectionReasons: stringArray(ai.rejectionReasons).slice(0, 6).length
      ? stringArray(ai.rejectionReasons).slice(0, 6)
      : fallback.rejectionReasons,
  }
  return { result, source: 'ai' }
}

export async function generateOutreach(
  job: Job,
  cvText: string,
  contact: { name: string; title: string },
): Promise<{ result: OutreachEmail; source: Source }> {
  const ask = makeAsk('outreach')
  const fallback = buildOutreach(job, cvText, contact)
  const ai = await ask<{ subject?: unknown; body?: unknown }>(
    `You write short, specific cold emails to recruiters and hiring managers for entry- and mid-level remote roles.
Ground every claim strictly in the candidate's CV — never invent employers, metrics, or skills.
Return ONLY valid JSON: {"subject": string, "body": string}
Rules:
- subject: 4-8 words, specific to the role and company. No emojis, no clichés.
- body: 90-140 words, addressed to the recruiter by first name, names the role, cites one concrete fact from the CV, makes one clear ask (a short chat), and signs with the candidate's name only if present in the CV.
- Plain text, no links, no placeholders.`,
    `JOB:\n${jobContext(job)}\n\nCONTACT: ${contact.name} — ${contact.title}\n\nCANDIDATE CV:\n${cvContext(cvText)}\n\nReturn JSON only.`,
  )
  if (!ai) return { result: fallback, source: 'fallback' }
  const subject = nonEmptyString(ai.subject)
  const body = nonEmptyString(ai.body)
  return {
    result: {
      subject: subject && subject.length <= 120 ? subject : fallback.subject,
      body: body && body.length >= 120 ? body : fallback.body,
    },
    source: 'ai',
  }
}


export async function generateExecutionPlan(
  job: Job,
  cvText: string,
  blueprint: BlueprintResult,
): Promise<{ result: import('./types').ExecutionPlan; source: Source }> {
  const fallback = buildExecutionPlan(job, cvText, blueprint)
  const ask = makeAsk('execution')
  const ai = await ask<{
    summary?: unknown
    steps?: unknown
    miniProject?: unknown
    bulletRewrites?: unknown
    gapFixes?: unknown
  }>(
    `You are a career coach building a concrete execution plan for an entry/mid-level candidate to become a top applicant for one specific role.
Use ONLY facts from the CV; never invent employers, degrees, or metrics the candidate already has.
Return ONLY valid JSON with this shape:
{
  "summary": string,
  "steps": [{"title": string, "detail": string, "effort": string}],
  "miniProject": {"title": string, "description": string, "deliverables": string[]},
  "bulletRewrites": [{"before": string, "after": string}],
  "gapFixes": [{"gap": string, "fix": string}]
}
Rules: 4-6 ordered steps (fastest gap-closing first, each effort like "45 min" or "2 hours"), exactly one mini-project with 2-4 deliverables, 2-4 CV bullet rewrites quoting existing CV lines as "before", and one fix per missing gap.`,
    `JOB:\n${jobContext(job)}\n\nWINNER BLUEPRINT:\n${JSON.stringify(blueprint, null, 2)}\n\nCANDIDATE CV:\n${cvContext(cvText)}\n\nReturn JSON only.`,
  )
  if (!ai) return { result: fallback, source: 'fallback' }

  const str = (v: unknown, fb: string) => (typeof v === 'string' && v.trim() ? v.trim() : fb)
  const arr = (v: unknown) => (Array.isArray(v) ? v : [])
  const steps = arr(ai.steps)
    .map((x) => {
      const s = (x || {}) as Record<string, unknown>
      const title = str(s.title, '')
      const detail = str(s.detail, '')
      if (!title || !detail) return null
      return { title, detail, effort: str(s.effort, '30 min') }
    })
    .filter(Boolean) as import('./types').ExecutionPlan['steps']
  const mp = (ai.miniProject || {}) as Record<string, unknown>
  const bulletRewrites = arr(ai.bulletRewrites)
    .map((x) => {
      const s = (x || {}) as Record<string, unknown>
      const before = str(s.before, '')
      const after = str(s.after, '')
      return before && after ? { before, after } : null
    })
    .filter(Boolean) as import('./types').ExecutionPlan['bulletRewrites']
  const gapFixes = arr(ai.gapFixes)
    .map((x) => {
      const s = (x || {}) as Record<string, unknown>
      const gap = str(s.gap, '')
      const fix = str(s.fix, '')
      return gap && fix ? { gap, fix } : null
    })
    .filter(Boolean) as import('./types').ExecutionPlan['gapFixes']

  const result: import('./types').ExecutionPlan = {
    summary: str(ai.summary, fallback.summary),
    steps: steps.length ? steps : fallback.steps,
    miniProject: {
      title: str(mp.title, fallback.miniProject.title),
      description: str(mp.description, fallback.miniProject.description),
      deliverables: Array.isArray(mp.deliverables)
        ? (mp.deliverables as unknown[]).filter((d): d is string => typeof d === 'string')
        : fallback.miniProject.deliverables,
    },
    bulletRewrites: bulletRewrites.length ? bulletRewrites : fallback.bulletRewrites,
    gapFixes: gapFixes.length ? gapFixes : fallback.gapFixes,
  }
  return { result, source: 'ai' }
}
