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

export default function App() {
  const [user, loading] = useAuthState(auth);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [activeTab, setActiveTab] = useState('home');
  const [isDark, setIsDark] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('theme') === 'dark' || 
        (!localStorage.getItem('theme') && window.matchMedia('(prefers-color-scheme: dark)').matches);
    }
    return false;
  });

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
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
      <div className="flex items-center justify-center h-screen bg-slate-50">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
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
    <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 pb-20 font-sans selection:bg-primary/20 transition-colors duration-300">
      <div className="max-w-lg mx-auto min-h-screen bg-white dark:bg-zinc-900 relative shadow-xl overflow-hidden border-x border-slate-200 dark:border-zinc-800">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 15, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -15, scale: 0.98 }}
            transition={{ 
              type: 'spring', 
              stiffness: 350, 
              damping: 30,
              mass: 1
            }}
            className="p-4 pt-8"
          >
            {renderTab()}
          </motion.div>
        </AnimatePresence>
        
        <Navigation activeTab={activeTab} setActiveTab={setActiveTab} />
      </div>
      <Toaster position="top-center" />
    </div>
  );
}
