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
    { id: 'flashcards', icon: Sparkles, label: 'Flashcards' },
    { id: 'home', icon: Home, label: 'Home' },
    { id: 'progress', icon: LineChart, label: 'Growth' },
    { id: 'profile', icon: UserCircle, label: 'Me' },
  ];

  return (
    <div className="fixed bottom-8 left-1/2 -translate-x-1/2 w-full max-w-[440px] px-4 z-[100]">
      <nav className="bg-white/90 dark:bg-zinc-900/90 backdrop-blur-2xl rounded-[2.5rem] flex justify-between items-center h-20 px-3 shadow-[0_20px_50px_rgba(0,0,0,0.15)] border-2 border-slate-100 dark:border-zinc-800">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "relative flex flex-col items-center justify-center flex-1 h-14 transition-all duration-300 rounded-[1.5rem] active:scale-90",
                isActive ? "text-primary" : "text-slate-400 dark:text-zinc-500 hover:text-slate-600 dark:hover:text-zinc-300"
              )}
            >
              {isActive && (
                <motion.div 
                  layoutId="nav-pill"
                  className="absolute inset-x-[-16px] inset-y-[-4px] bg-primary/10 rounded-2xl"
                  transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                />
              )}
              
              <div className="relative flex flex-col items-center">
                <Icon 
                  size={idx(tab.id) === 2 ? 26 : 22} 
                  strokeWidth={isActive ? 3 : 2} 
                  className={cn(
                    "transition-transform",
                    isActive ? "scale-110 -translate-y-0.5" : ""
                  )}
                />
                <span className={cn(
                  "text-[9px] font-black uppercase tracking-widest mt-1 transition-all",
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
