import { useCallback, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ChevronRight, Coins, Flame } from 'lucide-react';
import { APUSH_UNITS, CATEGORIES, UserProfile } from '../types';
import { cn } from '../lib/utils';
import { haptics } from '../lib/haptics';
import { GlassPanel } from './ui/glass';
import DiagnosticSheet from './DiagnosticSheet';
import { useMarloWallet } from '../lib/tokens';
import {
  computeUnitDiagnostics,
  countDueForUnit,
  getLevelInfo,
  getWeeklyActivity,
  summarizeProgress,
  useProgress,
  type SkillTag,
  type ThemeTag,
} from '../lib/progress';

interface ProgressProps {
  userProfile: UserProfile | null;
  onLaunchQuiz: (launch: {
    unitId: string;
    skill?: SkillTag | null;
    theme?: ThemeTag | null;
    mode?: 'practice' | 'review';
  }) => void;
  lockedUnitIds?: string[];
}

export default function Progress({
  userProfile,
  onLaunchQuiz,
  lockedUnitIds = [],
}: ProgressProps) {
  const wallet = useMarloWallet(userProfile?.uid);
  const state = useProgress(userProfile?.uid);
  const reduceMotion = useReducedMotion();
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);

  const summary = useMemo(() => summarizeProgress(state), [state]);

  const weekly = useMemo(() => getWeeklyActivity(state), [state]);
  const weekTotal = weekly.reduce((sum, day) => sum + day.count, 0);
  const weekMax = Math.max(1, ...weekly.map((day) => day.count));

  const categoryStats = useMemo(() => {
    const raw = userProfile?.stats?.categoriesProgress ?? {};
    const byLabel = new Map<string, { correct: number; total: number }>();
    let cloudTotal = 0;
    for (const [key, value] of Object.entries(raw)) {
      if (!value) continue;
      const correct = typeof value.correct === 'number' ? value.correct : 0;
      const total = typeof value.total === 'number' ? value.total : 0;
      cloudTotal += total;
      byLabel.set(key.replace(/_/g, ' '), { correct, total });
    }
    // Guests and offline users have no cloud stats, so use saved local answers.
    if (cloudTotal === 0) {
      for (const [key, progress] of Object.entries(state.questions)) {
        const correct = progress.correct ?? 0;
        const total = correct + (progress.wrong ?? 0);
        if (total === 0) continue;
        const category = state.snapshots[key]?.category ?? 'Other';
        const prev = byLabel.get(category) ?? { correct: 0, total: 0 };
        prev.correct += correct;
        prev.total += total;
        byLabel.set(category, prev);
      }
    }
    return CATEGORIES.map((category) => {
      const data = byLabel.get(category) ?? { correct: 0, total: 0 };
      return {
        category,
        correct: data.correct,
        total: data.total,
        percent: data.total > 0 ? Math.round((data.correct / data.total) * 100) : null,
      };
    });
  }, [userProfile, state]);

  const unitSummaries = useMemo(
    () =>
      APUSH_UNITS.map((unit) => {
        const xp = state.xpByUnit[unit.id] ?? 0;
        return {
          unit,
          xp,
          levelInfo: getLevelInfo(xp),
          due: countDueForUnit(state, unit.id),
          locked: lockedUnitIds.includes(unit.id),
        };
      }),
    [state, lockedUnitIds]
  );

  const selected = selectedUnitId
    ? unitSummaries.find((item) => item.unit.id === selectedUnitId) ?? null
    : null;

  const selectedDiagnostics = useMemo(
    () => (selectedUnitId ? computeUnitDiagnostics(state.history, selectedUnitId) : null),
    [state.history, selectedUnitId]
  );

  const openDiagnostics = useCallback((unitId: string) => {
    setSelectedUnitId(unitId);
  }, []);

  const closeDiagnostics = useCallback(() => {
    setSelectedUnitId(null);
  }, []);

  const launchSkill = useCallback(
    (tag: SkillTag) => {
      if (!selectedUnitId) return;
      haptics.tap();
      onLaunchQuiz({ unitId: selectedUnitId, skill: tag });
    },
    [selectedUnitId, onLaunchQuiz]
  );

  const launchTheme = useCallback(
    (tag: ThemeTag) => {
      if (!selectedUnitId) return;
      haptics.tap();
      onLaunchQuiz({ unitId: selectedUnitId, theme: tag });
    },
    [selectedUnitId, onLaunchQuiz]
  );

  const handleStartReview = useCallback(() => {
    if (!selectedUnitId) return;
    const unitId = selectedUnitId;
    haptics.medium();
    setSelectedUnitId(null);
    onLaunchQuiz({ unitId, mode: 'review' });
  }, [selectedUnitId, onLaunchQuiz]);

  const streak = userProfile?.streak ?? 0;
  const strongest = summary.strongestUnit;

  return (
    <div className="space-y-6 sm:space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-serif text-3xl sm:text-4xl leading-none text-foreground">
            Progress
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Earn XP in each unit. Open a unit to see what to review next.
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs font-medium text-muted-foreground">
          {streak > 0 && (
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Flame size={14} aria-hidden="true" />
              {streak} {streak === 1 ? 'day' : 'days'}
            </span>
          )}
          <span
            className="inline-flex items-center gap-1.5 tabular-nums"
            aria-label={`${wallet.balance} tokens`}
          >
            <Coins size={14} aria-hidden="true" />
            {wallet.balance} tokens
          </span>
        </div>
      </header>

      {/* Compact growth summary. */}
      <section
        aria-label="Growth summary"
        className="bg-card border border-border rounded-2xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-border"
      >
        <div className="px-5 py-4">
          <p className="text-xs text-muted-foreground">Total XP</p>
          <p className="mt-1 font-serif text-3xl leading-none text-foreground tabular-nums">
            {summary.totalXp}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Across all nine units</p>
        </div>

        <div className="px-5 py-4">
          <p className="text-xs text-muted-foreground">Strongest unit</p>
          <p className="mt-1 font-serif text-3xl leading-none text-foreground tabular-nums">
            {strongest ? `Lv ${strongest.level}` : 'Lv 0'}
          </p>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">
            {strongest ? `Unit ${strongest.unitId} · ${strongest.xp} XP` : 'No XP yet'}
          </p>
        </div>

        <div className="px-5 py-4">
          <p className="text-xs text-muted-foreground">Due for review</p>
          <p className="mt-1 font-serif text-3xl leading-none text-foreground tabular-nums">
            {summary.totalDue}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {summary.totalDue === 1 ? 'Question to clear' : 'Questions to clear'}
          </p>
        </div>
      </section>

      {/* Questions answered this week. */}
      <section aria-label="This week" className="bg-card border border-border rounded-2xl px-5 py-4">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-xs text-muted-foreground">This week</p>
          <p className="text-xs font-medium text-foreground tabular-nums">
            {weekTotal} {weekTotal === 1 ? 'question' : 'questions'} answered
          </p>
        </div>
        <div className="mt-3 grid grid-cols-7 gap-2">
          {weekly.map((day) => (
            <div
              key={day.dateKey}
              className="flex flex-col items-center gap-1.5"
              title={`${day.label}: ${day.count}`}
              aria-label={`${day.label}: ${day.count} ${day.count === 1 ? 'question' : 'questions'}`}
            >
              <div className="h-14 w-full max-w-[26px] rounded-md bg-accent-track overflow-hidden flex items-end">
                <div
                  className={cn('w-full rounded-md bg-accent-fill', day.count === 0 && 'opacity-0')}
                  style={{
                    height: `${day.count > 0 ? Math.max(10, Math.round((day.count / weekMax) * 100)) : 0}%`,
                  }}
                />
              </div>
              <span
                className={cn(
                  'text-[10px] font-medium uppercase',
                  day.isToday ? 'text-accent' : 'text-muted-foreground'
                )}
              >
                {day.label}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Nine unit cards, course order. */}
      <section className="space-y-3 sm:space-y-4" aria-label="Unit levels">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-serif text-2xl text-foreground">Units</h2>
          <p className="text-xs text-muted-foreground">Tap a unit for details</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4">
          {unitSummaries.map(({ unit, xp, levelInfo, due, locked }) => (
            <GlassPanel
              key={unit.id}
              className={cn(
                'p-5 h-full flex flex-col',
                locked
                  ? 'opacity-60'
                  : 'cursor-pointer transition-colors hover:border-muted-foreground/60'
              )}
              onClick={locked ? undefined : () => openDiagnostics(unit.id)}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-serif text-[25px] sm:text-[27px] leading-tight text-foreground">
                    Unit {unit.id} ·{' '}
                    <span className="whitespace-nowrap">{unit.era}</span>
                  </h3>
                  <p className="mt-1 text-sm text-muted-foreground">{unit.theme}</p>
                </div>

                {locked ? (
                  <span
                    aria-disabled="true"
                    aria-label={`Unit ${unit.id} is locked`}
                    className="level-pill inline-flex items-center gap-1 min-h-[44px] px-3.5 rounded-full text-sm font-semibold tabular-nums shrink-0 opacity-60 cursor-not-allowed"
                  >
                    Lv {levelInfo.level}
                  </span>
                ) : (
                  <button
                    type="button"
                    data-diagnostic-trigger={unit.id}
                    aria-label={`Open diagnostics for Unit ${unit.id}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      haptics.tap();
                      openDiagnostics(unit.id);
                    }}
                    className="level-pill inline-flex items-center gap-1 min-h-[44px] min-w-[44px] px-3.5 rounded-full text-sm font-semibold tabular-nums shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    Lv {levelInfo.level}
                    <ChevronRight size={15} aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="mt-5 flex-1 flex flex-col justify-end gap-2">
                <div className="flex items-center justify-between gap-2 text-xs min-h-[22px]">
                  {due > 0 ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-accent/25 bg-accent-tint px-2 py-0.5 text-[11px] font-semibold text-accent tabular-nums">
                      {due} due
                    </span>
                  ) : xp === 0 ? (
                    <span className="text-muted-foreground">Not started</span>
                  ) : (
                    <span />
                  )}

                  <span className="font-medium text-foreground tabular-nums">
                    {levelInfo.isMaxLevel
                      ? 'Max level'
                      : `${levelInfo.xpIntoLevel} / ${levelInfo.xpForNextLevel} XP`}
                  </span>
                </div>

                <div
                  role="progressbar"
                  aria-label={`Unit ${unit.id} XP progress`}
                  aria-valuemin={0}
                  aria-valuemax={levelInfo.isMaxLevel ? 100 : levelInfo.xpForNextLevel}
                  aria-valuenow={levelInfo.isMaxLevel ? 100 : levelInfo.xpIntoLevel}
                  className="h-1.5 w-full rounded-full bg-accent-track overflow-hidden"
                >
                  <motion.div
                    className="h-full w-full rounded-full bg-accent-fill"
                    style={{ transformOrigin: 'left' }}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: levelInfo.progress }}
                    transition={
                      reduceMotion
                        ? { duration: 0 }
                        : { duration: 0.4, ease: [0.22, 1, 0.36, 1] }
                    }
                  />
                </div>
              </div>
            </GlassPanel>
          ))}
        </div>
      </section>

      {/* Per-category accuracy from saved study stats. */}
      <section aria-label="Category accuracy" className="space-y-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-serif text-2xl text-foreground">By category</h2>
          <p className="text-xs text-muted-foreground">All answered questions</p>
        </div>
        <div className="bg-card border border-border rounded-2xl divide-y divide-border overflow-hidden">
          {categoryStats.map((item) => (
            <div key={item.category} className="px-4 sm:px-5 py-3">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-foreground">{item.category}</p>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {item.percent === null
                    ? 'No answers yet'
                    : `${item.percent}% · ${item.correct}/${item.total}`}
                </p>
              </div>
              <div
                role="progressbar"
                aria-label={`${item.category} accuracy`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={item.percent ?? 0}
                className="mt-2 h-1.5 w-full rounded-full bg-accent-track overflow-hidden"
              >
                <div
                  className="h-full rounded-full bg-accent-fill"
                  style={{ width: `${item.percent ?? 0}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      <DiagnosticSheet
        open={Boolean(selected)}
        unit={selected?.unit ?? null}
        levelInfo={selected?.levelInfo ?? null}
        diagnostics={selectedDiagnostics}
        dueCount={selected?.due ?? 0}
        onClose={closeDiagnostics}
        onLaunchSkill={launchSkill}
        onLaunchTheme={launchTheme}
        onStartReview={handleStartReview}
      />
    </div>
  );
}
