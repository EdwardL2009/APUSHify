import { UserProfile } from '../types';
import { auth } from '../lib/firebase';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Card } from '@/components/ui/card';
import { LogOut, Settings, Award, Shield, Mail, Moon, Sun, ChevronRight, Share2, Star } from 'lucide-react';
import { useState } from 'react';
import { motion } from 'motion/react';
import { cn } from '@/lib/utils';

export default function Profile({ userProfile }: { userProfile: UserProfile | null }) {
  const [darkMode, setDarkMode] = useState(() => document.documentElement.classList.contains('dark'));

  const toggleTheme = () => {
    const isDark = document.documentElement.classList.toggle('dark');
    setDarkMode(isDark);
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
  };

  const handleLogout = () => auth.signOut();

  const settingsGroups = [
    {
      title: "Tactical settings",
      items: [
        { icon: darkMode ? Sun : Moon, label: "Theme Mode", sub: darkMode ? "Light" : "Dark", action: toggleTheme, color: "text-indigo-500", bg: "bg-indigo-50 dark:bg-indigo-950/30" },
        { icon: Settings, label: "Preferences", sub: "Quiz Difficulty", color: "text-emerald-500", bg: "bg-emerald-50 dark:bg-emerald-950/30" },
      ]
    },
    {
      title: "Account & Security",
      items: [
        { icon: Mail, label: "Email Address", sub: userProfile?.email, color: "text-blue-500", bg: "bg-blue-50 dark:bg-blue-950/30" },
        { icon: Shield, label: "Privacy Policy", sub: "Data Permissions", color: "text-orange-500", bg: "bg-orange-50 dark:bg-orange-950/30" },
      ]
    }
  ];

  return (
    <div className="space-y-10 animate-in fade-in duration-700">
      <header className="flex flex-col items-center space-y-6 pt-4">
        <div className="relative group">
          <motion.div 
            animate={{ rotate: 360 }}
            transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
            className="absolute -inset-4 bg-gradient-to-tr from-primary/40 via-transparent to-primary/40 rounded-full blur-2xl opacity-20 group-hover:opacity-40 transition-opacity"
          />
          <Avatar className="w-32 h-32 border-4 border-white dark:border-zinc-800 shadow-2xl relative z-10 transition-transform hover:scale-105 duration-500 outline outline-offset-4 outline-primary/10">
            <AvatarImage src={userProfile?.photoURL || ''} />
            <AvatarFallback className="bg-slate-50 dark:bg-zinc-800 text-slate-300 text-3xl font-black italic">
              {userProfile?.name?.charAt(0) || 'U'}
            </AvatarFallback>
          </Avatar>
          <motion.div 
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.3, type: "spring" }}
            className="absolute -bottom-1 -right-1 p-2.5 bg-primary text-white rounded-2xl shadow-xl border-4 border-white dark:border-zinc-900 z-20"
          >
            <Star size={16} fill="currentColor" />
          </motion.div>
        </div>
        
        <div className="text-center space-y-1">
          <h2 className="text-3xl font-black text-slate-900 dark:text-white uppercase italic tracking-tighter">{userProfile?.name}</h2>
          <p className="text-[10px] font-black text-primary uppercase tracking-[0.4em] italic shadow-orange-500/10">Master Rank • Tier 1</p>
        </div>
      </header>

      {/* Hero Stats */}
      <section className="grid grid-cols-2 gap-4">
        <Card className="modern-card p-6 bg-primary/5 dark:bg-primary/10 border-none flex flex-col justify-between h-32 overflow-hidden relative">
          <Award className="absolute -right-4 -top-4 w-20 h-20 text-primary/10 -rotate-12" />
          <p className="text-[9px] font-black uppercase tracking-widest text-primary/60 relative z-10">Study Mastery</p>
          <div className="text-2xl font-black text-slate-900 dark:text-white italic relative z-10">AP Scholar</div>
        </Card>
        <Card className="modern-card p-6 bg-slate-900 dark:bg-zinc-800 border-none flex flex-col justify-between h-32 overflow-hidden relative">
          <Share2 className="absolute -right-4 -top-4 w-20 h-20 text-white/5 -rotate-12" />
          <p className="text-[9px] font-black uppercase tracking-widest text-white/40 relative z-10">Current Streak</p>
          <div className="text-2xl font-black text-white italic relative z-10">42 Days</div>
        </Card>
      </section>

      {/* Settings Bento Grid */}
      <div className="space-y-8">
        {settingsGroups.map((group, idx) => (
          <section key={idx} className="space-y-3">
             <h3 className="text-[10px] font-black uppercase tracking-[0.3em] text-muted-foreground ml-2">{group.title}</h3>
             <Card className="modern-card overflow-hidden bg-white dark:bg-card border-none">
               {group.items.map((item, i) => (
                 <button 
                   key={i} 
                   onClick={item.action}
                   className={cn(
                     "w-full flex items-center justify-between p-5 transition-all hover:bg-slate-50 dark:hover:bg-muted/50 group text-left",
                     i !== group.items.length - 1 && "border-b border-border/50"
                   )}
                 >
                   <div className="flex items-center gap-4">
                      <div className={cn("w-12 h-12 rounded-2xl flex items-center justify-center transition-all group-hover:scale-110", item.bg, item.color)}>
                        <item.icon size={22} strokeWidth={2.5} />
                      </div>
                      <div>
                        <p className="text-sm font-black text-slate-900 dark:text-white italic tracking-tight">{item.label}</p>
                        <p className="text-[10px] font-black text-muted-foreground uppercase opacity-60 leading-tight mt-0.5">{item.sub}</p>
                      </div>
                   </div>
                   <ChevronRight size={18} className="text-muted-foreground group-hover:translate-x-1 transition-transform" />
                 </button>
               ))}
             </Card>
          </section>
        ))}
      </div>

      <Button 
        variant="ghost" 
        onClick={handleLogout}
        className="w-full h-16 rounded-[2rem] text-red-500 hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/20 font-black uppercase italic tracking-widest border-2 border-red-100 dark:border-red-900/20 shadow-sm transition-all"
      >
        <LogOut size={20} className="mr-3" />
        Log out
      </Button>

      <footer className="text-center pt-6 space-y-4">
         <div className="text-[9px] font-black uppercase text-muted-foreground opacity-40 tracking-[0.5em] italic">V1.0.8 • Silicon Ridge Build</div>
      </footer>
    </div>
  );
}
