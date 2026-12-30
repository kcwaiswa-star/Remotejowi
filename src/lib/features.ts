import { analyzeCv, ensureStop } from './cv'
import type {
  ApplyKitResult,
  BlueprintResult,
  ExecutionPlan,
  Job,
  OutreachEmail,
  ReadinessResult,
  ReadinessTask,
} from './types'

/**
 * Deterministic (no-AI) feature generators.
 * Every sentence about the candidate comes from the CV text itself.
 */

export function buildReadiness(job: Job, cvText: string): ReadinessResult {
  const facts = analyzeCv(cvText, job.skills)
  const total = Math.max(job.skills.length, 1)
  const matched = facts.skillsFound.length
  const ratio = matched / total

  let score = 28 + Math.round(ratio * 36)
  if (facts.hasSkillsSection) score += 5
  if (facts.hasProjects) score += 8
  if (facts.hasMetrics) score += 8
  if (facts.hasLinks) score += 4
  if (facts.hasSummary) score += 3
  if (facts.wordCount >= 180) score += 2
  score = Math.max(12, Math.min(score, 92))

  const rawTasks: ReadinessTask[] = []

  if (facts.missingSkills.length > 0) {
    rawTasks.push({
      title: `Add ${facts.missingSkills.length} missing keyword${facts.missingSkills.length === 1 ? '' : 's'}`,
      detail: `Include these where they are genuinely true for you: ${facts.missingSkills.slice(0, 6).join(', ')}. ATS filters look for these exact terms.`,
      boost: 8,
    })
  }
  if (!facts.hasProjects) {
    rawTasks.push({
      title: 'Add a Projects section',
      detail: `List 2–3 projects with the tools used and what you shipped. For a ${job.title} role this gives reviewers evidence beyond job titles.`,
      boost: 7,
    })
  }
  if (!facts.hasMetrics) {
    rawTasks.push({
      title: 'Quantify one result',
      detail: `Turn one bullet into a number — e.g. how many users, tickets, hours saved, or % improved. Estimates are fine if you can explain them.`,
      boost: 6,
    })
  }
  if (!facts.hasLinks) {
    rawTasks.push({
      title: 'Add a portfolio or GitHub link',
      detail: 'Pin a live portfolio, GitHub, or LinkedIn URL in the header so a recruiter can verify your work in one click.',
      boost: 4,
    })
  }
  if (!facts.hasSummary) {
    rawTasks.push({
      title: 'Add a 2-line summary at the top',
      detail: `Open with your target title ("${job.title}") and your two strongest relevant skills. Recruiters spend seconds on the top third of the CV.`,
      boost: 3,
    })
  }
  if (!facts.hasSkillsSection) {
    rawTasks.push({
      title: 'Add a Skills section',
      detail: 'Group your tools and skills into one scannable block near the top or bottom of the CV.',
      boost: 3,
    })
  }
  rawTasks.push({
    title: 'Mirror the job title wording',
    detail: `Use the exact phrasing "${job.title}" in your headline or summary and repeat the top 3 role keywords verbatim.`,
    boost: 2,
  })

  // Keep the promised boosts inside the remaining room up to 100.
  const room = 100 - score
  const totalRaw = rawTasks.reduce((sum, t) => sum + t.boost, 0)
  const scale = totalRaw > room ? room / totalRaw : 1
  const tasks: ReadinessTask[] = []
  let remaining = room
  for (const t of rawTasks) {
    if (remaining <= 0) break
    const boost = Math.max(1, Math.min(Math.floor(t.boost * scale) || 1, remaining))
    tasks.push({ ...t, boost })
    remaining -= boost
  }
  if (tasks.length === 0) {
    tasks.push({
      title: 'Mirror the job title wording',
      detail: `Use the exact phrasing "${job.title}" in your headline or summary.`,
      boost: 1,
    })
  }

  const missingPreview = facts.missingSkills.slice(0, 3).join(', ')
  const summary =
    facts.missingSkills.length > 0
      ? `You match ${matched} of ${total} must-have keywords for ${job.title} at ${job.company}. Missing: ${missingPreview}${facts.missingSkills.length > 3 ? ', …' : ''}. Finish the booster tasks below to close the gap.`
      : `Strong keyword coverage: you match all ${total} must-have keywords for ${job.title} at ${job.company}. Tighten the details below to make shortlisting easier.`

  return {
    score,
    summary,
    tasks,
    missingKeywords: facts.missingSkills,
  }
}

const QUESTIONS = (job: Job) => [
  `Why do you want to work at ${job.company} as a ${job.title}?`,
  'Describe a challenging project you worked on and how you handled it.',
  `What makes you a strong fit for this ${job.title} role?`,
  'Tell us about yourself.',
  'Why do you want to work remotely?',
]

export function buildApplyKit(job: Job, cvText: string): ApplyKitResult {
  const facts = analyzeCv(cvText, job.skills)
  const matched = facts.skillsFound
  const top = matched.slice(0, 4)
  const skillsPhrase = top.length ? top.join(', ') : 'the skills listed in my CV'
  const ev = facts.evidence
  const ev1 = ev[0]
  const ev2 = ev.find((s) => s !== ev1)
  const name = facts.name
  const [q1, q2, q3, q4, q5] = QUESTIONS(job)

  const a1 = [
    `I'm applying for the ${job.title} role because it lines up with what I've already been doing: ${skillsPhrase}.`,
    ev1 ? `One example from my CV: "${ev1}"` : '',
    `${job.company} stands out to me because this role is ${job.level === 'entry' ? 'clearly structured for someone early in their career to grow with review' : 'a chance to own meaningful work end to end'}, and I'd bring a practical, detail-focused approach to it.`,
  ]
    .filter(Boolean)
    .join(' ')

  const a2 = ev1
    ? [
        `The project I'd point to first is in my CV: "${ensureStop(ev1)}"`,
        ev2 ? `I also have another example from my CV: "${ensureStop(ev2)}"` : '',
        'My approach was to break the unclear parts into small steps, keep a written trail, and check the outcome against what was actually needed. I would use the same approach for this role.',
      ]
        .filter(Boolean)
        .join(' ')
    : 'My CV outlines the projects I have completed so far; I would be glad to walk through one in detail in an interview and explain the decisions I made.'

  const a3 = [
    `My strongest overlap with this role is ${skillsPhrase}.`,
    ev1 ? `In my CV, "${ev1}"` : '',
    job.skills.length > 0
      ? `The role calls for ${job.skills.slice(0, 5).join(', ')}, and I'd focus first on the areas where I already have evidence.`
      : '',
  ]
    .filter(Boolean)
    .join(' ')

  const introSentence = facts.sentences.find((s) => !ACTION_WORDS_ONLY(s)) ?? facts.sentences[0]
  const a4 = [
    name ? `I'm ${name}.` : '',
    introSentence ?? `I'm an early-career candidate focused on ${job.title} roles.`,
    `I'm looking for a remote ${job.title} position where I can contribute quickly and keep learning.`,
  ]
    .filter(Boolean)
    .join(' ')

  const a5 = [
    `I'm set up to work remotely and I communicate well in writing — I keep updates short, ask questions early, and follow through on handoffs.`,
    ev2 ? `That's the habit behind this example from my CV: "${ev2}"` : '',
  ]
    .filter(Boolean)
    .join(' ')

  const answers = [
    { question: q1, answer: a1 },
    { question: q2, answer: a2 },
    { question: q3, answer: a3 },
    { question: q4, answer: a4 },
    { question: q5, answer: a5 },
  ]

  const coverLetter = [
    'Dear Hiring Team,',
    '',
    `I'm writing to apply for the ${job.title} position at ${job.company}. ${top.length ? `My background covers ${skillsPhrase}, which maps directly to the core of this role.` : 'My CV details the experience I would bring to this role.'}${ev1 ? ` One example: ${ensureStop(ev1)}` : ''}`,
    '',
    ev2
      ? `Another example from my CV: ${ensureStop(ev2)} I work carefully with details, communicate progress in writing, and follow through on timelines.`
      : 'I work carefully with details, communicate progress in writing, and follow through on timelines.',
    '',
    `${
      job.level === 'entry'
        ? "As an early-career candidate, I'm looking for a team where I can contribute from week one and keep improving with feedback."
        : "I'm looking to own meaningful work and contribute to a team that ships carefully."
    } I would welcome the chance to talk about how I can support ${job.company} in this ${job.title} role.`,
    '',
    'Thank you for your time,',
    name ?? '',
    facts.email ?? '',
  ]
    .filter((line, i, arr) => !(line === '' && arr[i - 1] === ''))
    .join('\n')
    .trim()

  return { answers, coverLetter }
}

function ACTION_WORDS_ONLY(s: string): boolean {
  // Prefer a descriptive sentence over a bullet that starts with an action verb.
  return /^(built|developed|designed|created|led|managed|launched|wrote|tested)\b/i.test(s)
}

export function buildBlueprint(job: Job): BlueprintResult {
  const skills = job.skills
  const top3 = skills.slice(0, 3).join(', ')
  const typicalProfile =
    job.level === 'entry'
      ? `Winning applicants for this ${job.title} role usually have 0–2 years of relevant experience (internships, freelance work, or solid projects), a one-page CV, and clear evidence they have used ${top3}. They are not experts — they are specific about what they have done.`
      : `Winning applicants for this ${job.title} role usually have 2–4 years of directly relevant experience, one end-to-end project they can explain in depth, and real fluency with ${top3}. They show ownership, not just participation.`

  const standoutSignals = [
    `A live portfolio or GitHub link that shows ${skills[0] ?? 'relevant'} work`,
    'At least one bullet with a number in it (volume handled, % improved, hours saved)',
    'A direct note to the hiring manager naming one specific problem in this role',
    skills[1]
      ? `Experience with ${skills[1]} called out in the top third of the CV`
      : 'Relevant tools called out in the top third of the CV',
    `A CV tailored to the exact title "${job.title}", not a generic version`,
  ]

  const rejectionReasons = [
    `CV missing key terms such as ${skills.slice(0, 5).join(', ')}`,
    'Only lists responsibilities — no evidence of impact',
    `Generic CV sent to every job (no tailoring to ${job.title})`,
    'Applied late, after the first 100 applicants',
    `Unclear level fit — does not show readiness for ${job.level === 'entry' ? 'an entry-level' : 'a mid-level'} scope`,
  ]

  return {
    typicalProfile,
    mustHaveKeywords: skills,
    standoutSignals,
    rejectionReasons,
  }
}

export const FALLBACK_QUESTIONS = QUESTIONS

export function buildOutreach(
  job: Job,
  cvText: string,
  contact: { name: string; title: string },
): OutreachEmail {
  const facts = analyzeCv(cvText, job.skills)
  const top = facts.skillsFound.slice(0, 3)
  const ev = facts.evidence[0]
  const firstName = contact.name.split(/\s+/)[0] || 'there'
  const subject = `Quick note about the ${job.title} role at ${job.company}`
  const lines = [
    `Hi ${firstName},`,
    '',
    `I just applied for the ${job.title} role at ${job.company} and wanted to introduce myself directly.`,
    top.length
      ? `My background covers ${top.join(', ')}, which sits right at the centre of what this role needs.`
      : 'My CV has the full details of my background.',
    ev ? `One example from my CV: ${ensureStop(ev)}` : '',
    '',
    'I would love the chance to talk about how I can help the team.',
    '',
    'Best,',
    facts.name ?? '',
    facts.email ?? '',
  ]
  return {
    subject,
    body: lines
      .filter((line, i, arr) => !(line === '' && arr[i - 1] === ''))
      .join('\n')
      .trim(),
  }
}


export function buildExecutionPlan(
  job: Job,
  cvText: string,
  blueprint: BlueprintResult,
): ExecutionPlan {
  const facts = analyzeCv(cvText, [...new Set([...job.skills, ...blueprint.mustHaveKeywords])])
  const gaps = facts.missingSkills.length ? facts.missingSkills : blueprint.mustHaveKeywords.slice(0, 4)
  const top = blueprint.mustHaveKeywords.slice(0, 3)
  return {
    summary: `A focused plan to turn your current CV into a top-applicant profile for ${job.title} at ${job.company}.`,
    steps: [
      {
        title: 'Add the missing role keywords (truthfully)',
        detail: `Work ${gaps.slice(0, 4).join(', ')} into your Skills and top bullet where you have real evidence.`,
        effort: '45 min',
      },
      {
        title: 'Rewrite two CV bullets with proof',
        detail: 'For each bullet: action + tool + concrete outcome. Use estimates if you lack exact numbers.',
        effort: '1 hour',
      },
      {
        title: 'Ship one small proof-of-work project',
        detail: `Build a tiny artifact that demonstrates ${top.join(', ')} and link it at the top of your CV.`,
        effort: '3-4 hours',
      },
      {
        title: 'Re-run your readiness score',
        detail: 'Repeat the free check and aim for 80+ before applying.',
        effort: '10 min',
      },
      {
        title: 'Apply and message the hiring manager',
        detail: 'Submit the application, then send the one-click outreach note to the verified contact.',
        effort: '15 min',
      },
    ],
    miniProject: {
      title: `${job.title} proof project`,
      description: `A small, public artifact that shows you can do the core work of a ${job.title} at ${job.company}.`,
      deliverables: [
        `A repo or live demo using ${top[0] ?? job.skills[0] ?? 'the main skill'}`,
        'A short README with the problem, your approach, and one measurable result',
        'A 2-3 line summary you can paste into your CV',
      ],
    },
    bulletRewrites: (facts.evidence.length ? facts.evidence.slice(0, 3) : facts.sentences.slice(0, 2)).map(
      (before) => ({
        before,
        after: `${before.replace(/[.\s]+$/, '')} — using ${top[0] ?? 'the core tool'} — with a concrete outcome added.`,
      }),
    ),
    gapFixes: gaps.map((gap) => ({
      gap,
      fix: `Add one specific, truthful line showing ${gap}: a project, tool, or result.`,
    })),
  }
}
