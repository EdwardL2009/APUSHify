import { useState, useEffect } from 'react';
import { useAuthState } from 'react-firebase-hooks/auth';
import { auth, db, handleFirestoreError, OperationType } from './lib/firebase';
import { doc, getDoc, setDoc, onSnapshot } from 'firebase/firestore';
import { getRedirectResult } from 'firebase/auth';
import { UserProfile } from './types';
import { persistence } from './lib/persistence';
import Login from './components/Auth';
import Navigation from './components/Navigation';
import Home from './components/Home';
import Flashcards from './components/Flashcards';
import MCQ from './components/MCQ';
import Progress from './components/Progress';
import Profile from './components/Profile';
import { Toaster } from './components/ui/sonner';
import { toast } from 'sonner';
import { motion, AnimatePresence } from 'motion/react';
import { Brain, ArrowRight } from 'lucide-react';
import { Button } from './components/ui/button';
import Logo from './components/Logo';

export default function App() {
  const [user, loading] = useAuthState(auth);
  
  useEffect(() => {
    console.log('Auth State Change:', {
      userEmail: user?.email,
      loading,
      uid: user?.uid
    });
  }, [user, loading]);

  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [activeTab, setActiveTab] = useState('home');
  const [isDark, setIsDark] = useState(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('theme');
        if (saved) return saved === 'dark';
      } catch (e) {
        console.warn('localStorage theme retrieval is restricted in this sandbox:', e);
      }
      // Default to light mode for the "clean" look user expects
      return false; 
    }
    return false;
  });

  const toggleTheme = () => {
    const newDark = !isDark;
    console.log('Toggling theme to:', newDark ? 'dark' : 'light');
    setIsDark(newDark);
    try {
      localStorage.setItem('theme', newDark ? 'dark' : 'light');
    } catch (e) {
      console.warn('localStorage theme setting is restricted in this sandbox:', e);
    }
  };

  useEffect(() => {
    console.log('Theme Effect Triggered. isDark:', isDark);
    if (isDark) {
      document.documentElement.classList.add('dark');
      document.documentElement.style.colorScheme = 'dark';
    } else {
      document.documentElement.classList.remove('dark');
      document.documentElement.style.colorScheme = 'light';
    }
  }, [isDark]);

  useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      console.error('GLOBAL ERROR:', {
        message: event.message,
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
        error: event.error
      });
      // If it's a generic script error, log a specific warning
      if (event.message === 'Script error.') {
        console.warn('Generic "Script error." detected. This usually indicates a CORS issue with an external script or a failure in the native bridge.');
      }
    };

    window.addEventListener('error', handleError);
    return () => window.removeEventListener('error', handleError);
  }, []);

  useEffect(() => {
    // Check for redirect result on mount
    getRedirectResult(auth)
      .then((result) => {
        if (result) {
          console.log("Redirect success:", result.user.email);
          toast.success("Login Successful!", { description: `Welcome back, ${result.user.displayName}` });
        }
      })
      .catch((error) => {
        console.error("Auth redirect error:", error);
        if (error.code !== 'auth/no-auth-event') {
          toast.error("Authentication failed during redirect.");
        }
      });
  }, []);

  useEffect(() => {
    if (user) {
      // 1. First, try to load from local persistence for immediate availability
      const loadLocal = async () => {
        const cached = await persistence.get<UserProfile>(`profile_${user.uid}`);
        if (cached) {
          console.log('Loaded profile from local persistence');
          setUserProfile(cached);
        }
      };
      loadLocal();

      // 2. Set up Firestore snapshot listener for real-time updates and persistence sync
      const userRef = doc(db, 'users', user.uid);
      const unsubscribe = onSnapshot(userRef, (docSnap) => {
        if (docSnap.exists()) {
          const profileData = docSnap.data() as UserProfile;
          console.log('Syncing profile from Cloud to state and local persistence');
          setUserProfile(profileData);
          persistence.set(`profile_${user.uid}`, profileData);
        } else if (!userProfile) {
          // Profile doesn't exist yet, create it
          const newProfile: UserProfile = {
            uid: user.uid,
            name: user.displayName,
            email: user.email,
            photoURL: user.photoURL,
            stats: {
              totalQuestions: 0,
              correctQuestions: 0,
              unitsProgress: {},
              categoriesProgress: {},
            }
          };
          setDoc(userRef, newProfile).catch(error => {
            handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
          });
        }
      }, (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
      });

      return () => unsubscribe();
    } else {
      setUserProfile(null);
    }
  }, [user]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-background gap-4">
        <motion.div
           animate={{ 
             scale: [1, 1.1, 1],
             opacity: [0.5, 1, 0.5]
           }}
           transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
           className="w-20 h-20 rounded-3xl bg-primary/10 flex items-center justify-center text-primary"
        >
          <Brain size={40} />
        </motion.div>
        <p className="text-[10px] font-black uppercase tracking-[0.4em] text-muted-foreground animate-pulse">
           Analyzing Curriculum...
        </p>
      </div>
    );
  }

   if (!user) {
    return <Login onThemeToggle={() => setIsDark(!isDark)} isDarkMode={isDark} />;
  }

  if (userProfile && !userProfile.school) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-8 selection:bg-primary/20">
        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-sm bg-card rounded-[2.5rem] p-8 shadow-xl border-4 border-border space-y-6 relative overflow-hidden"
        >
          <div className="absolute -top-10 -right-10 opacity-[0.03]">
             <Logo size="xl" showText={false} />
          </div>
          <div className="flex flex-col items-center gap-4 text-center">
             <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center text-primary shadow-inner">
                <Brain size={32} />
             </div>
             <div className="space-y-2">
                <h2 className="text-2xl font-black tracking-tight text-foreground">One More Thing!</h2>
                <p className="text-sm text-black dark:text-zinc-300 px-4">Where are you currently conquering history?</p>
             </div>
          </div>

          <div className="space-y-5">
             <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-primary ml-4">My School</label>
                <input 
                   type="text" 
                   placeholder="e.g., West High School"
                   className="w-full h-12 px-5 rounded-2xl bg-muted dark:bg-muted/50 border-2 border-border font-bold focus:outline-none focus:border-primary transition-all text-foreground"
                   onKeyDown={(e) => {
                     if (e.key === 'Enter') {
                       const value = (e.target as HTMLInputElement).value;
                       if (value.trim()) {
                         const userRef = doc(db, 'users', user.uid);
                         setDoc(userRef, { school: value.trim() }, { merge: true }).then(() => {
                           setUserProfile(prev => prev ? { ...prev, school: value.trim() } : null);
                         });
                       }
                     }
                   }}
                />
             </div>
             <div className="flex justify-center w-full">
                <Button 
                   className="px-8 h-12 rounded-xl bg-primary text-white font-black uppercase tracking-widest text-xs shadow-[0_4px_0_var(--color-primary-dark)] active:translate-y-1 active:shadow-none transition-all flex items-center justify-center gap-2"
                   onClick={(e) => {
                     const input = (e.currentTarget.closest('.space-y-5')?.querySelector('input') as HTMLInputElement);
                     if (input && input.value.trim()) {
                       const userRef = doc(db, 'users', user.uid);
                       setDoc(userRef, { school: input.value.trim() }, { merge: true }).then(() => {
                         setUserProfile(prev => prev ? { ...prev, school: input.value.trim() } : null);
                       });
                     }
                   }}
                >
                   Start My Journey <ArrowRight size={18} />
                </Button>
             </div>
          </div>
        </motion.div>
      </div>
    );
  }

  const renderTab = () => {
    switch (activeTab) {
      case 'home': return <Home userProfile={userProfile} setActiveTab={setActiveTab} />;
      case 'flashcards': return <Flashcards />;
      case 'mcq': return <MCQ userProfile={userProfile} />;
      case 'progress': return <Progress userProfile={userProfile} />;
      case 'profile': return <Profile userProfile={userProfile} isDark={isDark} toggleTheme={toggleTheme} />;
      default: return <Home userProfile={userProfile} setActiveTab={setActiveTab} />;
    }
  };

  return (
    <div className="min-h-screen bg-background font-sans selection:bg-primary/20 flex justify-center transition-colors duration-500">
      <div className="w-full max-w-[440px] min-h-screen bg-card relative shadow-[0_0_80px_rgba(0,0,0,0.06)] dark:shadow-none overflow-hidden md:border-x border-border flex flex-col">
        <header className="fixed top-0 left-1/2 -translate-x-1/2 w-full max-w-[440px] h-14 z-50 px-6 flex items-center justify-end pointer-events-none">
           <div className="text-[10px] font-black uppercase tracking-widest text-muted-foreground opacity-60">V0.5.3</div>
        </header>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
            className="h-screen overflow-y-auto p-6 pt-16 pb-28"
          >
            {renderTab()}
          </motion.div>
        </AnimatePresence>
        
        <Navigation activeTab={activeTab} setActiveTab={setActiveTab} />
      </div>
      <Toaster position="top-center" richColors />
    </div>
  );
}
