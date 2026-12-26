import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Minus, TrendingDown, TrendingUp, X } from 'lucide-react';
import { ApushUnitMeta } from '../types';
import { GlassButton } from './ui/glass';
import { cn } from '../lib/utils';
import type {
  LevelInfo,
  SkillTag,
  ThemeTag,
  UnitDiagnostics,
} from '../lib/progress';

interface DiagnosticSheetProps {
  open: boolean;
  unit: ApushUnitMeta | null;
  levelInfo: LevelInfo | null;
  diagnostics: UnitDiagnostics | null;
  dueCount?: number;
  onClose: () => void;
  onLaunchSkill: (tag: SkillTag) => void;
  onLaunchTheme: (tag: ThemeTag) => void;
  onStartReview?: () => void;
}

/**
 * Unit diagnostic sheet.
 * Bottom sheet on narrow screens, centered modal on wide screens.
 * Solid paper panel with content on one readable surface.
 */
export default function DiagnosticSheet({
  open: openProp,
  unit,
  levelInfo,
  diagnostics,
  dueCount = 0,
  onClose,
  onLaunchSkill,
  onLaunchTheme,
  onStartReview,
}: DiagnosticSheetProps) {
  const reduceMotion = useReducedMotion();
  const dialogRef = useRef<HTMLDivElement>(null);
  const open = Boolean(openProp && unit && levelInfo && diagnostics);

  useEffect(() => {
    if (!open || !unit) return;
    const previous =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;

    const getFocusable = () =>
      Array.from(
        dialog?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        ) ?? []
      ).filter((el) => el.getClientRects().length > 0);

    const focusTimer = window.setTimeout(() => {
      const first =
        dialog?.querySelector<HTMLElement>('[data-autofocus]') ?? getFocusable()[0] ?? dialog;
      first?.focus();
    }, 0);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = getFocusable();
      if (items.length === 0) {
        event.preventDefault();
        dialog?.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || !dialog?.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || !dialog?.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);

    // Pin the page at its current scroll offset without removing the scrollbar,
    // so the layout width (and the taskbar) stays the same while the sheet is open.
    const body = document.body;
    const html = document.documentElement;
    const scrollY = window.scrollY;
    const previousBody = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
      overflow: body.style.overflow,
    };
    const previousScrollBehavior = html.style.scrollBehavior;
    body.style.position = 'fixed';
    body.style.top = `-${scrollY}px`;
    body.style.left = '0';
    body.style.right = '0';
    body.style.width = '100%';
    body.style.overflow = 'hidden';

    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', onKeyDown);
      body.style.position = previousBody.position;
      body.style.top = previousBody.top;
      body.style.left = previousBody.left;
      body.style.right = previousBody.right;
      body.style.width = previousBody.width;
      body.style.overflow = previousBody.overflow;
      html.style.scrollBehavior = 'auto';
      window.scrollTo(0, scrollY);
      html.style.scrollBehavior = previousScrollBehavior;
      const fallbackTrigger = document.querySelector<HTMLElement>(
        `[data-diagnostic-trigger="${unit.id}"]`
      );
      const target =
        previous && previous !== document.body && previous.isConnected
          ? previous
          : fallbackTrigger;
      target?.focus?.({ preventScroll: true });
    };
  }, [open, unit, onClose]);

  if (typeof document === 'undefined' || !unit || !levelInfo || !diagnostics) {
    return null;
  }

  const motionDuration = reduceMotion ? 0.12 : 0.24;
  const panelMotion = reduceMotion
    ? {
        initial: { opacity: 0 },
        animate: { opacity: 1 },
        exit: { opacity: 0 },
      }
    : {
        initial: { opacity: 0, y: 24 },
        animate: { opacity: 1, y: 0 },
        exit: { opacity: 0, y: 16 },
      };

  const { focusSkill, focusTheme } = diagnostics;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="diagnostic-sheet"
          className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: motionDuration }}
        >
          <div
            className="absolute inset-0 bg-black/45 dark:bg-black/70"
            onClick={onClose}
            aria-hidden="true"
          />

          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="diagnostic-sheet-title"
            aria-describedby="diagnostic-sheet-caption"
            tabIndex={-1}
            initial={panelMotion.initial}
            animate={panelMotion.animate}
            exit={panelMotion.exit}
            transition={
              reduceMotion
                ? { duration: motionDuration }
                : { duration: motionDuration, ease: [0.22, 1, 0.36, 1] }
            }
            className="relative w-full sm:max-w-lg max-h-[90dvh] sm:max-h-[85dvh] overflow-y-auto bg-card border border-border rounded-t-2xl sm:rounded-2xl shadow-[0_18px_50px_rgba(25,20,18,0.24)] p-5 sm:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-6 outline-none"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h2
                  id="diagnostic-sheet-title"
                  className="font-serif text-[28px] leading-tight text-foreground tabular-nums"
                >
                  Unit {unit.id} · Level {levelInfo.level}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground tabular-nums">
                  {levelInfo.isMaxLevel
                    ? 'Max level reached'
                    : `${levelInfo.xpIntoLevel} / ${levelInfo.xpForNextLevel} XP toward Level ${levelInfo.level + 1}`}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {unit.theme} · {unit.era}
                </p>
              </div>

              <button
                type="button"
                data-autofocus
                onClick={onClose}
                aria-label="Close diagnostics"
                className="flat-btn w-11 h-11 min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-foreground shrink-0 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Unit accuracy appears inside the unit drill-down. */}
            <div id="diagnostic-sheet-caption" className="mt-5 pt-5 border-t border-border">
              <p className="text-xs font-medium text-muted-foreground">Accuracy</p>
              {diagnostics.accuracyPercent === null ? (
                <p className="mt-2 text-lg text-foreground">No answers yet.</p>
              ) : (
                <>
                  <p className="mt-1 font-serif text-5xl sm:text-6xl leading-none text-foreground tabular-nums">
                    {diagnostics.accuracyPercent}%
                  </p>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {diagnostics.caption}
                    {diagnostics.earlyEstimate && <span> Early estimate.</span>}
                  </p>
                </>
              )}
            </div>

            {dueCount > 0 && onStartReview && (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent/25 bg-accent-tint px-4 py-3">
                <p className="text-sm text-foreground">
                  <span className="font-semibold text-accent tabular-nums">
                    {dueCount} {dueCount === 1 ? 'question' : 'questions'} due
                  </span>{' '}
                  from your last practice.
                </p>
                <GlassButton size="sm" onClick={onStartReview}>
                  Review {dueCount === 1 ? 'it' : 'them'}
                </GlassButton>
              </div>
            )}

            {focusSkill || focusTheme ? (
              <div className="mt-5 rounded-xl bg-[var(--flat-fill)] p-4 sm:p-5 space-y-4">
                <p className="text-xs font-medium text-muted-foreground">Focus</p>

                {focusSkill && (
                  <div className="space-y-1.5">
                    <p className="text-base font-semibold text-foreground">
                      Focus next: {focusSkill.label}
                    </p>
                    <p className="text-sm text-muted-foreground tabular-nums">
                      {focusSkill.accuracyPercent}% over {focusSkill.attempts} recent{' '}
                      {focusSkill.attempts === 1 ? 'question' : 'questions'}
                    </p>
                    <div className="pt-1.5">
                      <GlassButton
                        size="md"
                        onClick={() => onLaunchSkill(focusSkill.tag as SkillTag)}
                      >
                        Practice {focusSkill.label}
                      </GlassButton>
                    </div>
                  </div>
                )}

                {focusTheme && (
                  <div
                    className={cn(
                      'space-y-1.5',
                      focusSkill && 'pt-4 border-t border-border'
                    )}
                  >
                    <p className="text-base font-semibold text-foreground">
                      Needs the most work: {focusTheme.label}
                    </p>
                    <p className="text-sm text-muted-foreground tabular-nums">
                      {focusTheme.accuracyPercent}% over {focusTheme.attempts} recent{' '}
                      {focusTheme.attempts === 1 ? 'question' : 'questions'}
                    </p>
                    <div className="pt-1.5">
                      <GlassButton
                        size="md"
                        variant={focusSkill ? 'glass' : 'primary'}
                        onClick={() => onLaunchTheme(focusTheme.tag as ThemeTag)}
                      >
                        Practice {focusTheme.label}
                      </GlassButton>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-5 rounded-xl bg-[var(--flat-fill)] p-4 sm:p-5">
                <p className="text-sm text-foreground/85">
                  {diagnostics.fallback === 'no_clear_weak_spot'
                    ? 'No clear weak spot yet.'
                    : 'Answer a few more questions to see patterns.'}
                </p>
              </div>
            )}

            {diagnostics.trendLabel && (
              <div className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
                {diagnostics.trend === 'improving' ? (
                  <TrendingUp size={15} aria-hidden="true" />
                ) : diagnostics.trend === 'down' ? (
                  <TrendingDown size={15} aria-hidden="true" />
                ) : (
                  <Minus size={15} aria-hidden="true" />
                )}
                <span>
                  Trend:{' '}
                  <span className="font-medium">{diagnostics.trendLabel}</span>
                </span>
              </div>
            )}

            <p className="mt-4 text-xs text-muted-foreground">
              Rolling window — improves as you answer more.
            </p>

            <GlassButton variant="glass" size="md" onClick={onClose} className="mt-5 w-full">
              Close
            </GlassButton>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
