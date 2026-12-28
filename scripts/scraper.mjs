import admin from 'firebase-admin';
import Parser from 'rss-parser';
import crypto from 'crypto';

const rss = new Parser();

function loadServiceAccount() {
  const raw = (process.env.FIREBASE_SERVICE_ACCOUNT_BASE64 || '').trim();
  if (!raw) throw new Error('FIREBASE_SERVICE_ACCOUNT_BASE64 is missing');

  let parsed;
  // If raw JSON was pasted by mistake, handle it
  if (raw.startsWith('{')) {
    parsed = JSON.parse(raw);
  } else {
    const clean = raw.replace(/^\uFEFF/, '').replace(/\s+/g, '');
    const decoded = Buffer.from(clean, 'base64').toString('utf8').replace(/^\uFEFF/, '');
    try {
      parsed = JSON.parse(decoded);
    } catch (e) {
      console.error('Decoded text starts with:', JSON.stringify(decoded.slice(0, 120)));
      throw e;
    }
  }

  if (parsed.private_key) {
    parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
  }
  return parsed;
}

const SA = loadServiceAccount();

admin.initializeApp({
  credential: admin.credential.cert(SA),
  projectId: SA.project_id,
});
const db = admin.firestore();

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

function normalizeCommon(raw, source) {
  const title = (raw.title || raw.position || raw.job_title || '').trim();
  const company = (raw.company || raw.company_name || raw.companyName || raw.organization || '').trim();
  const description = (raw.description || raw.descriptionHtml || raw.description_html || raw.content || '').slice(0, 8000);
  const url = raw.url || raw.url_original || raw.application_url || raw.link || '';
  const postedAtRaw =
    raw.pubDate || raw.published_at || raw.publishedAt || raw.published || raw.created_at || raw.date || new Date().toISOString();
  const blob = `${title} ${description}`;

  return {
    title,
    company,
    description,
    url,
    source,
    regions: guessRegions(blob + ' ' + (raw.location || '') + ' ' + (raw.candidate_required_location || '')),
    seniority: guessSeniority(title + ' ' + description),
    yearsRequired: null,
    salary: raw.salary || raw.salary_range || raw.salaryRange || null,
    category: guessCategory(title + ' ' + description),
    postedAt: new Date(postedAtRaw).toISOString(),
    vacancies: null,
    isLegit: true,
    tags: [],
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
  const json = await fetchJson('https://jobicy.com/api/v2/remote-jobs?count=50');
  return (json.jobs || []).map((j) =>
    normalizeCommon(
      {
        title: j.jobTitle,
        company: j.companyName,
        description: j.jobDescription,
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

async function fetchWWR() {
  const feed = await rss.parseURL('https://weworkremotely.com/remote-jobs.rss', {
    headers: { 'User-Agent': UA },
  });
  return (feed.items || []).map((it) =>
    normalizeCommon(
      {
        title: it.title,
        company: it.creator,
        description: it.contentSnippet || it.content,
        url: it.link,
        pubDate: it.isoDate,
        location: it.categories?.join(' '),
      },
      'weworkremotely'
    )
  );
}

function jobId(j) {
  const key = `${j.company}|${j.title}|${j.source}`.toLowerCase().replace(/\s+/g, '-');
  return crypto.createHash('md5').update(key).digest('hex').slice(0, 24);
}

async function upsert(jobs) {
  const seen = new Set();
  let batch = db.batch();
  let writes = 0;
  for (const j of jobs) {
    if (!j.title || !j.company || !j.url) continue;
    const id = jobId(j);
    if (seen.has(id)) continue;
    seen.add(id);
    const ref = db.collection('jobs').doc(id);
    batch.set(ref, { ...j, id, updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
    writes++;
    if (writes >= 450) {
      await batch.commit();
      batch = db.batch();
      writes = 0;
    }
  }
  if (writes > 0) await batch.commit();
  return seen.size;
}

async function run() {
  console.log('Using Firebase project:', SA.project_id);
  const results = [];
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
      const n = await upsert(jobs);
      console.log(`✓ ${name}: ${n} jobs`);
      results.push({ name, count: n });
    } catch (err) {
      console.error(`✗ ${name}:`, err.message);
      results.push({ name, error: err.message });
    }
  }

  await db.collection('meta').doc('scrape-runs').set(
    { lastRun: admin.firestore.FieldValue.serverTimestamp(), results },
    { merge: true }
  );
  console.log('Done.');
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
