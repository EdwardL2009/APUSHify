import { useState, useEffect } from 'react';
import { useAuthState } from 'react-firebase-hooks/auth';
import { auth, db, handleFirestoreError, OperationType } from './lib/firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { UserProfile } from './types';
import Login from './components/Auth';
import Navigation from './components/Navigation';
import Home from './components/Home';
import Flashcards from './components/Flashcards';
import MCQ from './components/MCQ';
import Progress from './components/Progress';
import Profile from './components/Profile';
import { Toaster } from './components/ui/sonner';
import { motion, AnimatePresence } from 'motion/react';
import { Brain } from 'lucide-react';

export default function App() {
  const [user, loading] = useAuthState(auth);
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
    if (user) {
      const fetchProfile = async () => {
        const userRef = doc(db, 'users', user.uid);
        try {
          const userSnap = await getDoc(userRef);
          if (userSnap.exists()) {
            setUserProfile(userSnap.data() as UserProfile);
          } else {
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
            try {
              await setDoc(userRef, newProfile);
              setUserProfile(newProfile);
            } catch (error) {
              handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
            }
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
        }
      };
      fetchProfile();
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
            className="p-6 pt-16 pb-32 min-h-screen"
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
