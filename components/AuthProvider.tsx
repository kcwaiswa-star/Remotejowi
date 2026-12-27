'use client';
import { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User, signInWithPopup, signOut } from 'firebase/auth';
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
  }

  async function refreshPremium() {
    try {
      const res = await fetch('/api/premium-status', { cache: 'no-store' });
      const data = await res.json();
      setIsPremium(data.isPremium);
      setIsDevPremium(data.isDevPremium);
    } catch { /* noop */ }
  }

  async function signIn() {
    await signInWithPopup(auth, googleProvider);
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
