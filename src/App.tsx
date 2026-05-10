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
  const [isDark] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('theme') === 'dark' || 
        (!localStorage.getItem('theme') && window.matchMedia('(prefers-color-scheme: dark)').matches);
    }
    return false;
  });

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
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
    return <Login />;
  }

  if (userProfile && !userProfile.school) {
    return (
      <div className="min-h-screen bg-off-white dark:bg-zinc-950 flex items-center justify-center p-8 selection:bg-primary/20">
        <motion.div 
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-sm bg-white dark:bg-zinc-900 rounded-[2.5rem] p-10 shadow-2xl border-4 border-slate-50 dark:border-zinc-800 space-y-10 relative overflow-hidden"
        >
          <div className="absolute -top-10 -right-10 opacity-[0.03]">
             <Logo size="xl" showText={false} />
          </div>
          <div className="flex flex-col items-center gap-6 text-center">
             <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center text-primary shadow-inner">
                <Brain size={32} />
             </div>
             <div className="space-y-2">
                <h2 className="text-2xl font-black tracking-tight text-slate-800 dark:text-white">One More Thing!</h2>
                <p className="text-sm font-bold text-muted-foreground italic px-4">"Where are you currently conquering history?"</p>
             </div>
          </div>

          <div className="space-y-6">
             <div className="space-y-2">
                <label className="text-[10px] font-black uppercase tracking-widest text-primary ml-4">My School</label>
                <input 
                   type="text" 
                   placeholder="e.g., West High School"
                   className="w-full h-14 px-6 rounded-2xl bg-slate-50 dark:bg-zinc-800 border-2 border-slate-100 dark:border-zinc-700 font-bold focus:outline-none focus:border-primary transition-all"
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
             <Button 
                className="w-full h-14 rounded-2xl bg-primary text-white font-black uppercase tracking-widest text-xs shadow-[0_4px_0_var(--color-primary-dark)] active:translate-y-1 active:shadow-none transition-all"
                onClick={(e) => {
                  const input = (e.currentTarget.parentElement?.querySelector('input') as HTMLInputElement);
                  if (input.value.trim()) {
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
        </motion.div>
      </div>
    );
  }

  const renderTab = () => {
    switch (activeTab) {
      case 'home': return <Home userProfile={userProfile} setActiveTab={setActiveTab} />;
      case 'flashcards': return <Flashcards />;
      case 'mcq': return <MCQ />;
      case 'progress': return <Progress userProfile={userProfile} />;
      case 'profile': return <Profile userProfile={userProfile} />;
      default: return <Home userProfile={userProfile} setActiveTab={setActiveTab} />;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 font-sans selection:bg-primary/20">
      <div className="max-w-[440px] mx-auto min-h-screen bg-background relative shadow-2xl overflow-hidden md:border-x border-border/50">
        <header className="fixed top-0 left-1/2 -translate-x-1/2 w-full max-w-[440px] h-14 z-50 px-6 flex items-center justify-between pointer-events-none">
           <div className="text-[10px] font-black uppercase tracking-widest text-slate-400">APUSHify</div>
           <div className="text-[10px] font-black uppercase tracking-widest text-slate-400 opacity-60">V.2.0</div>
        </header>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
            className="h-screen overflow-y-auto p-6 pt-16 pb-36"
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
