'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Zap, Loader2, CheckCircle2, AlertCircle, ExternalLink, Copy, ArrowLeft } from 'lucide-react';

const REGION_LABEL: Record<string, string> = {
  WFA: '🌍 WFA', EMEA: 'EMEA', AMER: 'AMER', APAC: 'APAC', NAM: 'NAM',
  LATAM: 'LATAM', EU_UK: 'EU / UK', US_ONLY: 'US-Only', MEA_SSA: 'MEA / SSA', UTC_EOR: 'UTC / EOR',
};

export default function IngestPage() {
  const [rawText, setRawText] = useState('');
  const [url, setUrl] = useState('');
  const [bypassCode, setBypassCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');
  const [count, setCount] = useState<number | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('rj_dev_bypass');
      if (saved) setBypassCode(saved);
    }
    refreshCount();
  }, []);

  async function refreshCount() {
    try {
      const r = await fetch('/api/jobs/ingest', { cache: 'no-store' });
      const d = await r.json();
      setCount(d.count ?? 0);
    } catch { /* noop */ }
  }

  async function submit() {
    setError('');
    setResult(null);
    if (!rawText.trim() || rawText.trim().length < 30) {
      setError('Paste the full job description (at least 30 characters)');
      return;
    }
    if (!bypassCode.trim()) {
      setError('Enter your bypass code');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/jobs/ingest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawText, url: url.trim(), bypassCode: bypassCode.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed');
      setResult(data.job);
      if (typeof window !== 'undefined') localStorage.setItem('rj_dev_bypass', bypassCode.trim());
      setUrl('');
      refreshCount();
    } catch (e: any) {
      setError(e.message || 'Something went wrong');
    }
    setLoading(false);
  }

  function copyId() {
    if (!result?.id) return;
    navigator.clipboard.writeText(result.id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1500);
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <Link href="/jobs" className="inline-flex items-center gap-2 text-slate-400 hover:text-white mb-6 text-sm">
        <ArrowLeft size={16} /> Back to jobs
      </Link>

      <div className="mb-6">
        <h1 className="text-3xl font-extrabold mb-2 flex items-center gap-2">
          <Zap size={28} className="text-brand-400" /> Ingest a Job
        </h1>
        <p className="text-slate-400">
          Paste any job posting. AI normalizes it, generates a Winner Blueprint, and saves to the database.
        </p>
        {count !== null && (
          <p className="text-xs text-slate-500 mt-2">Currently {count} job{count === 1 ? '' : 's'} in the database</p>
        )}
      </div>

      <div className="glass rounded-2xl p-6 mb-6">
        <div className="grid md:grid-cols-2 gap-3 mb-3">
          <div>
            <label className="text-xs uppercase tracking-wider text-slate-500 mb-1 block">Bypass code *</label>
            <input
              type="password"
              value={bypassCode}
              onChange={(e) => setBypassCode(e.target.value)}
              placeholder="DEV_BYPASS_CODE"
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 focus:border-brand-500 outline-none text-sm font-mono"
            />
          </div>
          <div>
            <label className="text-xs uppercase tracking-wider text-slate-500 mb-1 block">Job URL (optional)</label>
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://boards.greenhouse.io/..."
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 focus:border-brand-500 outline-none text-sm"
            />
          </div>
        </div>

        <div className="mb-3">
          <label className="text-xs uppercase tracking-wider text-slate-500 mb-1 block">
            Raw job posting text *
          </label>
          <textarea
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            rows={12}
            placeholder={`Paste the full job description here. Include title, company, location, and body text.

Example:
Senior Frontend Engineer
Stripe · Remote (US)
$160k-$220k

We're looking for an engineer to work on our checkout flow. You'll own...`}
            className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 focus:border-brand-500 outline-none text-sm resize-y font-mono"
          />
          <p className="text-xs text-slate-500 mt-1">{rawText.length} chars (need ≥30)</p>
        </div>

        <button
          onClick={submit}
          disabled={loading}
          className="px-5 py-2.5 rounded-lg bg-brand-500 hover:bg-brand-600 disabled:opacity-50 text-white font-semibold text-sm inline-flex items-center gap-2"
        >
          {loading ? (<><Loader2 size={14} className="animate-spin" /> Normalizing with AI...</>) : (<><Zap size={14} /> Normalize & Save</>)}
        </button>

        {error && (
          <div className="mt-3 rounded-lg bg-red-500/10 border border-red-500/30 p-3 text-sm text-red-300 flex items-start gap-2">
            <AlertCircle size={16} className="shrink-0 mt-0.5" /> {error}
          </div>
        )}
      </div>

      {result && (
        <div className="glass rounded-2xl p-6 border-brand-500/40">
          <div className="flex items-center gap-2 mb-4">
            <CheckCircle2 size={18} className="text-brand-400" />
            <span className="font-bold text-brand-300">Saved to database</span>
          </div>

          <h2 className="text-xl font-extrabold mb-1">{result.title}</h2>
          <p className="text-slate-300 mb-3">{result.company}</p>

          <div className="flex flex-wrap gap-2 mb-4">
            <span className="text-xs px-2 py-1 rounded-md bg-slate-800 text-slate-300">{result.seniority}</span>
            <span className="text-xs px-2 py-1 rounded-md bg-slate-800 text-slate-300">{result.category}</span>
            <span className="text-xs px-2 py-1 rounded-md bg-blue-500/20 text-blue-300 border border-blue-500/30">ATS: {result.ats}</span>
            {result.is_legit === false && (
              <span className="text-xs px-2 py-1 rounded-md bg-red-500/20 text-red-300 border border-red-500/30">⚠ Not legit</span>
            )}
            {result.salary && (
              <span className="text-xs px-2 py-1 rounded-md bg-slate-800 text-slate-300">{result.salary}</span>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5 mb-4">
            {(result.regions || []).map((r: string) => (
              <span key={r} className="text-[11px] px-2 py-0.5 rounded-md bg-brand-500/10 text-brand-300 border border-brand-500/20">
                {REGION_LABEL[r] || r}
              </span>
            ))}
          </div>

          <div className="rounded-lg bg-slate-900 border border-slate-800 p-3 mb-4">
            <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-1">Job ID</div>
            <div className="flex items-center gap-2">
              <code className="text-xs text-slate-300 font-mono truncate">{result.id}</code>
              <button onClick={copyId} className="p-1 rounded hover:bg-slate-800">
                <Copy size={12} className={copiedId ? 'text-brand-400' : 'text-slate-400'} />
              </button>
            </div>
          </div>

          {result.blueprint && (
            <div className="mb-4">
              <h3 className="font-bold mb-2 flex items-center gap-2"><Zap size={14} className="text-brand-400" /> Winner Blueprint</h3>
              <p className="text-sm text-slate-300 mb-3">{result.blueprint.summary}</p>

              {result.blueprint.likelyTraits?.length > 0 && (
                <div className="mb-3">
                  <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-1">Winning traits</div>
                  <div className="flex flex-wrap gap-2">
                    {result.blueprint.likelyTraits.map((t: string, i: number) => (
                      <span key={i} className="text-xs px-2 py-1 rounded-md bg-slate-800 text-slate-300">{t}</span>
                    ))}
                  </div>
                </div>
              )}

              {result.blueprint.actionSteps?.length > 0 && (
                <div className="mb-3">
                  <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-1">Action steps</div>
                  <ol className="space-y-1.5 text-sm text-slate-300">
                    {result.blueprint.actionSteps.map((s: any, i: number) => (
                      <li key={i} className="flex gap-2">
                        <span className="text-brand-400 font-bold">{i + 1}.</span>
                        <div>
                          <span className="font-medium">{s.step}</span>
                          <span className="text-slate-500"> — {s.why}</span>
                          {s.referenceUrl && (
                            <a href={s.referenceUrl} target="_blank" rel="noopener noreferrer" className="ml-1 text-brand-400 hover:underline text-xs">
                              (source)
                            </a>
                          )}
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {result.blueprint.keywordGaps?.length > 0 && (
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-amber-400 mb-1">Keywords to add to CV</div>
                  <div className="flex flex-wrap gap-2">
                    {result.blueprint.keywordGaps.map((k: string, i: number) => (
                      <span key={i} className="text-xs px-2 py-1 rounded-md bg-amber-500/10 text-amber-300 border border-amber-500/20">{k}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {result.suggested_questions?.length > 0 && (
            <div className="mb-4">
              <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-1">Likely ATS questions</div>
              <ul className="space-y-1 text-sm text-slate-300">
                {result.suggested_questions.map((q: string, i: number) => (
                  <li key={i}>• {q}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Link href={`/jobs/${result.id}`} className="px-4 py-2 rounded-lg bg-brand-500 hover:bg-brand-600 text-white font-semibold text-sm inline-flex items-center gap-2">
              View this job <ExternalLink size={12} />
            </Link>
            <button onClick={() => { setResult(null); setRawText(''); }} className="px-4 py-2 rounded-lg border border-slate-700 hover:bg-slate-800 text-sm">
              Ingest another
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
