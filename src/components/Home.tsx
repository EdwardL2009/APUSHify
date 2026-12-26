import { useEffect, useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import { APUSH_UNITS, AppTab, UserProfile, isUserAdmin } from '../types';
import { haptics } from '../lib/haptics';
import { cn } from '../lib/utils';
import { hasCachedQuestionBatch, prefetchQuestionBatch } from '../lib/question-loader';
import { GlassButton } from './ui/glass';
import Marlo from './Marlo';
import { useMarloWallet } from '../lib/tokens';
import { getLookName } from '../lib/wardrobe';
import {
  getLevelInfo,
  getProgressSnapshot,
  getRecentlySeenQuestionTexts,
  summarizeProgress,
  useProgress,
} from '../lib/progress';
import { useCalmMode } from '../lib/preferences';

interface HomeProps {
  userProfile: UserProfile | null;
  guest?: boolean;
  setActiveTab: (tab: AppTab) => void;
  onJumpToUnitPractice: (unitId: string, mode?: 'practice' | 'review') => void;
  onOpenWardrobe: () => void;
}

export default function Home({
  userProfile,
  guest = false,
  setActiveTab,
  onJumpToUnitPractice,
  onOpenWardrobe,
}: HomeProps) {
  const firstName = userProfile?.name?.split(' ')[0] || 'there';
  const streak = userProfile?.streak ?? 0;
  const wallet = useMarloWallet(userProfile?.uid);
  const lookName = getLookName(wallet.equipped);
  const progressState = useProgress(userProfile?.uid);
  const [calm] = useCalmMode();

  const summary = useMemo(() => summarizeProgress(progressState), [progressState]);

  const answeredCount = useMemo(() => {
    const stats = userProfile?.stats;
    if (!stats) return 0;
    if (typeof stats.totalQuestions === 'number' && stats.totalQuestions > 0) {
      return stats.totalQuestions;
    }
    return Object.values(stats.unitsProgress ?? {}).reduce(
      (sum, unit) => sum + (unit?.total ?? 0),
      0
    );
  }, [userProfile]);

  // Prefer a unit with due review questions, then the most-practiced unit.
  const nextReviewUnit = useMemo(() => {
    const cloud = userProfile?.stats?.unitsProgress ?? {};
    const dueByUnit = new Map<string, number>();
    const attemptedByUnit = new Map<string, number>();

    for (const question of Object.values(progressState.questions)) {
      if (question.attempts > 0) {
        attemptedByUnit.set(question.unit, (attemptedByUnit.get(question.unit) ?? 0) + 1);
      }
      if (question.needsReview) {
        dueByUnit.set(question.unit, (dueByUnit.get(question.unit) ?? 0) + 1);
      }
    }

    const pickTop = (map: Map<string, number>) =>
      [...map.entries()].sort(
        (a, b) => b[1] - a[1] || Number(a[0]) - Number(b[0])
      )[0]?.[0] ?? null;

    const practicedCloud = Object.entries(cloud)
      .filter(([, data]) => data && data.total > 0)
      .sort((a, b) => b[1].total - a[1].total || Number(a[0]) - Number(b[0]));

    const unitId =
      pickTop(dueByUnit) ?? practicedCloud[0]?.[0] ?? pickTop(attemptedByUnit);
    if (!unitId) return null;

    const meta = APUSH_UNITS.find((u) => u.id === unitId) ?? null;
    const xp = progressState.xpByUnit[unitId] ?? 0;

    return {
      id: unitId,
      meta,
      total: Math.max(cloud[unitId]?.total ?? 0, attemptedByUnit.get(unitId) ?? 0),
      levelInfo: getLevelInfo(xp),
      due: dueByUnit.get(unitId) ?? 0,
    };
  }, [userProfile, progressState]);

  const dueCount = nextReviewUnit?.due ?? 0;

  // Have the next practice set ready before the user taps the button.
  // Review sets use saved questions, and guests stay on offline questions.
  const nextReviewUnitId = nextReviewUnit?.id ?? null;
  useEffect(() => {
    if (!nextReviewUnitId || guest || dueCount > 0) return;
    const periods = [nextReviewUnitId];
    let modelSelection: string | undefined;
    if (isUserAdmin(userProfile?.email, userProfile?.uid)) {
      try {
        modelSelection = localStorage.getItem('admin_model_selection') || 'standard';
      } catch {
        modelSelection = 'standard';
      }
    }
    if (hasCachedQuestionBatch(periods, undefined, modelSelection)) return;
    const seen = getRecentlySeenQuestionTexts(getProgressSnapshot(userProfile?.uid), periods);
    prefetchQuestionBatch(periods, undefined, modelSelection, seen).catch(() => {});
  }, [nextReviewUnitId, dueCount, guest, userProfile?.email, userProfile?.uid]);
  const greeting = !nextReviewUnit
    ? "I'm Marlo. Want to start with five quick questions?"
    : dueCount > 0
      ? `${dueCount === 1 ? 'One question is' : `${dueCount} questions are`} waiting in Unit ${nextReviewUnit.id}. Want to clear ${dueCount === 1 ? 'it' : 'them'} now?`
      : `Good to see you. Ready for a short review in Unit ${nextReviewUnit.id}?`;

  const stats = [
    { label: 'Total XP', value: summary.totalXp, highlight: false },
    { label: 'Day streak', value: streak, highlight: false },
    { label: 'Questions answered', value: answeredCount, highlight: false },
    { label: 'Due for review', value: summary.totalDue, highlight: summary.totalDue > 0 },
  ];

  return (
    <div className="space-y-4 sm:space-y-7">
      <header>
        <p className="truncate text-sm font-medium text-foreground">
          {userProfile?.school || 'AP US History'}
        </p>
      </header>

      {/* Marlo greets the student. */}
      <section aria-label="Marlo greeting">
        <div className="bg-card border border-border rounded-2xl p-4 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6">
            <div className="flex justify-center sm:justify-start shrink-0 sm:w-[186px]">
              <Marlo
                look={wallet.equipped}
                state="happy"
                size={160}
                widthClassName="w-[96px] sm:w-[160px]"
                animated={!calm}
              />
            </div>

            <div className="flex-1 min-w-0">
              <div className="relative rounded-xl bg-[var(--flat-fill)] px-4 py-3.5 sm:px-5 sm:py-5">
                <span
                  aria-hidden="true"
                  className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 rounded-[2px] bg-[var(--flat-fill)] sm:left-[-6px] sm:top-7 sm:translate-x-0"
                />
                <h1 className="font-serif text-3xl sm:text-4xl leading-tight text-foreground">
                  {firstName === 'there' ? 'Hey there.' : `Hey, ${firstName}.`}
                </h1>
                <p className="mt-1.5 text-[15px] sm:text-base leading-relaxed text-foreground/85">
                  {greeting}
                </p>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-xs text-muted-foreground">
                <span>Wearing {lookName}</span>
                {!guest && (
                  <button
                    type="button"
                    onClick={() => {
                      haptics.tap();
                      onOpenWardrobe();
                    }}
                    className="font-medium text-accent hover:underline cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                  >
                    Change look
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Next review: the clearest next action. */}
      <section className="space-y-3">
        <h2 className="font-serif text-2xl text-foreground">Next review</h2>

        {nextReviewUnit ? (
          <div className="bg-card border border-border rounded-2xl p-4 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground tabular-nums">
                  Unit {nextReviewUnit.id}
                  {nextReviewUnit.meta?.era ? ` · ${nextReviewUnit.meta.era}` : ''}
                </p>
                <h3 className="mt-1 font-serif text-[26px] sm:text-[30px] leading-tight text-foreground">
                  {nextReviewUnit.meta?.theme || `Unit ${nextReviewUnit.id}`}
                </h3>
              </div>
              <span className="shrink-0 text-xs font-medium text-muted-foreground tabular-nums">
                Lv {nextReviewUnit.levelInfo.level}
              </span>
            </div>

            <p className="mt-2.5 text-sm text-muted-foreground">
              {dueCount > 0 ? (
                <>
                  <span className="font-medium text-accent">
                    {dueCount} {dueCount === 1 ? 'question' : 'questions'} due
                  </span>{' '}
                  from your last practice.
                </>
              ) : (
                'No questions due right now.'
              )}
            </p>

            <div className="mt-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground tabular-nums">
                <span>
                  {nextReviewUnit.total}{' '}
                  {nextReviewUnit.total === 1 ? 'question' : 'questions'} practiced
                </span>
                <span>
                  {nextReviewUnit.levelInfo.isMaxLevel
                    ? 'Max level'
                    : `${nextReviewUnit.levelInfo.xpIntoLevel} / ${nextReviewUnit.levelInfo.xpForNextLevel} XP`}
                </span>
              </div>
              <div
                role="progressbar"
                aria-label={`Unit ${nextReviewUnit.id} XP progress`}
                aria-valuemin={0}
                aria-valuemax={
                  nextReviewUnit.levelInfo.isMaxLevel
                    ? 100
                    : nextReviewUnit.levelInfo.xpForNextLevel
                }
                aria-valuenow={
                  nextReviewUnit.levelInfo.isMaxLevel
                    ? 100
                    : nextReviewUnit.levelInfo.xpIntoLevel
                }
                className="h-1.5 w-full rounded-full bg-accent-track overflow-hidden"
              >
                <div
                  className="h-full rounded-full bg-accent-fill"
                  style={{
                    width: `${Math.round(nextReviewUnit.levelInfo.progress * 100)}%`,
                  }}
                />
              </div>
            </div>

            <GlassButton
              size="lg"
              className="mt-4 sm:mt-5 w-full sm:w-auto"
              onClick={() => {
                haptics.medium();
                onJumpToUnitPractice(nextReviewUnit.id, dueCount > 0 ? 'review' : 'practice');
              }}
            >
              {dueCount > 0 ? `Review Unit ${nextReviewUnit.id}` : `Practice Unit ${nextReviewUnit.id}`}
              <ArrowRight size={16} />
            </GlassButton>
          </div>
        ) : (
          <div className="bg-card border border-border rounded-2xl p-4 sm:p-6">
            <h3 className="font-serif text-2xl text-foreground">Nothing due yet</h3>
            <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
              Start with a short practice set. What you miss comes back here for review.
            </p>
            <GlassButton
              size="lg"
              className="mt-4 sm:mt-5 w-full sm:w-auto"
              onClick={() => {
                haptics.medium();
                setActiveTab('mcq');
              }}
            >
              Start practice
              <ArrowRight size={16} />
            </GlassButton>
          </div>
        )}
      </section>

      {/* Study stats at a glance */}
      <section
        aria-label="Study stats"
        className="grid grid-cols-2 sm:grid-cols-4 gap-px rounded-2xl border border-border bg-border overflow-hidden"
      >
        {stats.map((stat) => (
          <div key={stat.label} className="bg-card px-4 py-3 sm:py-3.5">
            <p className="text-xs text-muted-foreground">{stat.label}</p>
            <p
              className={cn(
                'mt-1 font-serif text-2xl sm:text-[28px] leading-none tabular-nums',
                stat.highlight ? 'text-accent' : 'text-foreground'
              )}
            >
              {stat.value}
            </p>
          </div>
        ))}
      </section>

      {/* Practice and Cards quick actions */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => {
            haptics.tap();
            setActiveTab('mcq');
          }}
          className="glass-panel glass-hover rounded-2xl p-3.5 sm:p-5 text-left flex flex-col justify-between gap-3 cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-serif text-xl sm:text-2xl leading-none text-foreground">
              Practice
            </h3>
            <ArrowRight size={16} className="shrink-0 text-muted-foreground" aria-hidden="true" />
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground leading-snug">
            5 APUSH questions with explanations.
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            haptics.tap();
            setActiveTab('flashcards');
          }}
          className="glass-panel glass-hover rounded-2xl p-3.5 sm:p-5 text-left flex flex-col justify-between gap-3 cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-serif text-xl sm:text-2xl leading-none text-foreground">
              Cards
            </h3>
            <ArrowRight size={16} className="shrink-0 text-muted-foreground" aria-hidden="true" />
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground leading-snug">
            Flip cards for key terms and ideas.
          </p>
        </button>
      </div>
    </div>
  );
}
