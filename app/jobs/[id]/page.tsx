'use client';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Sparkles, ExternalLink, Loader2, Bookmark } from 'lucide-react';

const REGION_LABEL: Record<string, string> = {
  WFA: '🌍 WFA', EMEA: 'EMEA', AMER: 'AMER', APAC: 'APAC', NAM: 'NAM',
  LATAM: 'LATAM', EU_UK: 'EU / UK', US_ONLY: 'US-Only', MEA_SSA: 'MEA / SSA', UTC_EOR: 'UTC / EOR',
};

type Row = {
  id: string;
  title: string;
  company: string;
  url: string;
  source: string | null;
  description: string | null;
  regions: string[] | null;
  seniority: string | null;
  salary: string | null;
  category: string | null;
  posted_at: string;
  is_legit: boolean | null;
  tags: string[] | null;
  ats: string | null;
  blueprint: any;
  suggested_questions: any;
};

export default function JobDetail() {
  const { id } = useParams<{ id: string }>();
  const [row, setRow] = useState<Row | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const supaUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
        const supaKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
        if (!supaUrl || !supaKey) throw new Error('Supabase env vars missing');
        const res = await fetch(
          `${supaUrl}/rest/v1/jobs?id=eq.${encodeURIComponent(id)}&select=*&limit=1`,
          { headers: { apikey: supaKey, Authorization: `Bearer ${supaKey}` }, cache: 'no-store' }
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const rows: Row[] = await res.json();
        if (rows.length) setRow(rows[0]);
      } catch (e: any) {
        setError(e.message || 'Failed to load job');
      }
      setLoading(false);
    })();
  }, [id]);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto p-8 flex items-center gap-2 text-slate-400">
        <Loader2 className="animate-spin" size={20} /> Loading job...
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-4xl mx-auto p-8 text-center text-red-400">
        <p className="mb-2 font-semibold">Error loading job</p>
        <p className="text-xs">{error}</p>
        <Link href="/jobs" className="inline-block mt-4 text-brand-400 hover:underline">← Back to jobs</Link>
      </div>
    );
  }

  if (!row) {
    return (
      <div className="max-w-4xl mx-auto p-8 text-center text-slate-500">
        <p className="mb-4">Job not found.</p>
        <Link href="/jobs" className="text-brand-400 hover:underline">← Back to jobs</Link>
      </div>
    );
  }

  const bp = row.blueprint;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <Link href="/jobs" className="inline-flex items-center gap-2 text-slate-400 hover:text-white mb-6 text-sm">
        <ArrowLeft size={16} /> Back to jobs
      </Link>

      <div className="glass rounded-2xl p-6 mb-6">
        <h1 className="text-2xl font-extrabold mb-2">{row.title}</h1>
        <p className="text-slate-300 mb-4">
          {row.company}
          {row.seniority && <> · {row.seniority}</>}
          {row.salary && <> · {row.salary}</>}
        </p>
        <div className="flex flex-wrap gap-2 mb-4">
          {(row.regions || []).map((r) => (
            <span key={r} className="text-xs px-2 py-1 rounded-md bg-brand-500/10 text-brand-300 border border-brand-500/20">
              {REGION_LABEL[r] || r}
            </span>
          ))}
          {row.category && (
            <span className="text-xs px-2 py-1 rounded-md bg-slate-800 text-slate-300">{row.category}</span>
          )}
          {row.ats && (
            <span className="text-xs px-2 py-1 rounded-md bg-blue-500/20 text-blue-300 border border-blue-500/30">
              ATS: {row.ats}
            </span>
          )}
        </div>
        {row.url && (
          <div className="flex flex-wrap gap-2">
            <a
              href={row.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-brand-500 hover:bg-brand-600 text-white font-semibold text-sm"
            >
              Apply <ExternalLink size={14} />
            </a>
          </div>
        )}
      </div>

      {bp ? (
        <div className="glass rounded-2xl p-6 mb-6">
          <h2 className="font-bold flex items-center gap-2 mb-4">
            <Sparkles size={16} className="text-brand-400" /> Winner Blueprint
          </h2>

          <p className="text-slate-300 text-sm mb-4">{bp.summary}</p>

          {bp.likelyTraits?.length > 0 && (
            <div className="mb-4">
              <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-2">Winning traits</div>
              <div className="flex flex-wrap gap-2">
                {bp.likelyTraits.map((t: string, i: number) => (
                  <span key={i} className="text-xs px-2 py-1 rounded-md bg-slate-800 text-slate-300">{t}</span>
                ))}
              </div>
            </div>
          )}

          {bp.actionSteps?.length > 0 && (
            <div className="mb-4">
              <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-2">Action steps</div>
              <ol className="space-y-2 text-sm text-slate-300">
                {bp.actionSteps.map((s: any, i: number) => (
                  <li key={i} className="flex gap-2">
                    <span className="text-brand-400 font-bold">{i + 1}.</span>
                    <div>
                      <span className="font-medium">{s.step}</span>
                      <span className="text-slate-500"> — {s.why}</span>
                      {s.referenceUrl && (
                        <a
                          href={s.referenceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ml-1 text-brand-400 hover:underline text-xs"
                        >
                          (source)
                        </a>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {bp.keywordGaps?.length > 0 && (
            <div>
              <div className="text-[10px] uppercase tracking-wider text-amber-400 mb-2">Keywords to add to CV</div>
              <div className="flex flex-wrap gap-2">
                {bp.keywordGaps.map((k: string, i: number) => (
                  <span key={i} className="text-xs px-2 py-1 rounded-md bg-amber-500/10 text-amber-300 border border-amber-500/20">
                    {k}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="glass rounded-2xl p-6 mb-6">
          <h2 className="font-bold mb-2">Winner Blueprint</h2>
          <p className="text-slate-500 text-sm">No blueprint stored for this job. Re-ingest with /ingest to generate one.</p>
        </div>
      )}

      {Array.isArray(row.suggested_questions) && row.suggested_questions.length > 0 && (
        <div className="glass rounded-2xl p-6 mb-6">
          <h2 className="font-bold mb-3">Likely ATS questions</h2>
          <ul className="space-y-1.5 text-sm text-slate-300">
            {(row.suggested_questions as string[]).map((q, i) => (
              <li key={i}>• {q}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="glass rounded-2xl p-6">
        <h2 className="font-bold mb-3">Description</h2>
        <div className="text-slate-300 text-sm whitespace-pre-wrap">
          {(row.description || '').slice(0, 4000)}
        </div>
      </div>
    </div>
  );
}
