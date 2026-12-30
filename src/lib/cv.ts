/**
 * Deterministic CV analysis. Everything here runs without an AI key so the
 * product still produces grounded, useful output when OpenAI is unavailable.
 */

const SKILL_ALIASES: Record<string, string[]> = {
  react: ['react', 'react.js', 'reactjs'],
  typescript: ['typescript', 'ts'],
  javascript: ['javascript', 'js', 'es6', 'ecmascript'],
  'node.js': ['node.js', 'nodejs', 'node '],
  sql: ['sql', 'postgres', 'postgresql', 'mysql'],
  python: ['python'],
  'rest apis': ['rest', 'api'],
  figma: ['figma'],
  git: ['git', 'github', 'gitlab'],
  docker: ['docker', 'container'],
  aws: ['aws', 'amazon web services'],
  excel: ['excel', 'spreadsheet'],
  'google sheets': ['google sheets', 'spreadsheet'],
  'google workspace': ['google workspace', 'google docs', 'g suite'],
  'google ads': ['google ads', 'adwords'],
  'meta ads': ['meta ads', 'facebook ads', 'instagram ads'],
  seo: ['seo', 'search engine'],
  html: ['html'],
  css: ['css', 'tailwind'],
  'ux research': ['user research', 'ux research', 'usability'],
  'customer support': ['customer support', 'customer service', 'support'],
  'social media': ['social media', 'instagram', 'tiktok', 'linkedin'],
  testing: ['testing', 'test'],
  'manual testing': ['manual testing', 'qa', 'quality assurance'],
  tableau: ['tableau'],
  salesforce: ['salesforce'],
  hubspot: ['hubspot'],
  zendesk: ['zendesk'],
  jira: ['jira'],
  notion: ['notion'],
  linux: ['linux', 'unix'],
  pandas: ['pandas'],
  statistics: ['statistics', 'statistical', 'regression'],
  'machine learning': ['machine learning', 'ml model', 'scikit'],
  accessibility: ['accessibility', 'a11y', 'wcag'],
}

export type CvFacts = {
  wordCount: number
  lower: string
  skillsFound: string[]
  missingSkills: string[]
  hasProjects: boolean
  hasMetrics: boolean
  hasLinks: boolean
  hasSkillsSection: boolean
  hasSummary: boolean
  name: string | null
  email: string | null
  sentences: string[]
  evidence: string[]
}

function hasSkill(lower: string, skill: string): boolean {
  const key = skill.toLowerCase().trim()
  const aliases = SKILL_ALIASES[key] ?? [key]
  return aliases.some((alias) => {
    const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    // Word-ish boundary: alias must not be glued to letters/digits.
    return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i').test(lower)
  })
}

function extractName(text: string): string | null {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 4)
  for (const line of lines) {
    if (
      line.length >= 3 &&
      line.length <= 48 &&
      /^[A-Za-z][A-Za-z.'-]+(?:\s+[A-Za-z][A-Za-z.'-]+){1,3}$/.test(line) &&
      !/^(curriculum|resume|cv|projects|experience|education|skills)$/i.test(line)
    ) {
      return line
    }
  }
  const match = text.match(/\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})\b/)
  return match ? match[1] : null
}

function splitSentences(text: string): string[] {
  const chunks = text
    .replace(/\r/g, '\n')
    .split(/\n+|(?<=[.!?])\s+/)
    .map((c) => c.replace(/^[-•*\u2022\s]+/, '').replace(/\s+/g, ' ').trim())
    .filter((c) => c.length >= 32 && c.length <= 320)
    .filter((c) => !/^(education|experience|skills|projects|summary|references)\b/i.test(c))
    // skip contact lines (email / URL / phone) — they are not usable evidence sentences
    .filter((c) => !/@[^\s]+\.\w{2,}|https?:\/\/|github\.com|linkedin\.com/i.test(c))
  return chunks.slice(0, 40)
}

const ACTION_WORDS =
  /\b(built|developed|designed|created|led|managed|launched|improved|increased|reduced|cut|automated|analysed|analyzed|supported|helped|coordinated|wrote|tested|delivered|organized|organised|maintained|collaborated|resolved|handled|grew|saved|streamlined|taught|tutored|freelanced)\b/i

export function analyzeCv(cvText: string, jobSkills: string[]): CvFacts {
  const text = cvText ?? ''
  const lower = text.toLowerCase()
  const skillsFound = jobSkills.filter((skill) => hasSkill(lower, skill))
  const missingSkills = jobSkills.filter((skill) => !skillsFound.includes(skill))

  const hasProjects = /\b(projects?|portfolio)\b/i.test(text)
  const hasMetrics =
    /(\b\d+(?:[.,]\d+)?\s?%|\$\s?\d[\d,.]*|\b\d[\d,.]*\s*(?:users|clients|customers|hours|days|weeks|months|k|m|million|thousand|requests|tickets|students|people|sales|revenue|leads|signups|downloads|stores|orders|articles|posts)\b|\bfrom\s+\d+\s+to\s+\d+\b)/i.test(
      text,
    )
  const hasLinks = /(https?:\/\/|www\.|github\.com|linkedin\.com|behance\.net|dribbble\.com)/i.test(text)
  const hasSkillsSection = /\b(skills|technical skills|tools|technologies|tech stack)\b/i.test(text)
  const hasSummary = /\b(summary|profile|objective|about me)\b/i.test(text)

  const sentences = splitSentences(text)
  const evidence = sentences
    .filter((s) => ACTION_WORDS.test(s))
    .sort((a, b) => Number(hasMetricLine(b)) * 2 + Number(b.length > 80) - (Number(hasMetricLine(a)) * 2 + Number(a.length > 80)))
    .slice(0, 4)

  return {
    wordCount: text.trim() ? text.trim().split(/\s+/).length : 0,
    lower,
    skillsFound,
    missingSkills,
    hasProjects,
    hasMetrics,
    hasLinks,
    hasSkillsSection,
    hasSummary,
    name: extractName(text),
    email: text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] ?? null,
    sentences,
    evidence: evidence.length ? evidence : sentences.slice(0, 3),
  }
}

function hasMetricLine(s: string): boolean {
  return /\d/.test(s)
}

export function lowerFirst(s: string): string {
  return s ? s.charAt(0).toLowerCase() + s.slice(1) : s
}

export function firstSentence(text: string): string | null {
  const m = text.match(/[^.!?\n]+[.!?]/)
  return m ? m[0].trim() : null
}

/** Guarantee a sentence ends with terminal punctuation. */
export function ensureStop(s: string): string {
  return /[.!?]$/.test(s.trim()) ? s.trim() : `${s.trim()}.`
}
