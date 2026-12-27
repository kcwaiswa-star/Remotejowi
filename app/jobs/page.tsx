'use client';
import { useEffect, useState } from 'react';
import { collection, getDocs, query, orderBy, limit } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { Job } from '@/lib/types';
import JobCard from '@/components/JobCard';
import { Search, Filter, Loader2 } from 'lucide-react';

const REGIONS = ['All','WFA','EMEA','AMER','APAC','NAM','LATAM','EU_UK','US_ONLY','MEA_SSA','UTC_EOR'];

export default function JobsPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [region, setRegion] = useState('All');

  useEffect(() => {
    (async () => {
      try {
        const q = query(collection(db, 'jobs'), orderBy('postedAt', 'desc'), limit(120));
        const snap = await getDocs(q);
        setJobs(snap.docs.map((d) => ({ ...(d.data() as Job), id: d.id })));
      } catch (e) {
        console.error('Failed to load jobs:', e);
      }
      setLoading(false);
    })();
  }, []);

  const filtered = jobs.filter((j) => {
    const okRegion = region === 'All' || (j.regions || []).includes(region as any);
    const s = search.toLowerCase();
    const okSearch =
      !s ||
      j.title.toLowerCase().includes(s) ||
      j.company.toLowerCase().includes(s) ||
      (j.tags || []).some((t) => t.toLowerCase().includes(s));
    return okRegion && okSearch;
  });

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-extrabold mb-2">Remote jobs</h1>
      <p className="text-slate-400 mb-6">{jobs.length} roles · refreshed every 30 min</p>

      <div className="flex flex-col md:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title, company, skill..."
            className="w-full pl-10 pr-4 py-3 rounded-xl bg-slate-900 border border-slate-800 focus:border-brand-500 outline-none transition"
          />
        </div>
        <select
          value={region}
          onChange={(e) => setRegion(e.target.value)}
          className="px-4 py-3 rounded-xl bg-slate-900 border border-slate-800 focus:border-brand-500 outline-none"
        >
          {REGIONS.map((r) => (
            <option key={r} value={r}>{r === 'All' ? 'All regions' : r}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="grid md:grid-cols-2 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="glass rounded-2xl h-40 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20 text-slate-500">
          <Filter className="mx-auto mb-3" size={32} />
          <p className="mb-2">
            {jobs.length === 0 ? 'No jobs in database yet — run the scraper once.' : 'No jobs match. Try clearing the filter.'}
          </p>
          {jobs.length === 0 && (
            <p className="text-xs text-slate-600">GitHub repo → Actions tab → "Remotejowi Scraper" → Run workflow</p>
          )}
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map((j) => (
            <JobCard key={j.id} job={j} />
          ))}
        </div>
      )}
    </div>
  );
}
