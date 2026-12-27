
'use client';
import { createContext, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  User,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
} from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db, googleProvider } from '@/lib/firebase';

interface AuthCtx {
  user: User | null;
  loading: boolean;
  isPremium: boolean;
  isDevPremium: boolean;
  signIn: () => Promise<void>;
  signOutUser: () => Promise<void>;
  refreshPremium: () => Promise<void>;
}

const Ctx = createContext<AuthCtx>({} as any);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isPremium, setIsPremium] = useState(false);
  const [isDevPremium, setIsDevPremium] = useState(false);

  useEffect(() => {
    // Handle return from Google redirect (mobile login)
    getRedirectResult(auth).catch((e) => {
      console.error('Redirect result error:', e);
    });

    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setLoading(false);
      if (u) {
        await ensureUserDoc(u);
        try {
          const token = await u.getIdToken();
          document.cookie = `rj_id_token=${token}; path=/; max-age=3600; SameSite=Lax`;
        } catch { /* noop */ }
      }
      await refreshPremium();
    });
    refreshPremium();
    return () => unsub();
  }, []);

  async function ensureUserDoc(u: User) {
    try {
      const ref = doc(db, 'users', u.uid);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          uid: u.uid,
          email: u.email,
          displayName: u.displayName,
          photoURL: u.photoURL,
          isPremium: false,
          freeChecksUsedThisMonth: 0,
          lastCheckMonth: '',
          learningList: [],
          updatedAt: serverTimestamp(),
        });
      }
    } catch (e) {
      console.error('ensureUserDoc failed:', e);
    }
  }

  async function refreshPremium() {
    try {
      const res = await fetch('/api/premium-status', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      setIsPremium(data.isPremium);
      setIsDevPremium(data.isDevPremium);
    } catch { /* noop */ }
  }

  async function signIn() {
    try {
      const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
      if (isMobile) {
        // Mobile browsers block popups — redirect the whole page instead
        await signInWithRedirect(auth, googleProvider);
      } else {
        await signInWithPopup(auth, googleProvider);
      }
    } catch (e: any) {
      console.error('Sign-in error:', e);
      alert('Sign in failed: ' + (e?.code || e?.message || 'Unknown error'));
    }
  }

  async function signOutUser() {
    await signOut(auth);
  }

  return (
    <Ctx.Provider
      value={{ user, loading, isPremium, isDevPremium, signIn, signOutUser, refreshPremium }}
    >
      {children}
    </Ctx.Provider>
  );
}
