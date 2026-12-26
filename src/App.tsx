import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, getRedirectResult, User } from 'firebase/auth';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { auth, db } from './lib/firebase';
import { persistence } from './lib/persistence';
import { useCloudSync } from './lib/cloud-sync';
import { AppTab, QuizLaunch, UserProfile } from './types';
import type { SkillTag, ThemeTag } from './lib/progress';
import { Toaster } from './components/ui/sonner';
import { GlassButton } from './components/ui/glass';
import Auth from './components/Auth';
import Navigation from './components/Navigation';
import Home from './components/Home';
import MCQ from './components/MCQ';
import Flashcards from './components/Flashcards';
import Progress from './components/Progress';
import Profile from './components/Profile';
import Logo from './components/Logo';

/** Local-only profile for the "Try a sample" guest mode. */
const GUEST_PROFILE: UserProfile = {
  uid: 'guest',
  name: 'Guest',
  email: null,
  school: 'Guest preview',
  streak: 0,
  stats: {
    totalQuestions: 0,
    correctQuestions: 0,
    unitsProgress: {},
    categoriesProgress: {},
  },
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [profileView, setProfileView] = useState<'me' | 'wardrobe'>('me');
  const [quizLaunch, setQuizLaunch] = useState<QuizLaunch | null>(null);
  const [schoolInput, setSchoolInput] = useState('');
  const [savingSchool, setSavingSchool] = useState(false);
  const [guestMode, setGuestMode] = useState(false);

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem('theme') === 'dark';
    } catch {
      return false;
    }
  });

  // Load, merge, and save study data (progress, wallet, mastery, decks) in the cloud.
  useCloudSync(user?.uid ?? null);

  useEffect(() => {
    if (user) setGuestMode(false);
  }, [user]);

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
      toast.success('School saved.');
    } catch {
      toast.error('Failed to save school.');
    } finally {
      setSavingSchool(false);
    }
  };

  const handleJumpToUnitPractice = useCallback(
    (unitId: string, mode: 'practice' | 'review' = 'practice') => {
      setQuizLaunch({ id: Date.now(), units: [unitId], mode, returnTo: 'home' });
      setActiveTab('mcq');
    },
    []
  );

  const handleLaunchQuiz = useCallback(
    (launch: {
      unitId: string;
      skill?: SkillTag | null;
      theme?: ThemeTag | null;
      mode?: 'practice' | 'review';
    }) => {
      setQuizLaunch({
        id: Date.now(),
        units: [launch.unitId],
        skill: launch.skill ?? null,
        theme: launch.theme ?? null,
        mode: launch.mode ?? 'practice',
        returnTo: 'progress',
      });
      setActiveTab('mcq');
    },
    []
  );

  const handleClearLaunch = useCallback(() => setQuizLaunch(null), []);
  const handleReturnToProgress = useCallback(() => setActiveTab('progress'), []);

  // Tapping Me in the nav returns to the top of Me. Home's look link goes
  // straight to the Wardrobe page.
  const handleTabSelect = useCallback((tab: AppTab) => {
    setActiveTab(tab);
    if (tab === 'profile') setProfileView('me');
  }, []);

  const handleOpenWardrobe = useCallback(() => {
    setProfileView('wardrobe');
    setActiveTab('profile');
  }, []);

  const handleGuestSignIn = useCallback(() => {
    setGuestMode(false);
    setActiveTab('home');
    setProfileView('me');
  }, []);

  const isGuest = !user && guestMode;
  const effectiveProfile: UserProfile | null = user ? userProfile : isGuest ? GUEST_PROFILE : null;
  const showLoading = authLoading || (user !== null && !userProfile);
  const needsSchool = Boolean(user && effectiveProfile && !effectiveProfile.school);

  return (
    <div className="min-h-dvh w-full relative overflow-x-hidden">
      {/* Paper shell. Only the mobile taskbar uses backdrop blur. */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0 app-atmosphere" />

      {showLoading ? (
        <div className="relative z-10 min-h-dvh flex flex-col items-center justify-center gap-4 p-6">
          <Logo size="lg" />
          <p className="text-sm text-muted-foreground">Loading...</p>
        </div>
      ) : !effectiveProfile ? (
        <Auth isDark={isDark} onThemeToggle={toggleTheme} onGuest={() => setGuestMode(true)} />
      ) : needsSchool ? (
        <div className="relative z-10 min-h-dvh flex items-center justify-center p-5 pt-safe">
          <div className="w-full max-w-md bg-card border border-border rounded-2xl p-6 sm:p-8">
            <h1 className="font-serif text-3xl text-foreground">
              Welcome, {userProfile?.name?.split(' ')[0] || 'Scholar'}.
            </h1>
            <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
              What school do you go to? This shows on your profile.
            </p>

            <div className="mt-6 space-y-2">
              <label htmlFor="school-input" className="text-sm font-medium text-foreground">
                School
              </label>
              <input
                id="school-input"
                type="text"
                value={schoolInput}
                onChange={(e) => setSchoolInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSaveInitialSchool()}
                placeholder="e.g., Ridgewood High School"
                autoFocus
                className="w-full h-12 px-3.5 rounded-lg bg-[var(--flat-fill)] border border-border text-sm text-foreground outline-none focus:border-accent"
              />
            </div>

            <GlassButton
              size="lg"
              onClick={handleSaveInitialSchool}
              disabled={savingSchool || !schoolInput.trim()}
              className="mt-5 w-full"
            >
              {savingSchool ? 'Saving...' : 'Continue'}
              <ArrowRight size={16} />
            </GlassButton>
          </div>
        </div>
      ) : (
        <div className="relative z-10 flex min-h-dvh max-w-7xl mx-auto">
          <Navigation
            activeTab={activeTab}
            setActiveTab={handleTabSelect}
            isDark={isDark}
            toggleTheme={toggleTheme}
          />

          <main className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 pt-safe lg:py-8 pb-safe-dock lg:pb-12">
            <div>
              {isGuest && (
                <div className="mb-4 sm:mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-accent/25 bg-accent-tint px-4 py-3">
                  <p className="text-sm text-foreground">
                    You are trying a sample. Sign in to save your XP, streak, tokens, and wardrobe.
                  </p>
                  <GlassButton size="sm" onClick={handleGuestSignIn}>
                    Sign in
                  </GlassButton>
                </div>
              )}

              {activeTab === 'home' && (
                <Home
                  userProfile={effectiveProfile}
                  guest={isGuest}
                  setActiveTab={handleTabSelect}
                  onJumpToUnitPractice={handleJumpToUnitPractice}
                  onOpenWardrobe={handleOpenWardrobe}
                />
              )}
              {activeTab === 'mcq' && (
                <MCQ
                  userProfile={effectiveProfile}
                  guest={isGuest}
                  launch={quizLaunch}
                  onClearLaunch={handleClearLaunch}
                  onReturnToProgress={handleReturnToProgress}
                />
              )}
              {activeTab === 'flashcards' && (
                <Flashcards userProfile={effectiveProfile} guest={isGuest} />
              )}
              {activeTab === 'progress' && (
                <Progress userProfile={effectiveProfile} onLaunchQuiz={handleLaunchQuiz} />
              )}
              {activeTab === 'profile' &&
                (isGuest ? (
                  <section
                    aria-label="Sign in"
                    className="bg-card border border-border rounded-2xl p-6 sm:p-8 max-w-xl space-y-4"
                  >
                    <h1 className="font-serif text-3xl text-foreground">Me</h1>
                    <p className="text-base text-foreground leading-relaxed">
                      You are trying a sample.
                    </p>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      Sign in with Google to save your XP, streak, tokens, and Marlo&apos;s
                      wardrobe across your devices. Sample progress on this device is not carried
                      over.
                    </p>
                    <GlassButton size="lg" onClick={handleGuestSignIn}>
                      Sign in
                    </GlassButton>
                  </section>
                ) : (
                  <Profile
                    userProfile={effectiveProfile}
                    isDark={isDark}
                    toggleTheme={toggleTheme}
                    view={profileView}
                    onViewChange={setProfileView}
                  />
                ))}
            </div>
          </main>
        </div>
      )}

      <Toaster position="top-center" richColors isDark={isDark} />
    </div>
  );
}
