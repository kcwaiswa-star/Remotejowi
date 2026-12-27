
import Link from 'next/link';
import { ArrowRight, Sparkles, Shield, Target } from 'lucide-react';

export default function Home() {
  return (
    <div className="max-w-6xl mx-auto px-4 py-16">
      <section className="text-center mb-20 animate-fade-in">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-500/10 border border-brand-500/30 text-brand-300 text-xs mb-6">
          <Sparkles size={12} /> Curated remote jobs — refreshed every 30 min
        </div>
        <h1 className="text-5xl md:text-6xl font-extrabold tracking-tight mb-6">
          Remote jobs, <span className="gradient-text">winner blueprints</span>
          <br />
          &amp; CV readiness checks
        </h1>
        <p className="text-slate-400 text-lg max-w-2xl mx-auto mb-10">
          Stop guessing. See which roles fit, how real people got hired into them, and whether your CV is ready — before you apply.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            href="/jobs"
            className="px-6 py-3 rounded-xl bg-brand-500 hover:bg-brand-600 text-white font-semibold inline-flex items-center gap-2 transition justify-center"
          >
            Browse jobs <ArrowRight size={16} />
          </Link>
          <Link
            href="/dashboard"
            className="px-6 py-3 rounded-xl border border-slate-700 hover:bg-slate-900 font-semibold transition text-center"
          >
            Check my CV
          </Link>
        </div>
      </section>

      <section className="grid md:grid-cols-3 gap-6">
        {[
          {
            icon: Shield,
            title: 'Real, verified roles',
            desc: 'Pulled from Himalayas, Jobicy, RemoteOK, Remotive, Arbeitnow, Greenhouse, Lever & more. Deduplicated.',
          },
          {
            icon: Sparkles,
            title: 'Winner Blueprint',
            desc: 'See traits, action steps, and reference links from public sources for the role you want.',
          },
          {
            icon: Target,
            title: 'CV Readiness Score',
            desc: 'Upload your CV. Get a score, a task list, and a booster path. One free check per month.',
          },
        ].map((f, i) => (
          <div
            key={i}
            className="glass rounded-2xl p-6 animate-slide-up"
            style={{ animationDelay: `${i * 100}ms` }}
          >
            <f.icon className="text-brand-400 mb-4" size={28} />
            <h3 className="font-bold mb-2">{f.title}</h3>
            <p className="text-slate-400 text-sm">{f.desc}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
