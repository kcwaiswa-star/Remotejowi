import Parser from 'rss-parser';
import crypto from 'crypto';

const rss = new Parser();

const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

if (!SUPABASE_URL || !SUPABASE_KEY) {
  throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
}

const UA = 'RemotejowiBot/1.0 (+https://remotejowi.vercel.app)';

async function fetchJson(url, timeout = 20000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, Accept: 'application/json' },
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
    return res.json();
  } finally {
    clearTimeout(t);
  }
}

async function fetchText(url, timeout = 20000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, Accept: 'application/rss+xml, application/xml, text/xml, */*' },
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
    return res.text();
  } finally {
    clearTimeout(t);
  }
}

function guessRegions(text = '') {
  const t = text.toLowerCase();
  const out = new Set();
  if (/worldwide|anywhere|global|work from anywhere/.test(t)) out.add('WFA');
  if (/emea|europe.*middle east|middle east/.test(t)) out.add('EMEA');
  if (/latam|latin america/.test(t)) out.add('LATAM');
  if (/apac|asia[- ]pacific/.test(t)) out.add('APAC');
  if (/north america|usa|us only|us-only|united states/.test(t)) out.add('US_ONLY');
  if (/nam\b/.test(t)) out.add('NAM');
  if (/eu\b|uk\b|european union|united kingdom/.test(t)) out.add('EU_UK');
  if (/africa|mea|sub[- ]saharan/.test(t)) out.add('MEA_SSA');
  if (/eor|employer of record/.test(t)) out.add('UTC_EOR');
  if (!out.size) out.add('WFA');
  return [...out];
}

function guessSeniority(text = '') {
  const t = text.toLowerCase();
  if (/\b(intern|junior|entry|graduate|associate|trainee)\b/.test(t)) return 'Entry';
  if (/\b(senior|staff|principal|lead|head|director|architect)\b/.test(t)) return 'Senior';
  return 'Mid-level';
}

function guessCategory(text = '') {
  const t = text.toLowerCase();
  if (/(engineer|developer|sre|devops|software|backend|frontend|full.?stack|data|ml|ai|security)/.test(t))
    return 'Technology & Engineering';
  if (/(designer|ux|ui|creative|brand)/.test(t)) return 'Design & Creative';
  if (/(product manager|project manager|scrum|pmo)/.test(t)) return 'Product & Project Management';
  if (/(marketing|content|seo|growth|copywriter|social media)/.test(t)) return 'Marketing & Content';
  if (/(sales|business development|account executive|bdm)/.test(t)) return 'Sales & Business Development';
  if (/(support|customer|ops|operations|success)/.test(t)) return 'Customer Support & Operations';
  if (/(finance|account|legal|paralegal|counsel)/.test(t)) return 'Finance, Accounting & Legal';
  if (/(recruiter|talent|hr\b|people)/.test(t)) return 'Human Resources & Recruiting';
  return 'Education, Healthcare & Specialized Fields';
}

function toSafeIso(dateStr) {
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return new Date().toISOString();
    return d.toISOString();
  } catch {
    return new Date().toISOString();
  }
}

function normalizeCommon(raw, source) {
  const title = (raw.title || raw.position || raw.job_title || '').trim();
  const company = (raw.company || raw.company_name || raw.companyName || raw.organization || '').trim();
  const description = (raw.description || raw.descriptionHtml || raw.description_html || raw.content || '').slice(0, 8000);
  const url = raw.url || raw.url_original || raw.application_url || raw.link || '';
  const postedAtRaw =
    raw.pubDate || raw.published_at || raw.publishedAt || raw.published || raw.created_at || raw.date || new Date().toISOString();
  const blob = `${title} ${description}`;

  const key = `${company}|${title}|${source}`.toLowerCase().replace(/\s+/g, '-');
  const id = crypto.createHash('md5').update(key).digest('hex').slice(0, 24);

  return {
    id,
    title,
    company,
    description,
    url,
    source,
    regions: guessRegions(blob + ' ' + (raw.location || '') + ' ' + (raw.candidate_required_location || '')),
    seniority: guessSeniority(title + ' ' + description),
    years_required: null,
    salary: raw.salary || raw.salary_range || raw.salaryRange || null,
    category: guessCategory(title + ' ' + description),
    posted_at: toSafeIso(postedAtRaw),
    vacancies: null,
    is_legit: true,
    tags: [],
    updated_at: new Date().toISOString(),
  };
}

async function fetchHimalayas() {
  const json = await fetchJson('https://himalayas.app/jobs/api?limit=20&offset=0');
  const items = json.jobs || json.data || [];
  return items.map((j) =>
    normalizeCommon(
      {
        title: j.title,
        company: j.companyName || j.company,
        description: j.description || j.excerpt || '',
        url: j.applicationLink || j.url,
        pubDate: j.pubDate || j.publishedAt,
        location: j.locationRestriction,
        salary: j.salaryRange ? `${j.salaryRange}` : null,
      },
      'himalayas'
    )
  );
}

async function fetchJobicy() {
  let json;
  try {
    json = await fetchJson('https://jobicy.com/api/v2/remote-jobs?count=50');
  } catch {
    json = await fetchJson('https://jobicy.com/api/jobs?count=50');
  }
  return (json.jobs || []).map((j) =>
    normalizeCommon(
      {
        title: j.jobTitle,
        company: j.companyName,
        description: j.jobDescription || j.jobExcerpt,
        url: j.url,
        pubDate: j.pubDate,
        location: j.jobGeo,
        salary: j.annualSalaryMin ? `$${j.annualSalaryMin}-$${j.annualSalaryMax}` : null,
      },
      'jobicy'
    )
  );
}

async function fetchRemoteOK() {
  const json = await fetchJson('https://remoteok.com/api');
  return (Array.isArray(json) ? json : [])
    .filter((j) => j.id && j.position)
    .map((j) =>
      normalizeCommon(
        {
          title: j.position,
          company: j.company,
          description: j.description,
          url: j.apply_url || j.url,
          pubDate: j.date,
          location: j.location,
          salary: j.salary_min ? `$${j.salary_min}-$${j.salary_max}` : null,
        },
        'remoteok'
      )
    );
}

async function fetchRemotive() {
  const json = await fetchJson('https://remotive.com/api/remote-jobs?limit=20');
  return (json.jobs || []).map((j) =>
    normalizeCommon(
      {
        title: j.title,
        company: j.company_name,
        description: j.description,
        url: j.url,
        pubDate: j.publication_date,
        location: j.candidate_required_location,
        salary: j.salary || null,
      },
      'remotive'
    )
  );
}

async function fetchArbeitnow() {
  const json = await fetchJson('https://arbeitnow.com/api/job-board-api');
  return (json.data || []).map((j) =>
    normalizeCommon(
      {
        title: j.title,
        company: j.company_name,
        description: j.description,
        url: j.url,
        pubDate: j.created_at,
        location: j.location,
      },
      'arbeitnow'
    )
  );
}

// FIXED: fetch RSS as text ourselves, then parse with parseString
// (avoids rss-parser's broken parseURL(url, {headers}) signature)
async function fetchWWR() {
  const xml = await fetchText('https://weworkremotely.com/remote-jobs.rss');
  const feed = await rss.parseString(xml);
  return (feed.items || []).map((it) =>
    normalizeCommon(
      {
        title: it.title,
        company: it.creator,
        description: it.contentSnippet || it.content,
        url: it.link,
        pubDate: it.isoDate,
        location: (it.categories || []).join(' '),
      },
      'weworkremotely'
    )
  );
}

async function upsertToSupabase(jobs) {
  if (!jobs.length) return 0;
  const map = new Map();
  for (const j of jobs) {
    if (!j.title || !j.company || !j.url || !j.id) continue;
    map.set(j.id, j);
  }
  const rows = [...map.values()];
  let inserted = 0;
  const chunkSize = 200;

  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    const res = await fetch(`${SUPABASE_URL}/rest/v1/jobs?on_conflict=id`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify(chunk),
    });
    if (!res.ok) {
      const txt = await res.text();
      throw new Error(`Supabase upsert failed: HTTP ${res.status} ${txt.slice(0, 300)}`);
    }
    inserted += chunk.length;
  }
  return inserted;
}

async function run() {
  console.log('Scraper started. Target Supabase host:', SUPABASE_URL.replace(/^https?:\/\//, ''));
  const tasks = [
    ['himalayas', fetchHimalayas],
    ['jobicy', fetchJobicy],
    ['remoteok', fetchRemoteOK],
    ['remotive', fetchRemotive],
    ['arbeitnow', fetchArbeitnow],
    ['wwr', fetchWWR],
  ];

  for (const [name, fn] of tasks) {
    try {
      const jobs = await fn();
      const n = await upsertToSupabase(jobs);
      console.log(`✓ ${name}: ${n} jobs`);
    } catch (err) {
      console.error(`✗ ${name}:`, err.message);
    }
  }
  console.log('Done.');
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
