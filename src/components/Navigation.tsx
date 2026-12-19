import { useRef } from 'react';
import { Home, ClipboardCheck, Layers, LineChart, UserCircle, Sun, Moon } from 'lucide-react';
import { motion } from 'motion/react';
import { AppTab } from '../types';
import { cn } from '../lib/utils';
import { haptics } from '../lib/haptics';
import Logo from './Logo';
import { LiquidGlassBackdrop } from './ui/glass';

interface NavigationProps {
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  isDark: boolean;
  toggleTheme: () => void;
  streak?: number;
}

const NAV_ITEMS: Array<{ id: AppTab; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'mcq', label: 'Practice', icon: ClipboardCheck },
  { id: 'flashcards', label: 'Cards', icon: Layers },
  { id: 'progress', label: 'Growth', icon: LineChart },
  { id: 'profile', label: 'Profile', icon: UserCircle },
];

export default function Navigation({
  activeTab,
  setActiveTab,
  isDark,
  toggleTheme,
  streak = 0,
}: NavigationProps) {
  const sidebarRef = useRef<HTMLDivElement>(null);
  const mobileDockRef = useRef<HTMLElement>(null);

  const handleSelect = (tab: AppTab) => {
    if (tab !== activeTab) {
      haptics.tap();
      setActiveTab(tab);
    }
  };

  return (
    <>
      {/* Desktop / Large Tablet Left Liquid Glass Sidebar */}
      <aside className="hidden lg:flex flex-col justify-between w-64 shrink-0 p-4 sticky top-0 h-dvh">
        <div
          ref={sidebarRef}
          className="liquid-glass rounded-[2rem] h-full p-5 flex flex-col justify-between"
        >
          <LiquidGlassBackdrop
            targetRef={sidebarRef}
            bezelWidth={28}
            glassThickness={110}
            ior={1.7}
            refractionScale={1.45}
            blurAmount={0.45}
            chromaticAberration={7}
          />
          <div className="space-y-8 relative z-10">
            <div className="px-2 pt-1">
              <Logo size="md" />
            </div>

            <nav className="space-y-1.5" aria-label="Primary">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleSelect(item.id)}
                    className={cn(
                      'relative w-full flex items-center gap-3.5 px-4 py-3 rounded-2xl text-sm font-semibold transition-colors cursor-pointer outline-none',
                      isActive
                        ? 'text-primary dark:text-white'
                        : 'text-muted-foreground hover:text-foreground hover:bg-white/25 dark:hover:bg-white/5'
                    )}
                  >
                    {isActive && (
                      <motion.div
                        layoutId="desktop-nav-pill"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-2xl liquid-nav-pill"
                      />
                    )}
                    <Icon size={20} strokeWidth={isActive ? 2.5 : 2} className="relative z-10" />
                    <span className="relative z-10">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="space-y-3 pt-4 border-t border-black/5 dark:border-white/10 relative z-10">
            <div className="liquid-glass-subtle rounded-2xl px-4 py-3 flex items-center justify-between">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  Study Streak
                </p>
                <p className="text-base font-heading font-extrabold text-foreground">
                  {streak} {streak === 1 ? 'Day' : 'Days'}
                </p>
              </div>
              <span className="text-xl" aria-hidden="true">
                🔥
              </span>
            </div>

            <button
              onClick={() => {
                haptics.tap();
                toggleTheme();
              }}
              className="w-full liquid-glass-subtle rounded-2xl px-4 py-2.5 flex items-center justify-between text-xs font-semibold text-foreground hover:bg-white/80 dark:hover:bg-white/10 transition cursor-pointer"
            >
              <span>{isDark ? 'Dark Glass' : 'Light Glass'}</span>
              {isDark ? <Sun size={16} className="text-amber-400" /> : <Moon size={16} className="text-primary" />}
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile & Tablet Floating Bottom Liquid Glass Dock (iOS 26 Capsule) */}
      <div className="lg:hidden fixed bottom-safe left-1/2 -translate-x-1/2 w-full max-w-lg px-4 z-50 pointer-events-none">
        <nav
          ref={mobileDockRef}
          aria-label="Mobile navigation"
          className="liquid-dock rounded-[2rem] px-2 py-1.5 flex items-center justify-between pointer-events-auto"
        >
          <LiquidGlassBackdrop
            targetRef={mobileDockRef}
            bezelWidth={28}
            glassThickness={120}
            ior={1.75}
            refractionScale={1.5}
            blurAmount={0.4}
            specularOpacity={0.8}
            chromaticAberration={8}
          />
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleSelect(item.id)}
                className={cn(
                  'relative z-10 flex-1 flex flex-col items-center justify-center py-2 rounded-2xl transition-colors cursor-pointer outline-none',
                  isActive ? 'text-primary dark:text-white' : 'text-foreground/80 hover:text-foreground'
                )}
              >
                {isActive && (
                  <motion.div
                    layoutId="mobile-nav-pill"
                    transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                    className="absolute inset-x-1 inset-y-0.5 rounded-[1.5rem] liquid-nav-pill"
                  />
                )}
                <Icon
                  size={20}
                  strokeWidth={isActive ? 2.5 : 1.9}
                  className={cn('relative z-10 transition-transform', isActive && 'scale-105')}
                />
                <span
                  className={cn(
                    'relative z-10 text-[10px] font-bold mt-0.5 tracking-tight',
                    isActive ? 'opacity-100' : 'opacity-80'
                  )}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>
      </div>
    </>
  );
}
