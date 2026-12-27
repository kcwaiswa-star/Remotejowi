import Link from 'next/link';
import { Clock, Building2, DollarSign } from 'lucide-react';
import type { Job } from '@/lib/types';

const REGION_LABEL: Record<string, string> = {
  WFA: '🌍 WFA', EMEA: 'EMEA', AMER: 'AMER', APAC: 'APAC', NAM: 'NAM',
  LATAM: 'LATAM', EU_UK: 'EU / UK', US_ONLY: 'US-Only', MEA_SSA: 'MEA / SSA', UTC_EOR: 'UTC / EOR',
};

export default function JobCard({ job }: { job: Job }) {
  const ago = timeAgo(job.postedAt);
  return (
    <Link
      href={`/jobs/${job.id}`}
      className="glass rounded-2xl p-5 hover:border-brand-500/50 transition group flex flex-col"
    >
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="min-w-0">
          <h3 className="font-bold group-hover:text-brand-300 transition line-clamp-2">
            {job.title}
          </h3>
          <div className="flex items-center gap-1.5 text-slate-400 text-sm mt-1">
            <Building2 size={13} /> {job.company}
          </div>
        </div>
        <span className="text-[10px] uppercase tracking-wider px-2 py-1 rounded-md bg-slate-800 text-slate-400 shrink-0">
          {job.seniority}
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5 mb-3">
        {(job.regions || []).slice(0, 3).map((r) => (
          <span
            key={r}
            className="text-[11px] px-2 py-0.5 rounded-md bg-brand-500/10 text-brand-300 border border-brand-500/20"
          >
            {REGION_LABEL[r] || r}
          </span>
        ))}
      </div>

      <div className="mt-auto flex items-center justify-between text-xs text-slate-400">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1">
            <DollarSign size={12} />
            {job.salary || 'Not disclosed'}
          </span>
          <span className="flex items-center gap-1">
            <Clock size={12} />
            {ago}
          </span>
        </div>
        <span className="text-slate-500 truncate max-w-[80px]">{job.source}</span>
      </div>
    </Link>
  );
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const h = Math.floor(diff / 3600000);
  if (h < 1) return 'just now';
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}
