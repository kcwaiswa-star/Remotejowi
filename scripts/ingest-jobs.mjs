#!/usr/bin/env node
/**
 * Syncs real, live remote job listings from public feeds into the Supabase `jobs` table.
 *
 *   npm run ingest:jobs               # fetch + sync
 *   npm run ingest:jobs -- --dry-run  # print what would be imported, no writes
 *   npm run ingest:jobs -- --enrich   # also look up recruiter emails with Hunter (optional, credit-limited)
 *
 * Sources: We Work Remotely RSS, Himalayas API, RemoteOK API, Jobicy API,
 *          Working Nomads API, Remotive API.
 */

const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/+$/, '')
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || ''
const HUNTER_KEY = process.env.HUNTER_API_KEY || ''
const DRY_RUN = process.argv.includes('--dry-run')
const ENRICH = process.argv.includes('--enrich') && Boolean(HUNTER_KEY)
const HUNTER_MAX = Number(process.env.HUNTER_MAX || 8)

const MAX_ENTRY = Number(process.env.INGEST_MAX_ENTRY || 45)
const MAX_MID = Number(process.env.INGEST_MAX_MID || 85)
const MAX_SENIOR = Number(process.env.INGEST_MAX_SENIOR || 55)

// ------------------------------------------------------------------ helpers
const UA = 'RemotejowiBot/1.0 (+https://remotejowi.vercel.app)'

async function fetchText(url, timeoutMs = 45_000) {
  const res = await fetch(url, {
    headers: { 'User-Agent': UA, Accept: '*/*' },
    signal: AbortSignal.timeout(timeoutMs),
  })
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`)
  return await res.text()
}

async function fetchJson(url) {
  return JSON.parse(await fetchText(url))
}

function decodeEntities(s) {
  return String(s || '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
}

function htmlToText(html) {
  const withBreaks = String(html || '')
    .replace(/<\s*(script|style)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, ' ')
    .replace(/<\s*br\s*\/?\s*>/gi, '\n')
    .replace(/<\s*\/\s*(p|div|li|h[1-6]|tr|section|article)\s*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
  return decodeEntities(withBreaks)
    .replace(/[ \t\r\f\v]+/g, ' ')
    .replace(/\n\s*\n\s*\n+/g, '\n\n')
    .replace(/ *\n */g, '\n')
    .trim()
}

function parseBullets(html) {
  const items = []
  const re = /<li[^>]*>([\s\S]*?)<\/li>/gi
  let m
  while ((m = re.exec(String(html || ''))) && items.length < 14) {
    const t = htmlToText(m[1]).replace(/\s+/g, ' ').trim()
    if (t.length >= 18 && t.length <= 260) items.push(t)
  }
  return [...new Set(items)]
}

const SENIOR_RE =
  /\b(senior|sr\.?|staff|principal|lead|head|director|vp|vice[- ]president|chief|cto|ceo|cfo|architect|supervisor|president|owner|founder|expert|partner|consultant|scrum master|manager,|department manager)\b/i
const ENTRY_RE =
  /\b(junior|jr\.?|entry[- ]level|associate|assistant|coordinator|trainee|graduate|intern|apprentice|new grad|early career)\b/i
const NON_EN_TITLE_RE =
  /m\/f\/d|m\/w\/d|m\/f\/x|desarrollador|exámenes|[äöüßñçèàâíóú]|\b(für|und|mit|der|die|das|cliente|soporte|analista|gerente|desenvolvedor|gestionnaire|chargé|responsable|stagiaire|empleo|trabajo|júnior|pleno|ansprechpartner)\b/i

const ALLOW_TITLE_RE =
  /(developer|engineer|software|frontend|front end|backend|back end|full[- ]stack|devops|cloud|data|analyst|analytics|business intelligence|\bqa\b|quality assurance|tester|test engineer|designer|\bux\b|\bui\b|product|marketing|content|writer|copywriter|editor|social media|\bseo\b|community|customer|support|operations|\bops\b|administrative|assistant|coordinator|recruiter|talent|people ops|human resources|\bhr\b|onboarding|billing|bookkeep|finance|sales development|\bsdr\b|business development|account manager|project manager|program manager|virtual assistant|scheduler|sourcing|procurement|logistics|technical support|success manager|moderator|trust and safety|operations associate|data entry)/i
const REJECT_TITLE_RE =
  /(linguist|translation|translator|localization|localisation|healthcare|nurse|clinical|therapist|physician|dentist|medical|patient|pharmac|interpreter|translator|attorney|lawyer|legal|counsel|paralegal|real estate|insurance|actuar|underwriter|teacher|tutor|professor|construction|estimator|driver|warehouse|electrician|plumber|mechanic|chef|housekeep|caregiver|nanny|babysitter|security guard|physio|veterin|radiolog|surgeon|psycholog|psychiatr|counselor|social work|dispensary|cleaner|barista|counsel|recruiter of|[ck]orean|japanese speaking|german speaking)/i

function classifyLevel(title, levelHints = '') {
  const t = String(title || '')
  const hints = String(levelHints || '')
  if (NON_EN_TITLE_RE.test(t)) return null
  if (REJECT_TITLE_RE.test(t)) return null
  const seniorHint = /senior|lead|director|executive|principal|staff/i.test(hints)
  const managerLike =
    /\bmanager\b/i.test(t) && !/account manager|project manager|program manager|success manager/i.test(t)
  if (SENIOR_RE.test(t) || seniorHint || /\bleader\b/i.test(t) || managerLike) return 'senior'
  if (/\bentry\b/i.test(hints) || ENTRY_RE.test(t)) return 'entry'
  return 'mid'
}

function isRelevant(title, categoryText = '') {
  const hay = `${title} ${categoryText}`
  if (!ALLOW_TITLE_RE.test(title)) return false
  if (REJECT_TITLE_RE.test(hay)) return false
  return true
}

function mentionsTooMuchExperience(text) {
  const m = String(text || '').match(/(\d+)\+?\s*(?:-|–|to)?\s*(?:\d+)?\s*years?/i)
  if (!m) return false
  return Number(m[1]) >= 6
}

function slugify(s) {
  return String(s || '')
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 48)
}

function hash(s) {
  let h = 5381
  const str = String(s || '')
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0
  return h.toString(36)
}

const ATS_HOSTS = [
  'weworkremotely.com',
  'remoteok.com',
  'himalayas.app',
  'jobicy.com',
  'workingnomads.com',
  'remotive.com',
  'greenhouse.io',
  'lever.co',
  'ashbyhq.com',
  'workable.com',
  'bamboohr.com',
  'breezy.hr',
  'smartrecruiters.com',
  'icims.com',
  'myworkdayjobs.com',
  'workday.com',
  'linkedin.com',
  'indeed.com',
  'welcometothejungle.com',
]

function companyDomainFromUrl(url) {
  if (!url) return null
  try {
    const host = new URL(url).hostname.replace(/^www\./i, '').toLowerCase()
    if (!host || host.includes('.')) {
      if (ATS_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))) return null
      return host.replace(/^(jobs|careers|apply|recruiting)\./i, '')
    }
  } catch {}
  return null
}

function extractCompanyUrl(html) {
  const m = String(html || '').match(
    /<strong>\s*URL:\s*<\/strong>\s*<a[^>]+href=["']([^"']+)["']/i,
  )
  return m ? m[1] : null
}

const AFRICA_RE =
  /(africa|algeria|angola|benin|botswana|burkina|burundi|cabo verde|cameroon|central african|chad|comoros|congo|djibouti|egypt|equatorial guinea|eritrea|eswatini|ethiopia|gabon|gambia|ghana|guinea|ivory coast|kenya|lesotho|liberia|libya|madagascar|malawi|mali|mauritania|mauritius|morocco|mozambique|namibia|niger|nigeria|rwanda|senegal|seychelles|sierra leone|somalia|south africa|south sudan|sudan|tanzania|togo|tunisia|uganda|zambia|zimbabwe)/i
const EMERGING_RE =
  /(asia|apac|asia[- ]pacific|india|pakistan|bangladesh|philippines|indonesia|vietnam|thailand|malaysia|sri lanka|nepal|latam|latin america|south america|central america|brazil|mexico|argentina|colombia|chile|peru|ecuador|uruguay|paraguay|bolivia|venezuela|panama|costa rica|honduras|guatemala|el salvador|nicaragua|dominican republic|emea|middle east|mena|global south)/i
const RESTRICTED_RE =
  /(united states|u\.?s\.?a?\b|\bus\b|\busa\b|north america|canada|europe|\beu\b|european union|united kingdom|\buk\b|germany|france|spain|italy|netherlands|poland|portugal|ireland|sweden|switzerland|austria|belgium|denmark|finland|norway|australia|new zealand|japan|singapore)/i
const GLOBAL_RE = /(anywhere|worldwide|global|everywhere|work from anywhere|international)/i

/** Where a listing is open: worldwide, emerging markets/regions, or restricted (US/EU etc.). */
function locationScope(raw) {
  const s = String(raw || '').toLowerCase()
  if (!s) return 'unknown'
  if (GLOBAL_RE.test(s)) return 'worldwide'
  if (AFRICA_RE.test(s) || EMERGING_RE.test(s)) return 'emerging'
  if (RESTRICTED_RE.test(s)) return 'restricted'
  return 'unknown'
}

function cleanCompany(s) {
  return decodeEntities(String(s || '')).replace(/\s+/g, ' ').trim().slice(0, 80)
}

function cleanLocation(s) {
  const v = decodeEntities(String(s || ''))
    .replace(/[\u{1F000}-\u{1FAFF}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!v || /^(anywhere|global|worldwide|remote)$/i.test(v)) return 'Remote — Global'
  if (/^remote/i.test(v)) return v.slice(0, 80)
  return `Remote — ${v}`.slice(0, 80)
}

const TYPE_MAP = {
  full_time: 'Full-time',
  fulltime: 'Full-time',
  'full-time': 'Full-time',
  fulltime: 'Full-time',
  part_time: 'Part-time',
  'part-time': 'Part-time',
  contract: 'Contract',
  contractor: 'Contract',
  internship: 'Internship',
  temporary: 'Temporary',
  freelance: 'Freelance',
}

function cleanType(v) {
  const values = Array.isArray(v) ? v : v ? [v] : []
  const mapped = values
    .map((x) => TYPE_MAP[String(x).toLowerCase().replace(/\s+/g, '_')] || TYPE_MAP[String(x).toLowerCase()] || null)
    .filter(Boolean)
  return mapped[0] || null
}

function compactMoney(n) {
  const v = Number(n)
  if (!Number.isFinite(v) || v <= 0) return null
  if (v >= 1000) return `$${Math.round(v / 1000)}k`
  return `$${Math.round(v)}`
}

function formatSalary(min, max, period) {
  const a = compactMoney(min)
  const b = compactMoney(max)
  if (!a && !b) return null
  const suffix =
    period && /hour|daily/i.test(period) && period.match(/hour/i) ? '/hr' : period && /month/i.test(period) ? '/mo' : ''
  if (a && b && a !== b) return `${a} – ${b}${suffix}`
  return `${a || b}${suffix}`
}

function isoDate(v) {
  if (!v) return null
  const d = typeof v === 'number' ? new Date(v * 1000) : new Date(v)
  if (Number.isNaN(d.getTime())) return null
  return d.toISOString().slice(0, 10)
}

// ------------------------------------------------------------------- skills
const SKILL_LEXICON = [
  'React', 'TypeScript', 'JavaScript', 'Node.js', 'Python', 'SQL', 'PostgreSQL', 'MySQL', 'HTML', 'CSS',
  'Tailwind', 'Next.js', 'REST APIs', 'GraphQL', 'Docker', 'Kubernetes', 'AWS', 'GCP', 'Azure',
  'Git', 'Linux', 'Figma', 'UX Research', 'Design Systems', 'Prototyping', 'Wireframing', 'Accessibility',
  'Customer Support', 'Customer Success', 'Zendesk', 'Intercom', 'Salesforce', 'HubSpot', 'Jira', 'Notion',
  'Excel', 'Google Sheets', 'Tableau', 'Power BI', 'Looker', 'Data Analysis', 'Data Visualization',
  'SEO', 'Google Ads', 'Meta Ads', 'Email Marketing', 'Copywriting', 'Content Writing', 'Social Media',
  'Canva', 'Project Management', 'Asana', 'Trello', 'Slack', 'Recruiting', 'Onboarding', 'HR',
  'Bookkeeping', 'QuickBooks', 'Accounting', 'Google Workspace', 'Spreadsheets', 'Communication',
  'Technical Support', 'Troubleshooting', 'Windows', 'MacOS', 'Networking', 'Machine Learning',
  'Pandas', 'Statistics', 'A/B Testing', 'Analytics', 'Google Analytics', 'Shopify', 'WordPress',
]

function extractSkills(description, tags) {
  const hay = `${description}\n${(tags || []).join(' ')}`
  const found = []
  for (const skill of SKILL_LEXICON) {
    const esc = skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    if (new RegExp(`(^|[^a-z0-9])${esc}([^a-z0-9]|$)`, 'i').test(hay)) found.push(skill)
    if (found.length >= 8) break
  }
  if (found.length < 3) {
    for (const raw of tags || []) {
      const t = String(raw || '').replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()).trim()
      if (t.length >= 3 && t.length <= 28 && !found.includes(t) && !/category|job|remote/i.test(t)) found.push(t)
      if (found.length >= 5) break
    }
  }
  return found.slice(0, 8)
}

function splitBullets(bullets) {
  const reqRe = /(experience|years|degree|bachelor|knowledge of|familiar|proficien|required|requirements|qualification|ability to|skills)/i
  const respRe = /(responsibilit|you will|you'll|manage|build|develop|own|support|create|drive|collaborate|coordinate|assist)/i
  const responsibilities = []
  const requirements = []
  for (const b of bullets) {
    if (reqRe.test(b) && !respRe.test(b)) requirements.push(b)
    else if (respRe.test(b)) responsibilities.push(b)
    else if (requirements.length <= responsibilities.length) requirements.push(b)
    else responsibilities.push(b)
  }
  return { responsibilities: responsibilities.slice(0, 5), requirements: requirements.slice(0, 5) }
}

// -------------------------------------------------------------------- feeds
const SOURCE_LABELS = {
  wwr: 'We Work Remotely',
  himalayas: 'Himalayas',
  remoteok: 'Remote OK',
  jobicy: 'Jobicy',
  workingnomads: 'Working Nomads',
  remotive: 'Remotive',
  truly: 'Truly Remote Work',
  remote4africa: 'Remote4Africa',
}

async function fetchWWR() {
  const feeds = [
    ['https://weworkremotely.com/categories/remote-customer-support-jobs.rss', 'customer support'],
    ['https://weworkremotely.com/categories/remote-design-jobs.rss', 'design'],
    ['https://weworkremotely.com/categories/remote-programming-jobs.rss', 'programming'],
    ['https://weworkremotely.com/categories/all-other-remote-jobs.rss', 'operations marketing'],
    ['https://weworkremotely.com/categories/remote-marketing-jobs.rss', 'marketing'],
  ]
  const jobs = []
  for (const [url, category] of feeds) {
    let xml
    try {
      xml = await fetchText(url)
    } catch (err) {
      console.warn(`[wwr] skipped ${url}: ${err.message}`)
      continue
    }
    const items = xml.match(/<item>[\s\S]*?<\/item>/g) || []
    for (const item of items) {
      const get = (tag) => {
        const m = item.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'))
        if (!m) return ''
        return m[1].replace(/^<!\[CDATA\[/, '').replace(/\]\]>$/, '').trim()
      }
      const rawTitle = get('title')
      if (!rawTitle) continue
      const idx = rawTitle.indexOf(': ')
      const company = idx > 0 ? rawTitle.slice(0, idx) : ''
      const title = idx > 0 ? rawTitle.slice(idx + 2) : rawTitle
      const html = get('description')
      const link = get('link') || get('guid')
      jobs.push({
        sourceKey: 'wwr',
        url: link,
        externalId: link || `${company}-${title}`,
        title,
        company: cleanCompany(company || 'Unknown company'),
        rawLocation: get('region'),
        levelHints: '',
        salaryText: null,
        employmentType: null,
        postedAt: get('pubDate'),
        html,
        tags: [category],
        companyUrlRaw: extractCompanyUrl(html),
      })
    }
  }
  return jobs
}

async function fetchHimalayas() {
  const jobs = []
  let cursor = null
  for (let page = 0; page < 26; page++) {
    const url = `https://himalayas.app/jobs/api?limit=20${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`
    let data
    try {
      data = await fetchJson(url)
    } catch (err) {
      console.warn(`[himalayas] page ${page + 1} skipped: ${err.message}`)
      break
    }
    const batch = data.jobs || []
    for (const j of batch) {
      jobs.push({
        sourceKey: 'himalayas',
        url: j.applicationLink || j.guid || `https://himalayas.app/companies/${j.companySlug}`,
        externalId: j.guid || j.applicationLink || `${j.companyName}-${j.title}`,
        title: j.title || '',
        company: cleanCompany(j.companyName || 'Unknown company'),
        rawLocation: (j.locationRestrictions || []).join(', ') || j.location || '',
        levelHints: (j.seniority || []).join(' '),
        salaryText: formatSalary(j.minSalary, j.maxSalary, j.salaryPeriod),
        employmentType: cleanType(j.employmentType),
        postedAt: j.pubDate,
        html: j.description || '<p>' + (j.excerpt || '') + '</p>',
        tags: [...(j.categories || []), ...(j.parentCategories || [])],
        companyUrlRaw: null,
      })
    }
    cursor = data.nextCursor
    if (!cursor || !batch.length) break
    await new Promise((r) => setTimeout(r, 250))
  }
  return jobs
}

async function fetchRemoteOK() {
  const data = await fetchJson('https://remoteok.com/api')
  const list = Array.isArray(data) ? data.filter((x) => x && x.position && x.company) : []
  return list.map((x) => ({
    sourceKey: 'remoteok',
    url: x.url || x.apply_url,
    externalId: String(x.id || x.slug || x.url),
    title: x.position || '',
    company: cleanCompany(x.company),
    rawLocation: x.location || '',
    levelHints: '',
    salaryText: x.salary_min || x.salary_max ? formatSalary(x.salary_min, x.salary_max, 'yearly') : null,
    employmentType: null,
    postedAt: x.date,
    html: x.description || '',
    tags: x.tags || [],
    companyUrlRaw: null,
  }))
}

async function fetchJobicy() {
  const data = await fetchJson('https://jobicy.com/api/v2/remote-jobs?count=50')
  return (data.jobs || []).map((j) => ({
    sourceKey: 'jobicy',
    url: j.url,
    externalId: String(j.id || j.jobSlug || j.url),
    title: j.jobTitle || '',
    company: cleanCompany(j.companyName),
    rawLocation: j.jobGeo || '',
    levelHints: j.jobLevel || '',
    salaryText: formatSalary(j.salaryMin, j.salaryMax, j.salaryPeriod),
    employmentType: cleanType(j.jobType),
    postedAt: j.pubDate,
    html: j.jobDescription || '',
    tags: [j.jobIndustry, ...(j.jobType || [])].filter(Boolean),
    companyUrlRaw: null,
  }))
}

async function fetchWorkingNomads() {
  const data = await fetchJson('https://www.workingnomads.com/api/exposed_jobs/')
  return (data || []).map((j) => ({
    sourceKey: 'workingnomads',
    url: j.url,
    externalId: j.url,
    title: j.title || '',
    company: cleanCompany(j.company_name),
    rawLocation: j.location || '',
    levelHints: '',
    salaryText: null,
    employmentType: null,
    postedAt: j.pub_date,
    html: j.description || '',
    tags: [j.category_name, ...String(j.tags || '').split(',')].filter(Boolean),
    companyUrlRaw: null,
  }))
}

async function fetchRemotive() {
  const data = await fetchJson('https://remotive.com/api/remote-jobs?limit=100')
  return (data.jobs || []).map((j) => ({
    sourceKey: 'remotive',
    url: j.url,
    externalId: String(j.id || j.url),
    title: j.title || '',
    company: cleanCompany(j.company_name),
    rawLocation: j.candidate_required_location || '',
    levelHints: '',
    salaryText: j.salary || null,
    employmentType: cleanType(j.job_type),
    postedAt: j.publication_date,
    html: j.description || '',
    tags: j.tags || [],
    companyUrlRaw: null,
  }))
}

// Truly Remote Work: RSS lists worldwide roles; each listing page carries a
// schema.org JobPosting record with description, salary and company domain.
async function fetchTruly() {
  const xml = await fetchText('https://trulyremotework.com/rss.xml')
  const items = xml.match(/<item>[\s\S]*?<\/item>/g) || []
  const candidates = []
  for (const item of items) {
    const get = (tag) => {
      const m = item.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'))
      return m ? m[1].replace(/^<!\[CDATA\[/, '').replace(/\]\]>$/, '').trim() : ''
    }
    const rawTitle = decodeEntities(get('title'))
    const idx = rawTitle.lastIndexOf(' at ')
    const title = idx > 0 ? rawTitle.slice(0, idx) : rawTitle
    const company = idx > 0 ? rawTitle.slice(idx + 4) : 'Unknown company'
    const category = get('category')
    const url = get('link')
    const level = classifyLevel(title)
    if (!level || !isRelevant(title, category)) continue
    candidates.push({ title, company, category, url, level, pubDate: get('pubDate') })
  }

  const jobs = []
  for (const c of candidates) {
    try {
      const html = await fetchText(c.url)
      const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
      let posting = null
      for (const b of blocks) {
        try {
          const d = JSON.parse(b[1])
          if (d && d['@type'] === 'JobPosting') posting = d
        } catch {}
      }
      if (!posting) continue
      const companyName = posting.hiringOrganization?.name || c.company
      const sameAs = posting.hiringOrganization?.sameAs || null
      const countries = posting.applicantLocationRequirements || []
      const worldwide = countries.length >= 120 || countries.length === 0
      const salary = posting.baseSalary?.value
      const applyMatch = html.match(/<a[^>]+href="([^"]+)"[^>]*data-event="apply_click"/i)
      jobs.push({
        sourceKey: 'truly',
        url: applyMatch ? applyMatch[1] : c.url,
        externalId: c.url,
        title: c.title,
        company: cleanCompany(companyName),
        rawLocation: worldwide ? 'Worldwide' : 'Africa',
        scope: worldwide ? 'worldwide' : 'emerging',
        levelHints: c.level === 'entry' ? 'entry' : '',
        salaryText: salary?.minValue || salary?.maxValue
          ? formatSalary(salary.minValue, salary.maxValue, String(salary.unitText || 'YEAR').toLowerCase())
          : null,
        employmentType: cleanType(posting.employmentType),
        postedAt: posting.datePosted || c.pubDate,
        html: posting.description || '',
        tags: [c.category, posting.occupationalCategory].filter(Boolean),
        companyUrlRaw: sameAs,
      })
    } catch (err) {
      console.warn(`[truly] skipped ${c.title}: ${err.message}`)
    }
    await new Promise((r) => setTimeout(r, 120))
  }
  return jobs
}

function extractExternalApplyUrl(html, selfHost) {
  const urls = [...String(html).matchAll(/href="(https?:\/\/[^"]+)"/g)].map((m) => decodeEntities(m[1]))
  const skip = /(remote4africa\.com|cvhack\.com|facebook\.com|linkedin\.com|twitter\.com|x\.com|instagram\.com|youtube\.com|google\.com|cloudflare|cdn\.)/i
  const priority = /(\/apply|apply\.|greenhouse|lever\.co|ashbyhq|workable|bamboohr|breezy|smartrecruiters|jobs\.|careers|recruit)/i
  return urls.find((u) => !skip.test(u) && !u.includes(selfHost) && priority.test(u)) ||
    urls.find((u) => !skip.test(u) && !u.includes(selfHost)) || null
}

// Remote4Africa lists roles open to African candidates (and "Anywhere in the
// World"). Entry-level listing has its own paginated page.
async function fetchRemote4Africa() {
  const feeds = [
    { url: 'https://remote4africa.com/entry-level-remote-jobs', pages: 6, hint: 'entry' },
    { url: 'https://remote4africa.com/jobs', pages: 3, hint: '' },
  ]
  const seen = new Set()
  const rows = []
  for (const feed of feeds) {
    for (let page = 1; page <= feed.pages; page++) {
      let html
      try {
        html = await fetchText(`${feed.url}?page=${page}`)
      } catch (err) {
        console.warn(`[r4a] page ${page} skipped: ${err.message}`)
        break
      }
      const anchors = [...html.matchAll(/<a class="job-row__title" href="([^"]+)">([\s\S]*?)<\/a>/g)]
      if (!anchors.length) break
      for (const m of anchors) {
        const link = m[1]
        if (seen.has(link)) continue
        seen.add(link)
        const title = htmlToText(m[2]).replace(/\s+/g, ' ').trim()
        const pre = html.slice(Math.max(0, m.index - 700), m.index)
        const cm = [...pre.matchAll(/job-row__company">([\s\S]*?)<\/p>/g)]
        const company = cm.length ? htmlToText(cm[cm.length - 1][1]).trim() : 'Unknown company'
        const post = html.slice(m.index + m[0].length, m.index + m[0].length + 900)
        const pills = Object.fromEntries(
          [...post.matchAll(/job-pill--([a-z]+)[^>]*>([\s\S]*?)<\/span>/g)].map((p) => [p[1], htmlToText(p[2]).trim()]),
        )
        const level = classifyLevel(title, feed.hint)
        if (!level || !isRelevant(title, pills.grey || '')) continue
        rows.push({
          title,
          company,
          link: `https://remote4africa.com${link}`,
          level,
          locationPill: pills.grey || '',
          employmentType: cleanType(pills.grey),
        })
      }
      await new Promise((r) => setTimeout(r, 200))
    }
  }

  // Cap detail fetches (each page is ~250 KB); entry roles first.
  rows.sort((a, b) => (a.level === 'entry' ? 0 : 1) - (b.level === 'entry' ? 0 : 1))
  const jobs = []
  for (const row of rows.slice(0, 55)) {
    try {
      const html = await fetchText(row.link)
      const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
      let posting = null
      for (const b of blocks) {
        try {
          const d = JSON.parse(b[1])
          if (d && d['@type'] === 'JobPosting') posting = d
        } catch {}
      }
      if (!posting) continue
      const countries = (posting.applicantLocationRequirements || [])
        .map((c) => c.name || '')
        .filter(Boolean)
      const worldwide = countries.length >= 120 || row.locationPill === 'Anywhere in the World'
      const salary = posting.baseSalary?.value
      const companyName = posting.hiringOrganization?.name || row.company
      const sameAs = posting.hiringOrganization?.sameAs || null
      jobs.push({
        sourceKey: 'remote4africa',
        url: extractExternalApplyUrl(html, 'remote4africa.com') || row.link,
        externalId: row.link,
        title: posting.title || row.title,
        company: cleanCompany(companyName),
        rawLocation: worldwide ? 'Worldwide' : 'Africa',
        scope: worldwide ? 'worldwide' : 'emerging',
        levelHints: row.level === 'entry' ? 'entry' : '',
        salaryText: salary?.minValue || salary?.maxValue
          ? formatSalary(salary.minValue, salary.maxValue, String(salary.unitText || 'YEAR').toLowerCase())
          : null,
        employmentType: cleanType(posting.employmentType || row.employmentType),
        postedAt: posting.datePosted,
        html: posting.description || '',
        tags: [posting.occupationalCategory].filter(Boolean),
        companyUrlRaw: sameAs,
      })
    } catch (err) {
      console.warn(`[r4a] skipped ${row.title}: ${err.message}`)
    }
    await new Promise((r) => setTimeout(r, 120))
  }
  return jobs
}

// ------------------------------------------------------------- normalizing
function normalize(raw) {
  const level = classifyLevel(raw.title, raw.levelHints)
  if (!level) return null
  const categoryText = (raw.tags || []).join(' ')
  if (!isRelevant(raw.title, categoryText)) return null
  const scope = raw.scope || locationScope(raw.rawLocation || '')
  // Some feeds (e.g. We Work Remotely RSS) publish HTML-escaped descriptions.
  const html = decodeEntities(raw.html || '')
  let text = htmlToText(html)
  // We Work Remotely prepends "Headquarters: … URL: …" metadata to descriptions.
  text = text.replace(/^Headquarters:[\s\S]{0,220}?URL:\s*\S+\s*/i, '').trim()
  if (text.length < 80) return null
  if (mentionsTooMuchExperience(text.slice(0, 1800))) return null

  const postedIso = isoDate(raw.postedAt)
  if (postedIso) {
    const age = Date.now() - new Date(postedIso).getTime()
    if (age > 14 * 24 * 60 * 60 * 1000) return null
  }
  const bullets = parseBullets(html)
  const { responsibilities, requirements } = splitBullets(bullets)
  const skills = extractSkills(text, raw.tags)
  const companyUrl = raw.companyUrlRaw || extractCompanyUrl(html) || null
  const id = `${raw.sourceKey}-${slugify(raw.company)}-${slugify(raw.title)}-${hash(raw.externalId || raw.url || raw.title).slice(0, 5)}`

  return {
    id,
    title: decodeEntities(raw.title).replace(/\s+/g, ' ').trim().slice(0, 140),
    company: raw.company,
    company_about: null,
    location: cleanLocation(raw.rawLocation),
    level,
    salary: raw.salaryText,
    employment_type: raw.employmentType,
    posted_at: isoDate(raw.postedAt) || new Date().toISOString().slice(0, 10),
    description: text.slice(0, 4200),
    responsibilities,
    requirements,
    skills,
    apply_url: raw.url ? decodeEntities(raw.url) : null,
    source: SOURCE_LABELS[raw.sourceKey] || raw.sourceKey,
    location_scope: scope,
    company_url: companyUrl || null,
    _companyUrl: companyUrl,
    _postedAt: isoDate(raw.postedAt) || '',
  }
}

// --------------------------------------------------------------- selection
function pickJobs(all) {
  const seen = new Set()
  const unique = []
  for (const job of all) {
    const key = `${job.company.toLowerCase()}::${job.title.toLowerCase()}`
    if (seen.has(key)) continue
    seen.add(key)
    unique.push(job)
  }

  const byNewest = (a, b) => (b._postedAt || '').localeCompare(a._postedAt || '')

  function select(level, max) {
    const pool = unique.filter((j) => j.level === level).sort(byNewest)
    // Round-robin across sources so one feed doesn't dominate the board.
    const groups = new Map()
    for (const job of pool) {
      if (!groups.has(job.source)) groups.set(job.source, [])
      groups.get(job.source).push(job)
    }
    const queues = [...groups.values()]
    const picked = []
    const perCompany = new Map()
    let progressed = true
    while (picked.length < max && progressed) {
      progressed = false
      for (const queue of queues) {
        while (queue.length) {
          const job = queue.shift()
          const c = perCompany.get(job.company) || 0
          if (c >= 2) continue
          perCompany.set(job.company, c + 1)
          picked.push(job)
          progressed = true
          break
        }
        if (picked.length >= max) break
      }
    }
    return picked
  }

  return [...select('entry', MAX_ENTRY), ...select('mid', MAX_MID), ...select('senior', MAX_SENIOR)]
}

// ---------------------------------------------------------------- Supabase
function sbHeaders(extra = {}) {
  return {
    apikey: SERVICE_KEY,
    Authorization: `Bearer ${SERVICE_KEY}`,
    'Content-Type': 'application/json',
    ...extra,
  }
}

async function sbGet(path) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: sbHeaders() })
  if (!res.ok) throw new Error(`GET ${path} -> ${res.status} ${await res.text()}`)
  return await res.json()
}

async function sbUpsertJobs(rows) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/jobs?on_conflict=id`, {
    method: 'POST',
    headers: sbHeaders({ Prefer: 'resolution=merge-duplicates,return=minimal' }),
    body: JSON.stringify(rows),
  })
  if (!res.ok) throw new Error(`upsert jobs -> ${res.status} ${await res.text()}`)
}

async function sbDeleteJobs(ids) {
  for (let i = 0; i < ids.length; i += 12) {
    const chunk = ids.slice(i, i + 12)
    const filter = `id=in.(${chunk.map((id) => `"${id}"`).join(',')})`
    const res = await fetch(`${SUPABASE_URL}/rest/v1/jobs?${filter}`, {
      method: 'DELETE',
      headers: sbHeaders({ Prefer: 'return=minimal' }),
    })
    if (!res.ok) throw new Error(`delete jobs -> ${res.status} ${await res.text()}`)
  }
}

async function sbPatchContacts(id, contacts) {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/jobs?id=eq.${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      headers: sbHeaders({ Prefer: 'return=minimal' }),
      body: JSON.stringify({ recruiter_contacts: contacts }),
    },
  )
  if (!res.ok) throw new Error(`patch contacts -> ${res.status} ${await res.text()}`)
}

// ------------------------------------------------------------------ Hunter
const ROLE_RE = /(recruit|talent|hiring|people ops|people operations|human resources|\bhr\b|head of people|founder|co-?founder|ceo|managing director)/i
const GENERIC_LOCAL = /^(info|support|hello|admin|contact|sales|careers|jobs|noreply|no-reply|marketing|billing|press|legal|team|office|hr|help|service)/i

async function hunterDomainSearch(domain) {
  const url = `https://api.hunter.io/v2/domain-search?domain=${encodeURIComponent(domain)}&limit=10&api_key=${encodeURIComponent(HUNTER_KEY)}`
  const res = await fetch(url, { signal: AbortSignal.timeout(30_000) })
  if (!res.ok) {
    const body = (await res.text()).slice(0, 200)
    const err = new Error(`hunter ${res.status}: ${body}`)
    err.status = res.status
    throw err
  }
  const json = await res.json()
  return json.data || {}
}

function pickContacts(data, company) {
  const org = String(data.organization || '').toLowerCase()
  const companyNorm = company.toLowerCase().replace(/[^a-z0-9]/g, '')
  // If Hunter's org name doesn't plausibly match the company, skip to avoid wrong-company emails.
  if (org && companyNorm && !org.replace(/[^a-z0-9]/g, '').includes(companyNorm.slice(0, 8)) && !companyNorm.includes(org.replace(/[^a-z0-9]/g, '').slice(0, 8))) {
    return []
  }
  const emails = (data.emails || []).filter((e) => {
    if (!e.value || !e.value.includes('@')) return false
    if (e.type !== 'personal') return false
    if ((e.confidence ?? 0) < 60) return false
    if (GENERIC_LOCAL.test(e.value.split('@')[0])) return false
    return true
  })
  emails.sort((a, b) => {
    const ar = ROLE_RE.test(a.position || '') ? 1 : 0
    const br = ROLE_RE.test(b.position || '') ? 1 : 0
    return br - ar || (b.confidence ?? 0) - (a.confidence ?? 0)
  })
  return emails.slice(0, 2).map((e) => ({
    name: [e.first_name, e.last_name].filter(Boolean).join(' ') || 'Recruiting Team',
    title: (e.position || 'Recruiter').slice(0, 80),
    email: e.value,
  }))
}

async function sbDeleteExpired() {
  const cutoff = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  const res = await fetch(`${SUPABASE_URL}/rest/v1/jobs?posted_at=lt.${cutoff}`, {
    method: 'DELETE',
    headers: sbHeaders({ Prefer: 'return=representation' }),
  })
  if (!res.ok) {
    console.warn(`[expiry] purge failed: ${res.status} ${(await res.text()).slice(0, 200)}`)
    return 0
  }
  try {
    const rows = await res.json()
    return Array.isArray(rows) ? rows.length : 0
  } catch {
    return 0
  }
}

// -------------------------------------------------------------------- main
async function main() {
  if (!SUPABASE_URL || !SERVICE_KEY) {
    console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.')
    process.exit(1)
  }

  const fetchers = [
    ['wwr', fetchWWR],
    ['himalayas', fetchHimalayas],
    ['remoteok', fetchRemoteOK],
    ['jobicy', fetchJobicy],
    ['workingnomads', fetchWorkingNomads],
    ['remotive', fetchRemotive],
    ['truly', fetchTruly],
    ['remote4africa', fetchRemote4Africa],
  ]

  const normalized = []
  for (const [name, fn] of fetchers) {
    try {
      const raw = await fn()
      console.log(`[ingest] ${name}: ${raw.length} raw listings`)
      for (const r of raw) {
        const n = normalize(r)
        if (n) normalized.push(n)
      }
    } catch (err) {
      console.warn(`[ingest] ${name} failed: ${err.message}`)
    }
  }

  const picked = pickJobs(normalized)
  const counts = picked.reduce((acc, j) => ((acc[j.level] = (acc[j.level] || 0) + 1), acc), {})
  console.log(`[ingest] ${normalized.length} passed filters; picked ${picked.length} jobs`, counts)

  const existing = DRY_RUN ? [] : await sbGet('jobs?select=id,recruiter_contacts')
  const existingContacts = new Map(
    (existing || []).map((r) => [r.id, Array.isArray(r.recruiter_contacts) ? r.recruiter_contacts : []]),
  )

  const rows = picked.map((j) => ({
    id: j.id,
    title: j.title,
    company: j.company,
    company_about: j.company_about,
    location: j.location,
    level: j.level,
    salary: j.salary,
    employment_type: j.employment_type,
    posted_at: j.posted_at,
    description: j.description,
    responsibilities: j.responsibilities,
    requirements: j.requirements,
    skills: j.skills,
    recruiter_contacts: existingContacts.get(j.id) || [],
    apply_url: j.apply_url,
    source: j.source,
    location_scope: j.location_scope,
    company_url: j.company_url,
  }))

  if (DRY_RUN) {
    for (const r of rows) {
      console.log(`${r.level.padEnd(5)} | ${String(r.location_scope).padEnd(10)} | ${r.source.padEnd(17)} | ${r.title.slice(0, 52).padEnd(52)} | ${r.company.slice(0, 20)} | contacts:${r.recruiter_contacts.length}`)
    }
    return
  }

  await sbUpsertJobs(rows)
  console.log(`[ingest] upserted ${rows.length} jobs`)

  const pickedIds = new Set(rows.map((r) => r.id))
  const stale = (existing || []).map((r) => r.id).filter((id) => !pickedIds.has(id))
  if (stale.length) {
    await sbDeleteJobs(stale)
    console.log(`[ingest] removed ${stale.length} stale jobs`)
  }

  if (!DRY_RUN) {
    const expired = await sbDeleteExpired()
    if (expired) console.log(`[expiry] deleted ${expired} job(s) older than 48 hours`)
  }

  if (ENRICH) {
    let used = 0
    for (const job of picked) {
      if (used >= HUNTER_MAX) break
      if ((existingContacts.get(job.id) || []).length > 0) continue
      const domain = companyDomainFromUrl(job._companyUrl)
      if (!domain) continue
      try {
        const data = await hunterDomainSearch(domain)
        const contacts = pickContacts(data, job.company)
        if (contacts.length) {
          await sbPatchContacts(job.id, contacts)
          used++
          console.log(`[hunter] ${job.company} (${domain}) -> ${contacts.length} contact(s)`)
        } else {
          console.log(`[hunter] ${job.company} (${domain}) -> no suitable contacts`)
        }
      } catch (err) {
        console.warn(`[hunter] ${job.company} failed: ${err.message}`)
        if (err.status === 429 || err.status === 402 || err.status === 401) break
      }
      await new Promise((r) => setTimeout(r, 400))
    }
    console.log(`[hunter] enriched ${used} job(s) this run (cap ${HUNTER_MAX})`)
  }
}

main().catch((err) => {
  console.error('[ingest] fatal:', err)
  process.exit(1)
})
