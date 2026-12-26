import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { Home, ClipboardCheck, Layers, TrendingUp, UserCircle, Sun, Moon } from 'lucide-react';
import { motion, type Transition } from 'motion/react';
import { AppTab } from '../types';
import { cn } from '../lib/utils';
import { haptics } from '../lib/haptics';
import { useStillMotion } from '../lib/preferences';
import Logo from './Logo';

interface NavigationProps {
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  isDark: boolean;
  toggleTheme: () => void;
}

const NAV_ITEMS: Array<{ id: AppTab; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'mcq', label: 'Practice', icon: ClipboardCheck },
  { id: 'flashcards', label: 'Cards', icon: Layers },
  { id: 'progress', label: 'Progress', icon: TrendingUp },
  { id: 'profile', label: 'Me', icon: UserCircle },
];

interface PillRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Measures the active tab button relative to the nav container. Both boxes
 * move together when the page scrolls, so the result never depends on scroll.
 */
function useActivePillRect<T extends HTMLElement>(
  activeTab: AppTab,
  containerRef: RefObject<T | null>
): PillRect | null {
  const [rect, setRect] = useState<PillRect | null>(null);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const measure = () => {
      const button = container.querySelector<HTMLElement>(`[data-nav-item="${activeTab}"]`);
      const containerRect = container.getBoundingClientRect();
      const buttonRect = button?.getBoundingClientRect();
      // Hidden navs report zero size. Drop the rect so the pill mounts in
      // place (instead of sliding in) when the nav becomes visible again.
      if (!buttonRect || containerRect.width === 0 || buttonRect.width === 0) {
        setRect(null);
        return;
      }
      const next: PillRect = {
        x: buttonRect.left - containerRect.left - container.clientLeft,
        y: buttonRect.top - containerRect.top - container.clientTop,
        width: buttonRect.width,
        height: buttonRect.height,
      };
      setRect((prev) =>
        prev &&
        prev.x === next.x &&
        prev.y === next.y &&
        prev.width === next.width &&
        prev.height === next.height
          ? prev
          : next
      );
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    return () => observer.disconnect();
  }, [activeTab, containerRef]);

  return rect;
}

/** One persistent pill that slides inside its own nav container. */
function ActivePill({
  rect,
  transition,
  instant,
}: {
  rect: PillRect | null;
  transition: Transition;
  instant: boolean;
}) {
  if (!rect) return null;
  if (instant) {
    return (
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 rounded-full bg-accent-fill"
        style={{
          width: rect.width,
          height: rect.height,
          transform: `translate(${rect.x}px, ${rect.y}px)`,
        }}
      />
    );
  }
  return (
    <motion.span
      aria-hidden="true"
      className="pointer-events-none absolute left-0 top-0 rounded-full bg-accent-fill"
      initial={false}
      animate={{ x: rect.x, y: rect.y, width: rect.width, height: rect.height }}
      transition={transition}
    />
  );
}

export default function Navigation({
  activeTab,
  setActiveTab,
  isDark,
  toggleTheme,
}: NavigationProps) {
  const stillMotion = useStillMotion();
  const sidebarRef = useRef<HTMLDivElement>(null);
  const taskbarRef = useRef<HTMLElement>(null);
  const sidebarPill = useActivePillRect(activeTab, sidebarRef);
  const taskbarPill = useActivePillRect(activeTab, taskbarRef);

  // Springy slide for the active pill; the slight overshoot gives it a soft morph.
  const pillTransition: Transition = stillMotion
    ? { duration: 0 }
    : { type: 'spring', stiffness: 520, damping: 33, mass: 0.6 };
  const iconTransition: Transition = stillMotion
    ? { duration: 0 }
    : { type: 'spring', stiffness: 650, damping: 26, mass: 0.5 };

  const handleSelect = (tab: AppTab) => {
    if (tab !== activeTab) haptics.tap();
    setActiveTab(tab);
  };

  return (
    <>
      {/* Desktop sidebar: paper surface, maroon active pill. */}
      <aside className="hidden lg:flex w-60 shrink-0 border-r border-border bg-card sticky top-0 h-dvh flex-col justify-between p-5">
        <div>
          <div className="px-2 pb-7 pt-1">
            <Logo size="md" />
          </div>

          <div ref={sidebarRef} className="relative">
            <ActivePill rect={sidebarPill} transition={pillTransition} instant={stillMotion} />
            <nav className="space-y-1.5" aria-label="Primary">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-nav-item={item.id}
                    onClick={() => handleSelect(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={cn(
                      'relative w-full flex items-center gap-3 px-4 py-2.5 rounded-full text-sm transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                      isActive
                        ? 'text-white font-semibold'
                        : 'text-muted-foreground font-medium hover:text-foreground hover:bg-[var(--flat-fill)]'
                    )}
                  >
                    <motion.span
                      className="relative z-10 inline-flex"
                      initial={false}
                      animate={{ scale: isActive ? 1.06 : 1 }}
                      transition={iconTransition}
                    >
                      <Icon size={19} strokeWidth={isActive ? 2.2 : 1.9} aria-hidden="true" />
                    </motion.span>
                    <span className="relative z-10">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            haptics.tap();
            toggleTheme();
          }}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-full text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-[var(--flat-fill)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {isDark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
          <span>{isDark ? 'Light mode' : 'Dark mode'}</span>
        </button>
      </aside>

      {/* Mobile taskbar: floating frosted glass pill with a sliding active pill. */}
      <div
        className="lg:hidden fixed inset-x-0 bottom-0 z-50 px-4 pointer-events-none"
        style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
      >
        <nav
          ref={taskbarRef}
          aria-label="Mobile navigation"
          className="taskbar-glass pointer-events-auto relative mx-auto flex max-w-md items-center rounded-full p-1.5"
        >
          <ActivePill rect={taskbarPill} transition={pillTransition} instant={stillMotion} />
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-nav-item={item.id}
                onClick={() => handleSelect(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'relative flex-1 min-w-0 min-h-[50px] flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-full transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent',
                  isActive
                    ? 'text-white'
                    : 'text-[var(--dock-muted)] hover:text-foreground'
                )}
              >
                <motion.span
                  className="relative z-10 inline-flex"
                  initial={false}
                  animate={{ scale: isActive ? 1.08 : 1 }}
                  transition={iconTransition}
                >
                  <Icon size={19} strokeWidth={isActive ? 2.2 : 1.8} aria-hidden="true" />
                </motion.span>
                <span
                  className={cn(
                    'relative z-10 text-[10px] leading-none',
                    isActive ? 'font-semibold' : 'font-medium'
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
