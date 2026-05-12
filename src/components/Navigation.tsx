import { Home, ClipboardCheck, Sparkles, LineChart, UserCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion } from 'motion/react';

interface NavigationProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export default function Navigation({ activeTab, setActiveTab }: NavigationProps) {
  const tabs = [
    { id: 'mcq', icon: ClipboardCheck, label: 'Practice' },
    { id: 'flashcards', icon: Sparkles, label: 'Cards' },
    { id: 'home', icon: Home, label: 'Home' },
    { id: 'progress', icon: LineChart, label: 'Growth' },
    { id: 'profile', icon: UserCircle, label: 'Profile' },
  ];

  return (
    <div className="fixed bottom-8 left-1/2 -translate-x-1/2 w-full max-w-[440px] px-6 z-[100]">
      <nav className="bg-white dark:bg-card rounded-[1.4rem] flex justify-between items-center h-18 px-4 shadow-[0_25px_60px_rgba(0,0,0,0.18)] dark:shadow-none border border-slate-200 dark:border-border transition-all duration-500">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "relative flex flex-col items-center justify-center flex-1 h-14 transition-all duration-300 rounded-[1.5rem] active:scale-95 outline-none",
                isActive ? "text-primary" : "text-slate-500 dark:text-zinc-500 hover:text-slate-700 dark:hover:text-zinc-300"
              )}
            >
              {isActive && (
                <motion.div 
                  layoutId="nav-pill"
                  className="absolute inset-x-[-6px] inset-y-[-2px] bg-primary/10 rounded-[1.4rem]"
                  transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                />
              )}
              
              <div className="relative flex flex-col items-center">
                <Icon 
                  size={idx(tab.id) === 2 ? 26 : 22} 
                  strokeWidth={isActive ? 3 : 2} 
                  className={cn(
                    "transition-all duration-300",
                    isActive ? "scale-110 -translate-y-0.5" : ""
                  )}
                />
                <span className={cn(
                  "text-[9px] font-black uppercase tracking-widest mt-1 transition-all duration-300",
                  isActive ? "opacity-100" : "opacity-0 h-0"
                )}>
                  {tab.label}
                </span>
              </div>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

function idx(id: string) {
  const map: Record<string, number> = { 'mcq': 0, 'flashcards': 1, 'home': 2, 'progress': 3, 'profile': 4 };
  return map[id];
}
