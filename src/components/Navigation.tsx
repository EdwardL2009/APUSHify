import { Home, BookOpen, Brain, BarChart3, User } from 'lucide-react';
import { cn } from '@/lib/utils';

interface NavigationProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export default function Navigation({ activeTab, setActiveTab }: NavigationProps) {
  const tabs = [
    { id: 'flashcards', icon: Brain, label: 'Cards' },
    { id: 'mcq', icon: BookOpen, label: 'MCQ' },
    { id: 'home', icon: Home, label: 'Home' },
    { id: 'progress', icon: BarChart3, label: 'Progress' },
    { id: 'profile', icon: User, label: 'Profile' },
  ];

  return (
    <nav className="fixed bottom-0 left-1/2 -track-x-1/2 w-full max-w-lg bg-white dark:bg-zinc-900 border-t border-slate-200 dark:border-zinc-800 flex justify-between items-center h-20 px-8 z-50 transform -translate-x-1/2 shadow-[0_-5px_20px_-10px_rgba(0,0,0,0.1)]">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeTab === tab.id;
        
        if (tab.id === 'home') {
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className="flex flex-col items-center gap-1 group -mt-10"
            >
              <div className={cn(
                "w-14 h-14 rounded-full flex items-center justify-center transition-all duration-300 shadow-xl",
                isActive 
                  ? "bg-primary text-white shadow-primary/30 scale-110" 
                  : "bg-white dark:bg-zinc-800 text-slate-400 group-hover:bg-slate-50 dark:group-hover:bg-zinc-700 border border-slate-100 dark:border-zinc-700"
              )}>
                <Icon size={24} strokeWidth={isActive ? 2.5 : 2} />
              </div>
              <span className={cn(
                "text-[9px] font-black uppercase tracking-widest transition-colors mt-1",
                isActive ? "text-primary" : "text-slate-400"
              )}>
                {tab.label}
              </span>
            </button>
          );
        }

        return (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className="flex flex-col items-center gap-1 group w-14"
          >
            <div className={cn(
              "p-2 rounded-xl transition-all duration-300",
              isActive ? "text-primary bg-primary/10" : "text-slate-400 group-hover:text-slate-600 group-hover:bg-slate-50 dark:group-hover:bg-zinc-800"
            )}>
              <Icon size={20} strokeWidth={isActive ? 2.5 : 2} />
            </div>
            <span className={cn(
              "text-[9px] font-black uppercase tracking-widest transition-colors",
              isActive ? "text-primary" : "text-slate-400"
            )}>
              {tab.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
