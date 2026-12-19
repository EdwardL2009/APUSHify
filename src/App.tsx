import { useEffect, useState } from 'react';
import { onAuthStateChanged, getRedirectResult, User } from 'firebase/auth';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, GraduationCap } from 'lucide-react';
import { toast } from 'sonner';
import { auth, db } from './lib/firebase';
import { persistence } from './lib/persistence';
import { AppTab, UserProfile } from './types';
import { Toaster } from './components/ui/sonner';
import { GlassButton, GlassPanel } from './components/ui/glass';
import Auth from './components/Auth';
import Navigation from './components/Navigation';
import Home from './components/Home';
import MCQ from './components/MCQ';
import Flashcards from './components/Flashcards';
import Progress from './components/Progress';
import Profile from './components/Profile';
import Logo from './components/Logo';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [preselectedUnits, setPreselectedUnits] = useState<string[] | null>(null);
  const [schoolInput, setSchoolInput] = useState('');
  const [savingSchool, setSavingSchool] = useState(false);

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem('theme') === 'dark';
    } catch {
      return false;
    }
  });

  const toggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('theme', next ? 'dark' : 'light');
      } catch {
        // Ignore restricted storage
      }
      return next;
    });
  };

  // Apply theme class & native StatusBar style
  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
      document.documentElement.style.colorScheme = 'dark';
    } else {
      document.documentElement.classList.remove('dark');
      document.documentElement.style.colorScheme = 'light';
    }

    if (Capacitor.isNativePlatform()) {
      StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light }).catch(() => {});
    }
  }, [isDark]);

  // Auth listener & redirect check
  useEffect(() => {
    getRedirectResult(auth)
      .then((res) => {
        if (res) {
          toast.success(`Welcome back, ${res.user.displayName || 'Scholar'}!`);
        }
      })
      .catch((err) => {
        if (err?.code && err.code !== 'auth/no-auth-event') {
          toast.error('Authentication redirect failed.');
        }
      });

    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  // Firestore user profile sync + local cache
  useEffect(() => {
    if (!user) {
      setUserProfile(null);
      return;
    }

    let cancelled = false;
    persistence.get<UserProfile>(`profile_${user.uid}`).then((cached) => {
      if (!cancelled && cached) {
        setUserProfile(cached);
      }
    });

    const userRef = doc(db, 'users', user.uid);
    const unsub = onSnapshot(
      userRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as UserProfile;
          setUserProfile(data);
          persistence.set(`profile_${user.uid}`, data);
        } else {
          const freshProfile: UserProfile = {
            uid: user.uid,
            name: user.displayName,
            email: user.email,
            photoURL: user.photoURL,
            streak: 0,
            stats: {
              totalQuestions: 0,
              correctQuestions: 0,
              unitsProgress: {},
              categoriesProgress: {},
            },
          };
          setDoc(userRef, freshProfile).catch(() => {});
        }
      },
      () => {
        toast.error('Unable to sync profile from cloud.');
      }
    );

    return () => {
      cancelled = true;
      unsub();
    };
  }, [user]);

  const handleSaveInitialSchool = async () => {
    const trimmed = schoolInput.trim();
    if (!trimmed || !user || savingSchool) return;
    setSavingSchool(true);
    try {
      await setDoc(doc(db, 'users', user.uid), { school: trimmed }, { merge: true });
      setUserProfile((prev) => (prev ? { ...prev, school: trimmed } : prev));
      toast.success('School saved! Let’s start studying.');
    } catch {
      toast.error('Failed to save school.');
    } finally {
      setSavingSchool(false);
    }
  };

  const handleJumpToUnitPractice = (unitId: string) => {
    setPreselectedUnits([unitId]);
    setActiveTab('mcq');
  };

  return (
    <div className="min-h-dvh w-full relative overflow-x-hidden">
      {/* Crisp Refractive Mesh Wallpaper & Ribbons */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0 refraction-wallpaper">
        <div className="absolute inset-0 refraction-grid" />
        <div className="absolute -top-24 -left-16 w-[380px] h-[380px] rounded-full bg-gradient-to-br from-rose-500/45 to-primary/40 dark:from-rose-500/45 dark:to-primary/45 blur-[28px]" />
        <div className="absolute top-1/4 -right-16 w-[340px] h-[340px] rounded-full bg-gradient-to-tr from-amber-400/45 to-orange-500/35 dark:from-amber-400/30 dark:to-rose-500/25 blur-[28px]" />
        <div className="absolute -bottom-24 left-1/4 w-[420px] h-[420px] rounded-full bg-gradient-to-tr from-sky-400/45 to-indigo-500/35 dark:from-sky-400/30 dark:to-indigo-600/35 blur-[32px]" />
        <svg
          className="absolute inset-0 w-full h-full opacity-55 dark:opacity-45"
          viewBox="0 0 1440 900"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="ribbon-a" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#9f1239" stopOpacity="0.45" />
              <stop offset="50%" stopColor="#f59e0b" stopOpacity="0.38" />
              <stop offset="100%" stopColor="#2563eb" stopOpacity="0.4" />
            </linearGradient>
          </defs>
          <path
            d="M-80,250 C240,100 480,430 820,240 C1120,80 1280,330 1520,180"
            fill="none"
            stroke="url(#ribbon-a)"
            strokeWidth="32"
            strokeLinecap="round"
          />
          <path
            d="M-60,670 C280,500 640,790 960,580 C1200,440 1360,620 1520,510"
            fill="none"
            stroke="url(#ribbon-a)"
            strokeWidth="22"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {authLoading || (user && !userProfile) ? (
        <div className="relative z-10 min-h-dvh flex flex-col items-center justify-center gap-4 p-6">
          <div className="animate-pulse">
            <Logo size="lg" />
          </div>
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-muted-foreground">
            Loading Study Workspace…
          </p>
        </div>
      ) : !user ? (
        <Auth isDark={isDark} onThemeToggle={toggleTheme} />
      ) : !userProfile?.school ? (
        <div className="relative z-10 min-h-dvh flex items-center justify-center p-5 pt-safe">
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-md"
          >
            <GlassPanel className="p-7 sm:p-9 space-y-6 text-center">
              <div className="w-14 h-14 rounded-2xl liquid-btn-primary flex items-center justify-center mx-auto">
                <GraduationCap size={28} />
              </div>

              <div className="space-y-1.5">
                <h1 className="text-2xl font-heading font-black text-foreground">
                  Welcome, {userProfile?.name?.split(' ')[0] || 'Scholar'}!
                </h1>
                <p className="text-sm text-muted-foreground">
                  Before entering APUSHify, enter your school name to personalize your profile.
                </p>
              </div>

              <div className="space-y-3 text-left">
                <label className="text-xs font-bold uppercase tracking-wider text-primary ml-1">
                  School Name
                </label>
                <input
                  type="text"
                  value={schoolInput}
                  onChange={(e) => setSchoolInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSaveInitialSchool()}
                  placeholder="e.g., Ridgewood High School"
                  autoFocus
                  className="w-full h-12 px-4 rounded-2xl liquid-glass-subtle text-sm font-semibold text-foreground outline-none focus:ring-2 focus:ring-primary/40"
                />
              </div>

              <GlassButton
                size="lg"
                onClick={handleSaveInitialSchool}
                disabled={savingSchool || !schoolInput.trim()}
                className="w-full"
              >
                {savingSchool ? 'Saving...' : 'Enter APUSHify'}
                <ArrowRight size={17} />
              </GlassButton>
            </GlassPanel>
          </motion.div>
        </div>
      ) : (
        <div className="relative z-10 flex min-h-dvh max-w-7xl mx-auto">
          <Navigation
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            isDark={isDark}
            toggleTheme={toggleTheme}
            streak={userProfile?.streak ?? 0}
          />

          <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 pt-safe lg:py-8 pb-safe-dock lg:pb-12">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
              >
                {activeTab === 'home' && (
                  <Home
                    userProfile={userProfile}
                    setActiveTab={setActiveTab}
                    onJumpToUnitPractice={handleJumpToUnitPractice}
                  />
                )}
                {activeTab === 'mcq' && (
                  <MCQ
                    userProfile={userProfile}
                    preselectedUnits={preselectedUnits}
                    onClearPreselectedUnits={() => setPreselectedUnits(null)}
                  />
                )}
                {activeTab === 'flashcards' && <Flashcards userProfile={userProfile} />}
                {activeTab === 'progress' && <Progress userProfile={userProfile} />}
                {activeTab === 'profile' && (
                  <Profile userProfile={userProfile} isDark={isDark} toggleTheme={toggleTheme} />
                )}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
      )}

      <Toaster position="top-center" richColors isDark={isDark} />
    </div>
  );
}
