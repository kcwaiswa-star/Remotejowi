import { buildApplyKit, buildBlueprint, buildOutreach, buildReadiness } from './features'
import type {
  ApplyKitAnswer,
  ApplyKitResult,
  BlueprintResult,
  Job,
  OutreachEmail,
  ReadinessResult,
  ReadinessTask,
} from './types'

type Source = 'ai' | 'fallback'

type Provider = {
  baseUrl: string
  apiKey: string
  model: string
  label: string
}

function getProvider(): Provider | null {
  const explicitBase = (process.env.AI_BASE_URL || '').trim().replace(/\/+$/, '')
  const explicitModel = (process.env.AI_MODEL || '').trim()

  const openaiKey = (process.env.OPENAI_API_KEY || '').trim()
  if (openaiKey) {
    return {
      baseUrl: explicitBase || 'https://api.openai.com/v1',
      apiKey: openaiKey,
      model: explicitModel || process.env.OPENAI_MODEL?.trim() || 'gpt-4o-mini',
      label: 'openai',
    }
  }

  const deepinfraKey = (process.env.DEEPINFRA_API_KEY || '').trim()
  if (deepinfraKey) {
    return {
      baseUrl: explicitBase || 'https://api.deepinfra.com/v1/openai',
      apiKey: deepinfraKey,
      model: explicitModel || 'openai/gpt-oss-120b',
      label: 'deepinfra',
    }
  }

  return null
}

async function requestJson<T>(
  provider: Provider,
  system: string,
  user: string,
  useJsonMode: boolean,
): Promise<{ ok: true; value: T } | { ok: false; status: number; detail: string }> {
  const body: Record<string, unknown> = {
    model: provider.model,
    temperature: 0.3,
    max_tokens: 3000,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
  }
  if (useJsonMode) body.response_format = { type: 'json_object' }
  // gpt-oss models accept reasoning effort; "low" keeps short structured tasks
  // fast and cheap.
  if (/gpt-oss/i.test(provider.model)) body.reasoning_effort = 'low'

  const res = await fetch(`${provider.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${provider.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(60_000),
  })

  if (!res.ok) {
    const detail = (await res.text()).slice(0, 400)
    return { ok: false, status: res.status, detail }
  }

  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>
  }
  const content = json.choices?.[0]?.message?.content
  if (!content) return { ok: false, status: 200, detail: 'empty completion' }
  try {
    return { ok: true, value: JSON.parse(content) as T }
  } catch (err) {
    return { ok: false, status: 200, detail: `invalid JSON: ${String(err)}` }
  }
}

async function chatJson<T>(system: string, user: string): Promise<T | null> {
  const provider = getProvider()
  if (!provider) return null
  try {
    const first = await requestJson<T>(provider, system, user, true)
    if (first.ok) return first.value
    console.error(`${provider.label} request failed:`, first.status, first.detail)
    // Some OpenAI-compatible models reject response_format; retry without it.
    if (first.status === 400 || first.status === 422) {
      const second = await requestJson<T>(provider, system, user, false)
      if (second.ok) return second.value
      console.error(`${provider.label} retry failed:`, second.status, second.detail)
    }
    return null
  } catch (err) {
    console.error(`${provider.label} request failed:`, err)
    return null
  }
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
  return getProvider() !== null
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
  const fallback = buildReadiness(job, cvText)
  const ai = await chatJson<{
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
  const fallback = buildApplyKit(job, cvText)
  const ai = await chatJson<{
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
  const fallback = buildBlueprint(job)
  const ai = await chatJson<{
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
  const fallback = buildOutreach(job, cvText, contact)
  const ai = await chatJson<{ subject?: unknown; body?: unknown }>(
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
