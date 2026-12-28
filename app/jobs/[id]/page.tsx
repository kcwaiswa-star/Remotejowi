'use client';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { doc, setDoc, arrayUnion, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/components/AuthProvider';
import type { Job } from '@/lib/types';
import { ArrowLeft, Sparkles, Bookmark, ExternalLink, Loader2 } from 'lucide-react';
import Link from 'next/link';
import toast from 'react-hot-toast';

type SupabaseJobRow = {
  id: string; title: string; company: string; url: string;
  source: string | null; description: string | null;
  regions: string[] | null; seniority: string | null;
  years_required: string | null; salary: string | null;
  category: string | null; posted_at: string; vacancies: number | null;
  is_legit: boolean | null; tags: string[] | null;
};

function mapRow(r: SupabaseJobRow): Job {
  return {
    id: r.id, title: r.title, company: r.company, url: r.url,
    source: r.source || 'supabase',
    description: r.description || '',
    regions: (r.regions || ['WFA']) as any,
    seniority: (r.seniority || 'Mid-level') as any,
    yearsRequired: r.years_required, salary: r.salary,
    category: r.category || 'Other', postedAt: r.posted_at,
    vacancies: r.vacancies, isLegit: r.is_legit !== false,
    tags: r.tags || [],
  };
}

export default function JobDetail() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [job, setJob] = useState<Job | null>(null);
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
        const rows: SupabaseJobRow[] = await res.json();
        if (rows.length) setJob(mapRow(rows[0]));
      } catch (e: any) {
        setError(e.message || 'Failed to load job');
      }
      setLoading(false);
    })();
  }, [id]);

  async function saveToLearningList() {
    if (!user) { toast.error('Sign in first'); return; }
    await setDoc(doc(db, 'users', user.uid), {
      learningList: arrayUnion(id), updatedAt: serverTimestamp(),
    }, { merge: true });
    toast.success('Saved to Learning List');
  }

  if (loading) return <div className="max-w-4xl mx-auto p-8"><Loader2 className="animate-spin" /></div>;
  if (error) return <div className="p-8 text-center text-red-400">{error}</div>;
  if (!job) return <div className="p-8 text-center text-slate-500">Job not found.</div>;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <Link href="/jobs" className="inline-flex items-center gap-2 text-slate-400 hover:text-white mb-6 text-sm">
        <ArrowLeft size={16} /> Back to jobs
      </Link>

      <div className="glass rounded-2xl p-6 mb-6">
        <h1 className="text-2xl font-extrabold mb-2">{job.title}</h1>
        <p className="text-slate-300 mb-4">
          {job.company} · {job.seniority} · {job.salary || 'Not disclosed'}
        </p>
        <div className="flex flex-wrap gap-2 mb-4">
          {job.regions.map((r) => (
            <span key={r} className="text-xs px-2 py-1 rounded-md bg-brand-500/10 text-brand-300 border border-brand-500/20">
              {r}
            </span>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={job.url} target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-brand-500 hover:bg-brand-600 text-white font-semibold text-sm">
            Apply <ExternalLink size={14} />
          </a>
          <button onClick={saveToLearningList}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-700 hover:bg-slate-800 text-sm">
            <Bookmark size={14} /> Save to Learning List
          </button>
        </div>
      </div>

      <div className="glass rounded-2xl p-6">
        <h2 className="font-bold mb-3">Description</h2>
        <div className="prose prose-invert prose-sm max-w-none text-slate-300 whitespace-pre-wrap">
          {(job.description || '').replace(/<[^>]*>/g, '').slice(0, 4000)}
        </div>
      </div>
    </div>
  );
}
