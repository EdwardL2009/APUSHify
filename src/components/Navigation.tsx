import { Home, BookOpen, Brain, BarChart3, User } from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion } from 'motion/react';

interface NavigationProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export default function Navigation({ activeTab, setActiveTab }: NavigationProps) {
  const tabs = [
    { id: 'mcq', icon: BookOpen, label: 'Quiz' },
    { id: 'flashcards', icon: Brain, label: 'Cards' },
    { id: 'home', icon: Home, label: 'Home' },
    { id: 'progress', icon: BarChart3, label: 'Stats' },
    { id: 'profile', icon: User, label: 'Menu' },
  ];

  return (
    <div className="fixed bottom-8 left-1/2 -translate-x-1/2 w-full max-w-[400px] px-4 z-[100]">
      <nav className="glass-panel rounded-[2.5rem] flex justify-between items-center h-18 px-3 relative overflow-hidden">
        {/* Animated Background Selector */}
        <div className="absolute inset-0 pointer-events-none px-3 flex justify-between items-center">
           {tabs.map((tab) => (
             <div key={`bg-${tab.id}`} className="w-[18%] h-12 relative flex items-center justify-center">
                {activeTab === tab.id && (
                  <motion.div 
                    layoutId="nav-bg"
                    className="absolute inset-0 bg-primary/10 rounded-3xl"
                    transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                  />
                )}
             </div>
           ))}
        </div>

        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "relative flex flex-col items-center justify-center w-[18%] h-12 transition-all duration-300 rounded-[2rem]",
                isActive ? "text-primary" : "text-muted-foreground hover:text-slate-600 dark:hover:text-slate-300"
              )}
            >
              <div className="relative">
                <Icon 
                  size={idx(tab.id) === 2 ? 24 : 20} 
                  strokeWidth={isActive ? 2.5 : 2} 
                  className={cn(
                    "transition-transform duration-300",
                    isActive && "scale-110"
                  )}
                />
                {isActive && (
                  <motion.div 
                    layoutId="active-dot"
                    className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-primary"
                  />
                )}
              </div>
              <span className={cn(
                "text-[8px] font-black uppercase tracking-[0.2em] transition-all absolute -bottom-5",
                isActive ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2"
              )}>
                {tab.label}
              </span>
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
