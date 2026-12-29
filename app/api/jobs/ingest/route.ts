import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';

export const maxDuration = 60;

const REGION_TAGS = ['WFA','EMEA','AMER','APAC','NAM','LATAM','EU_UK','US_ONLY','MEA_SSA','UTC_EOR'];

const CATEGORIES = [
  'Technology & Engineering',
  'Design & Creative',
  'Product & Project Management',
  'Marketing & Content',
  'Sales & Business Development',
  'Customer Support & Operations',
  'Finance, Accounting & Legal',
  'Human Resources & Recruiting',
  'Education, Healthcare & Specialized Fields',
];

const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    title: { type: 'STRING' },
    company: { type: 'STRING' },
    url: { type: 'STRING' },
    description: { type: 'STRING' },
    salary: { type: 'STRING' },
    seniority: { type: 'STRING', enum: ['Entry', 'Mid-level', 'Senior'] },
    regions: { type: 'ARRAY', items: { type: 'STRING', enum: REGION_TAGS } },
    category: { type: 'STRING', enum: CATEGORIES },
    tags: { type: 'ARRAY', items: { type: 'STRING' } },
    is_legit: { type: 'BOOLEAN' },
    ats: { type: 'STRING', enum: ['greenhouse', 'lever', 'ashby', 'workable', 'generic'] },
    blueprint: {
      type: 'OBJECT',
      properties: {
        summary: { type: 'STRING' },
        likelyTraits: { type: 'ARRAY', items: { type: 'STRING' } },
        actionSteps: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              step: { type: 'STRING' },
              why: { type: 'STRING' },
              referenceUrl: { type: 'STRING' },
            },
            required: ['step', 'why'],
          },
        },
        keywordGaps: { type: 'ARRAY', items: { type: 'STRING' } },
      },
      required: ['summary', 'likelyTraits', 'actionSteps', 'keywordGaps'],
    },
    suggested_questions: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: ['title', 'company', 'description', 'seniority', 'regions', 'category', 'is_legit', 'blueprint', 'suggested_questions'],
};

async function normalizeWithGemini(rawText: string, urlHint: string): Promise<any> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error('GEMINI_API_KEY missing in Vercel env');

  const prompt = `You are a strict remote job data parser. Analyze the raw job posting and output ONLY valid JSON matching the schema.

RULES:
- Map location to one or more of: ${REGION_TAGS.join(', ')}. If unspecified, use ["WFA"].
- Seniority: Entry | Mid-level | Senior (based on title + description).
- Salary: extract if mentioned; otherwise empty string "".
- Category: one of ${CATEGORIES.join(' | ')}.
- Tags: 3-8 skill/tech keywords.
- is_legit: false if unpaid, commission-only, or obvious scam; else true.
- ats: detect from URL if provided. greenhouse / lever / ashby / workable / generic.
- blueprint.summary: 1-2 sentences describing what a winning applicant looks like.
- blueprint.likelyTraits: 3-5 trait keywords.
- blueprint.actionSteps: 3-5 concrete steps a candidate can take this week. Only include referenceUrl if it's a real, verifiable public URL (company blog, GitHub, case study). Otherwise leave it empty.
- blueprint.keywordGaps: 3-5 terms a strong candidate's CV should contain.
- suggested_questions: 3-4 standard ATS application questions tailored to this role + company.

RAW JOB POSTING:
${rawText}

PROVIDED URL (may be empty):
${urlHint || '(none)'}`;

  const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

  const res = await fetch(geminiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.3,
        responseMimeType: 'application/json',
        responseSchema: RESPONSE_SCHEMA,
      },
    }),
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || `Gemini HTTP ${res.status}`);

  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Gemini returned empty response');

  try {
    return JSON.parse(text);
  } catch (e: any) {
    throw new Error(`Gemini returned invalid JSON: ${e.message}`);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { rawText, url, bypassCode } = body || {};

    if (!rawText || rawText.trim().length < 30) {
      return NextResponse.json({ error: 'Paste a real job posting (at least 30 chars)' }, { status: 400 });
    }

    const expected = process.env.DEV_BYPASS_CODE;
    if (!expected || bypassCode !== expected) {
      return NextResponse.json({ error: 'Invalid bypass code' }, { status: 401 });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !supabaseKey) {
      return NextResponse.json(
        { error: 'Supabase env vars missing (NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY)' },
        { status: 500 }
      );
    }

    const parsed = await normalizeWithGemini(rawText.trim().slice(0, 10000), url?.trim() || '');

    const title = (parsed.title || '').trim();
    const company = (parsed.company || '').trim();
    if (!title || !company) throw new Error('Gemini did not return title/company');

    const finalUrl = (url?.trim() || parsed.url || '').trim();
    const idSource = [company.toLowerCase(), title.toLowerCase(), finalUrl.toLowerCase()].join('|');
    const id = crypto.createHash('sha256').update(idSource).digest('hex').slice(0, 24);

    const row = {
      id,
      title,
      company,
      url: finalUrl,
      source: 'manual',
      description: (parsed.description || '').slice(0, 8000),
      regions: parsed.regions && parsed.regions.length ? parsed.regions : ['WFA'],
      seniority: parsed.seniority || 'Mid-level',
      years_required: null,
      salary: (parsed.salary || '').trim() || null,
      category: parsed.category || 'Technology & Engineering',
      posted_at: new Date().toISOString(),
      vacancies: null,
      is_legit: parsed.is_legit !== false,
      tags: parsed.tags || [],
      ats: parsed.ats || 'generic',
      blueprint: parsed.blueprint || null,
      suggested_questions: parsed.suggested_questions || [],
      raw_source: rawText.slice(0, 8000),
      updated_at: new Date().toISOString(),
    };

    const upsertRes = await fetch(`${supabaseUrl}/rest/v1/jobs?on_conflict=id`, {
      method: 'POST',
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=representation',
      },
      body: JSON.stringify([row]),
    });

    if (!upsertRes.ok) {
      const txt = await upsertRes.text();
      throw new Error(`Supabase upsert failed: HTTP ${upsertRes.status} ${txt.slice(0, 300)}`);
    }

    const saved = await upsertRes.json();
    return NextResponse.json({ ok: true, job: saved[0] || row });
  } catch (e: any) {
    console.error('Ingest error:', e);
    return NextResponse.json({ error: e.message || 'Ingest failed' }, { status: 500 });
  }
}

export async function GET() {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!supabaseUrl || !supabaseKey) return NextResponse.json({ count: 0 });
    const res = await fetch(`${supabaseUrl}/rest/v1/jobs?select=id`, {
      headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` },
      cache: 'no-store',
    });
    if (!res.ok) return NextResponse.json({ count: 0 });
    const rows = await res.json();
    return NextResponse.json({ count: Array.isArray(rows) ? rows.length : 0 });
  } catch {
    return NextResponse.json({ count: 0 });
  }
}
