import { UserProfile } from '../types';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Card } from '@/components/ui/card';
import { LogOut, Settings, Shield, Mail, Moon, Sun, ChevronRight, Flame, GraduationCap, Sparkles, Camera, Brain } from 'lucide-react';
import { useState, useRef } from 'react';
import { doc, updateDoc } from 'firebase/firestore';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import Logo from './Logo';

export default function Profile({ userProfile }: { userProfile: UserProfile | null }) {
  const [darkMode, setDarkMode] = useState(() => document.documentElement.classList.contains('dark'));
  const [isSchoolModalOpen, setIsSchoolModalOpen] = useState(false);
  const [tempSchool, setTempSchool] = useState(userProfile?.school || '');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const streak = userProfile?.streak || 0;
  
  // Calculate level based on streak (e.g., level up every 5 days)
  const streakPerLevel = 5;
  const level = Math.floor(streak / streakPerLevel) + 1;
  const progressToNextLevel = (streak % streakPerLevel) / streakPerLevel * 100;

  const toggleTheme = () => {
    const isDark = document.documentElement.classList.toggle('dark');
    setDarkMode(isDark);
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
    toast.success(isDark ? "Dark Theme Activated" : "Light Theme Activated", {
      description: "Atmosphere adjusted for historian comfort."
    });
  };

  const handleLogout = () => {
    toast.promise(auth.signOut(), {
      loading: 'Ending session...',
      success: 'See you next time!',
      error: 'Logout failed'
    });
  };

  const handleSchoolChange = async () => {
    if (tempSchool.trim() !== "" && userProfile) {
      try {
        const userRef = doc(db, 'users', userProfile.uid);
        await updateDoc(userRef, { school: tempSchool.trim() });
        toast.success("School updated successfully!");
        setIsSchoolModalOpen(false);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${userProfile.uid}`);
      }
    }
  };

  const handleProfilePicChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && userProfile) {
      const reader = new FileReader();
      reader.onload = async (event) => {
        const dataUrl = event.target?.result as string;
        try {
          const userRef = doc(db, 'users', userProfile.uid);
          await updateDoc(userRef, { photoURL: dataUrl });
          toast.success("Profile picture updated!");
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, `users/${userProfile.uid}`);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const showActionNotImplemented = (label: string) => {
    toast.info(`${label} is coming soon!`, {
      description: "We're currently refining this feature for the best experience."
    });
  };

  const settingsGroups = [
    {
      title: "App Settings",
      items: [
        { icon: GraduationCap, label: "My School", sub: userProfile?.school || "Not set", action: () => { setTempSchool(userProfile?.school || ''); setIsSchoolModalOpen(true); }, color: "text-emerald-500", bg: "bg-emerald-50 dark:bg-emerald-950/20" },
        { icon: darkMode ? Sun : Moon, label: "Appearance", sub: darkMode ? "Light Theme" : "Dark Theme", action: toggleTheme, color: "text-amber-500", bg: "bg-amber-50 dark:bg-amber-950/20" },
        { icon: Settings, label: "My Preferences", sub: "Adjust your experience", action: () => showActionNotImplemented("Preferences"), color: "text-indigo-500", bg: "bg-indigo-50 dark:bg-indigo-950/20" },
      ]
    },
    {
      title: "My Account",
      items: [
        { icon: Mail, label: "My Email", sub: userProfile?.email || "No email", action: () => showActionNotImplemented("Email Settings"), color: "text-rose-500", bg: "bg-rose-50 dark:bg-rose-950/20" },
        { icon: Shield, label: "Privacy", sub: "Privacy & Rules", action: () => showActionNotImplemented("Privacy Controls"), color: "text-emerald-500", bg: "bg-emerald-50 dark:bg-emerald-950/20" },
      ]
    }
  ];

  return (
    <div className="space-y-12 py-8 animate-in fade-in zoom-in duration-700 relative overflow-hidden">
      {/* AI Design Background */}
      <div className="absolute top-40 right-[-10%] opacity-[0.03] pointer-events-none rotate-12">
        <Brain size={300} />
      </div>
      <div className="absolute top-20 left-[-5%] opacity-[0.02] pointer-events-none -rotate-12">
        <Logo size="xl" showText={false} />
      </div>

      <header className="flex flex-col items-center space-y-10 pt-4 relative z-10">
        <div className="relative group">
          <motion.div 
            animate={{ scale: [1, 1.05, 1] }}
            transition={{ duration: 4, repeat: Infinity }}
            className="absolute -inset-1 bg-gradient-to-tr from-primary via-gold to-primary rounded-[3rem] blur-xl opacity-20"
          />
          <Avatar className="w-40 h-40 border-8 border-white dark:border-zinc-800 shadow-2xl relative z-10 rounded-[3rem]">
            <AvatarImage src={userProfile?.photoURL || ''} />
            <AvatarFallback className="bg-slate-100 dark:bg-zinc-800 text-slate-400 text-5xl font-black rounded-none">
              {userProfile?.name?.charAt(0) || 'U'}
            </AvatarFallback>
          </Avatar>
          <button 
            onClick={() => fileInputRef.current?.click()}
            className="absolute -bottom-4 -right-4 p-4 bg-primary text-white shadow-xl border-4 border-white dark:border-zinc-900 z-20 rounded-3xl hover:rotate-12 transition-transform active:scale-95"
          >
            <Camera size={24} />
          </button>
          <input 
            type="file" 
            ref={fileInputRef} 
            className="hidden" 
            accept="image/*"
            onChange={handleProfilePicChange}
          />
        </div>
        
        <div className="text-center space-y-3">
          <h2 className="text-4xl font-black text-slate-900 dark:text-white tracking-tight">{userProfile?.name}</h2>
          <div className="flex items-center justify-center gap-2 px-4 py-2 bg-primary/5 rounded-full border border-primary/10 transition-colors">
            <GraduationCap size={16} className="text-primary" />
            <p className="text-xs font-bold text-slate-600 dark:text-slate-300">Student at {userProfile?.school || 'The Academy'}</p>
          </div>
        </div>
      </header>

      {/* Streak & Progression Card */}
      <section className="space-y-6 px-2">
        <Card className="modern-card p-10 bg-white dark:bg-card overflow-hidden relative border-none shadow-2xl shadow-primary/5">
          <div className="flex items-center justify-between gap-8">
            <div className="space-y-4 flex-1">
               <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-amber-500/10 flex items-center justify-center text-amber-500">
                    <Flame size={24} className={cn(streak > 0 && "animate-pulse")} />
                  </div>
                  <div>
                    <p className="text-[11px] font-black uppercase text-muted-foreground tracking-widest leading-none">Study Streak</p>
                    <p className="text-3xl font-black text-slate-900 dark:text-white mt-1 italic">{streak} Days</p>
                  </div>
               </div>

               <div className="space-y-2">
                  <div className="flex justify-between items-end">
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Level Up Progress</p>
                    <p className="text-[10px] font-black text-primary uppercase">Lv. {level}</p>
                  </div>
                  <div className="h-4 w-full bg-slate-100 dark:bg-zinc-800 rounded-full overflow-hidden p-1 shadow-inner">
                    <motion.div 
                      initial={{ width: 0 }}
                      animate={{ width: `${progressToNextLevel}%` }}
                      className="h-full bg-gradient-to-r from-primary to-primary-soft rounded-full relative"
                    >
                      <div className="absolute top-0 right-0 w-2 h-full bg-white/30" />
                    </motion.div>
                  </div>
                  <p className="text-[9px] font-bold text-center text-muted-foreground mt-1 uppercase tracking-widest">
                    {streakPerLevel - (streak % streakPerLevel)} days until Level Up!
                  </p>
               </div>
            </div>

            <motion.div 
              animate={{ 
                scale: 1 + (streak * 0.02),
                y: [0, -10, 0]
              }}
              transition={{
                y: { duration: 2, repeat: Infinity, ease: "easeInOut" }
              }}
              className="w-24 h-24 flex items-center justify-center text-rose-500"
            >
               <Flame size={80} fill="currentColor" className="drop-shadow-[0_0_20px_rgba(244,63,94,0.3)]" />
            </motion.div>
          </div>
        </Card>
      </section>

      {/* Settings Grid */}
      <div className="space-y-10 px-2 pb-10">
        {settingsGroups.map((group, idx) => (
          <section key={idx} className="space-y-6">
             <h3 className="text-xs font-black uppercase tracking-widest text-muted-foreground ml-4">{group.title}</h3>
             <div className="space-y-4">
               {group.items.map((item, i) => (
                 <button 
                   key={i} 
                   onClick={item.action}
                   className="w-full flex items-center justify-between p-6 transition-all hover:bg-slate-50 dark:hover:bg-zinc-800/30 group text-left modern-card"
                 >
                   <div className="flex items-center gap-6">
                      <div className={cn("w-14 h-14 rounded-3xl flex items-center justify-center transition-all group-hover:scale-110", item.bg, item.color)}>
                        <item.icon size={28} />
                      </div>
                      <div>
                        <p className="text-lg font-black text-slate-900 dark:text-white tracking-tight">{item.label}</p>
                        <p className="text-[10px] font-bold text-muted-foreground uppercase opacity-60 tracking-widest mt-1">{item.sub}</p>
                      </div>
                   </div>
                   <div className="w-10 h-10 rounded-2xl bg-slate-100 dark:bg-zinc-800 flex items-center justify-center group-hover:bg-primary group-hover:text-white transition-colors">
                    <ChevronRight size={20} />
                   </div>
                 </button>
               ))}
             </div>
          </section>
        ))}
        
        <Button 
          variant="outline" 
          onClick={handleLogout}
          className="w-full h-20 rounded-[2rem] text-rose-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/20 font-black uppercase tracking-[0.2em] border-2 border-rose-100 dark:border-rose-900/40 shadow-xl transition-all flex items-center justify-center gap-3 active:scale-95"
        >
          <LogOut size={24} />
          Log Out
        </Button>
      </div>

      <footer className="text-center pt-8 space-y-6 pb-20 relative z-10">
          <Logo size="sm" showText={false} className="mx-auto grayscale opacity-20 invert dark:invert-0" />
          <p className="text-[10px] font-bold uppercase text-muted-foreground opacity-30 tracking-[0.5em]">APUSHify • Version 0.3.5</p>
      </footer>

      <AnimatePresence>
        {isSchoolModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center px-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsSchoolModalOpen(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="w-full max-w-sm bg-white dark:bg-zinc-900 rounded-[2.5rem] p-10 shadow-2xl relative z-10 space-y-8 border-4 border-slate-100 dark:border-zinc-800"
            >
              <div className="space-y-2 text-center">
                <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 flex items-center justify-center text-emerald-600 mx-auto mb-4">
                  <GraduationCap size={32} />
                </div>
                <h3 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">Confirm School</h3>
                <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest bg-emerald-500/5 px-4 py-1.5 rounded-full inline-block">Update your institution</p>
              </div>

              <div className="space-y-4">
                <input 
                  type="text" 
                  value={tempSchool}
                  onChange={(e) => setTempSchool(e.target.value)}
                  placeholder="Enter school name..."
                  className="w-full h-16 px-6 rounded-2xl bg-slate-50 dark:bg-zinc-800 border-none ring-2 ring-slate-100 dark:ring-zinc-700 focus:ring-4 focus:ring-primary/20 transition-all font-bold text-slate-700 dark:text-slate-200"
                  autoFocus
                />
                
                <div className="flex gap-3 pt-4">
                  <Button 
                    variant="ghost" 
                    onClick={() => setIsSchoolModalOpen(false)}
                    className="flex-1 h-16 rounded-2xl font-black uppercase tracking-widest text-slate-400"
                  >
                    Cancel
                  </Button>
                  <Button 
                    onClick={handleSchoolChange}
                    className="flex-1 h-16 rounded-2xl font-black uppercase tracking-widest bg-emerald-500 text-white hover:bg-emerald-600 shadow-[0_6px_0_#059669] active:translate-y-1 active:shadow-none transition-all"
                  >
                    Confirm
                  </Button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
