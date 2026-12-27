'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Briefcase, Sparkles, User, LogOut, Settings } from 'lucide-react';
import { useAuth } from './AuthProvider';
import { useState } from 'react';

export default function Navbar() {
  const { user, signIn, signOutUser, isPremium, isDevPremium } = useAuth();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const links = [
    { href: '/jobs', label: 'Jobs', icon: Briefcase },
    { href: '/dashboard', label: 'Dashboard', icon: Sparkles },
  ];

  return (
    <nav className="sticky top-0 z-40 glass">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 font-bold text-lg">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-brand-400 to-emerald-600 grid place-items-center">
            <Briefcase size={18} className="text-white" />
          </div>
          <span className="gradient-text">Remotejowi</span>
        </Link>

        <div className="hidden md:flex items-center gap-1">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`px-3 py-2 rounded-lg text-sm flex items-center gap-2 transition ${
                pathname?.startsWith(l.href)
                  ? 'bg-slate-800 text-white'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
              }`}
            >
              <l.icon size={16} /> {l.label}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {(isPremium || isDevPremium) && (
            <span className="hidden md:inline-flex items-center gap-1 text-xs px-2 py-1 rounded-full bg-brand-500/20 text-brand-300 border border-brand-500/40">
              <Sparkles size={12} /> {isDevPremium ? 'DEV PRO' : 'PRO'}
            </span>
          )}
          {user ? (
            <div className="relative">
              <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-2">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt=""
                    className="w-8 h-8 rounded-full ring-2 ring-slate-700"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-slate-700 grid place-items-center">
                    <User size={14} />
                  </div>
                )}
              </button>
              {open && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl glass p-2 shadow-xl">
                  <div className="px-3 py-2 text-xs text-slate-400 truncate">{user.email}</div>
                  <Link
                    href="/settings"
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-800 text-sm"
                  >
                    <Settings size={14} /> Settings
                  </Link>
                  <button
                    onClick={() => {
                      signOutUser();
                      setOpen(false);
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-slate-800 text-sm text-red-400"
                  >
                    <LogOut size={14} /> Sign out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              onClick={signIn}
              className="px-4 py-2 rounded-lg bg-brand-500 hover:bg-brand-600 text-white text-sm font-semibold transition"
            >
              Sign in
            </button>
          )}
        </div>
      </div>
    </nav>
  );
}
