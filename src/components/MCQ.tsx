import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import {
  CheckCircle2,
  XCircle,
  ChevronRight,
  RotateCw,
  Plus,
  X,
  BookOpen,
  Flag,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  AI_MODEL_OPTIONS,
  Question,
  QuizLaunch,
  UserProfile,
  isUserAdmin,
} from '../types';
import { auth, recordQuestionAttempt, reportQuestion } from '../lib/firebase';
import { aiService } from '../lib/ai-services';
import {
  clearCachedQuestionBatch,
  generateNextQuestionBatch,
  hasCachedQuestionBatch,
  prefetchNextQuestionBatch,
  prefetchQuestionBatch,
  takeCachedQuestionBatch,
} from '../lib/question-loader';
import { readCachedDeepDive, saveCachedDeepDive } from '../lib/question-cache';
import { cn } from '../lib/utils';
import { haptics } from '../lib/haptics';
import { useCalmMode } from '../lib/preferences';
import { MAX_MASTERY, applyAnswer, questionKey } from '../lib/mastery';
import {
  SKILL_LABELS,
  THEME_LABELS,
  buildReviewQuestions,
  getProgressSnapshot,
  getRecentlySeenQuestionTexts,
  recordAnswer,
  type SkillTag,
  type ThemeTag,
} from '../lib/progress';
import {
  awardMasteryMilestone,
  awardPracticeSession,
  recordPracticeAnswer,
  useMarloWallet,
} from '../lib/tokens';
import { GlassButton } from './ui/glass';
import UnitPicker from './UnitPicker';
import Marlo, { MarloState } from './Marlo';

interface TagFilter {
  skill: SkillTag | null;
  theme: ThemeTag | null;
}

type SessionMode = 'practice' | 'review';

interface MCQProps {
  userProfile: UserProfile | null;
  guest?: boolean;
  launch: QuizLaunch | null;
  onClearLaunch: () => void;
  onReturnToProgress: () => void;
}

export default function MCQ({
  userProfile,
  guest = false,
  launch,
  onClearLaunch,
  onReturnToProgress,
}: MCQProps) {
  const profileUid = userProfile?.uid;
  const isAdmin = isUserAdmin(
    userProfile?.email ?? auth.currentUser?.email,
    userProfile?.uid ?? auth.currentUser?.uid
  );
  const wallet = useMarloWallet(profileUid);
  const [calm] = useCalmMode();
  const reduceMotion = useReducedMotion();
  const stillMotion = calm || !!reduceMotion;

  const [modelSelection, setModelSelection] = useState<string>(() => {
    try {
      return localStorage.getItem('admin_model_selection') || 'standard';
    } catch {
      return 'standard';
    }
  });

  const [selectedPeriods, setSelectedPeriods] = useState<string[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [score, setScore] = useState(0);
  const [marloState, setMarloState] = useState<MarloState>('idle');
  const [activeFilter, setActiveFilter] = useState<TagFilter>({ skill: null, theme: null });
  const [returnToProgress, setReturnToProgress] = useState(false);
  const [xpAwarded, setXpAwarded] = useState(0);
  const [sessionMode, setSessionMode] = useState<SessionMode>('practice');

  const [loading, setLoading] = useState(false);
  const handledLaunchRef = useRef<number | null>(null);
  const prefetchRequestRef = useRef(0);
  const prefetchedForCountRef = useRef(0);
  const offlineSessionRef = useRef(false);
  const pickerSelectionChosenRef = useRef(false);
  const deepDiveRequestRef = useRef(0);
  const [cachedBatch, setCachedBatch] = useState<Question[]>([]);
  const [isPrefetching, setIsPrefetching] = useState(false);
  const [appending, setAppending] = useState(false);
  const [explaining, setExplaining] = useState(false);
  const [deepDiveText, setDeepDiveText] = useState<string | null>(null);
  const [reportedIds, setReportedIds] = useState<Set<string>>(new Set());
  const [reporting, setReporting] = useState(false);

  const handleModelChange = (val: string) => {
    pickerSelectionChosenRef.current = true;
    setModelSelection(val);
    try {
      localStorage.setItem('admin_model_selection', val);
    } catch {
      // Ignore storage error
    }
    const found = AI_MODEL_OPTIONS.find((m) => m.id === val);
    toast.success(`Model priority: ${found?.label || val}`);
  };

  const prefetchNextBatch = useCallback(
    async (existingQuestions: Question[], periods: string[], filter?: TagFilter) => {
      if (!auth.currentUser) return;
      const requestId = ++prefetchRequestRef.current;
      setIsPrefetching(true);
      try {
        const excludeTexts = existingQuestions.map((q) => q.text);
        const seenTexts = getRecentlySeenQuestionTexts(getProgressSnapshot(profileUid), periods);
        const { questions: nextFive, isOfflineFallback } = await prefetchNextQuestionBatch(
          periods,
          filter,
          isAdmin ? modelSelection : undefined,
          excludeTexts,
          seenTexts
        );
        // Drop the result if a newer session started while this one loaded.
        if (requestId === prefetchRequestRef.current && !isOfflineFallback && nextFive.length > 0) {
          setCachedBatch(nextFive);
        }
      } catch {
        // Silent background prefetch failure
      } finally {
        if (requestId === prefetchRequestRef.current) {
          setIsPrefetching(false);
        }
      }
    },
    [isAdmin, modelSelection, profileUid]
  );

  const startSession = useCallback(
    async (periodsOverride?: string[], filterOverride?: TagFilter) => {
      const activePeriods = periodsOverride ?? selectedPeriods;
      const filter = filterOverride ?? activeFilter;
      haptics.medium();
      // Invalidate any background prefetch from an earlier selection.
      prefetchRequestRef.current += 1;
      setIsPrefetching(false);
      prefetchedForCountRef.current = 0;
      offlineSessionRef.current = false;
      setSessionMode('practice');
      setLoading(true);
      setCachedBatch([]);
      setDeepDiveText(null);
      setExplaining(false);
      deepDiveRequestRef.current += 1;
      setReportedIds(new Set());
      setMarloState('idle');
      setXpAwarded(0);

      try {
        const modelArg = isAdmin ? modelSelection : undefined;
        let generated: Question[];
        let isOfflineFallback = false;
        let fallbackReason: string | undefined;

        const cached = takeCachedQuestionBatch(activePeriods, filter, modelArg);
        if (cached) {
          generated = cached;
        } else {
          const seenTexts = getRecentlySeenQuestionTexts(getProgressSnapshot(profileUid), activePeriods);
          const batch = await prefetchQuestionBatch(activePeriods, filter, modelArg, seenTexts);
          // The batch was prefetched for this start. It is used now, so remove the copy.
          clearCachedQuestionBatch(activePeriods, filter, modelArg);
          generated = batch.questions;
          isOfflineFallback = batch.isOfflineFallback;
          fallbackReason = batch.fallbackReason;
        }

        if (generated.length === 0) {
          setQuestions([]);
          toast.error('No questions match this focus yet. Try another unit or clear the focus.');
          return;
        }

        setQuestions(generated);
        setCurrentIndex(0);
        setSelectedOption(null);
        setIsAnswered(false);
        setScore(0);
        offlineSessionRef.current = isOfflineFallback;

        if (isOfflineFallback) {
          toast.info(
            guest ? 'Using offline sample questions. Sign in for AI questions.' : 'Using offline questions.',
            {
              description: isAdmin ? fallbackReason?.slice(0, 160) : undefined,
            }
          );
        } else {
          toast.success(`Loaded ${generated.length} questions.`);
        }
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : 'Could not start practice session.');
      } finally {
        setLoading(false);
      }
    },
    [selectedPeriods, activeFilter, isAdmin, modelSelection, profileUid, guest]
  );

  // Serve the saved questions that were missed. No AI call is needed.
  const startReviewSession = useCallback(
    (units: string[]) => {
      haptics.medium();
      prefetchRequestRef.current += 1;
      setIsPrefetching(false);
      prefetchedForCountRef.current = 0;
      offlineSessionRef.current = false;
      pickerSelectionChosenRef.current = false;
      setCachedBatch([]);
      setDeepDiveText(null);
      setExplaining(false);
      deepDiveRequestRef.current += 1;
      setReportedIds(new Set());
      setMarloState('idle');
      setXpAwarded(0);

      const due = buildReviewQuestions(getProgressSnapshot(profileUid), units);
      if (due.length === 0) {
        setQuestions([]);
        setSessionMode('practice');
        toast.info('No questions are due for review right now.');
        return;
      }

      setSessionMode('review');
      setQuestions(due);
      setCurrentIndex(0);
      setSelectedOption(null);
      setIsAnswered(false);
      setScore(0);
      toast.success(`Reviewing ${due.length} due ${due.length === 1 ? 'question' : 'questions'}.`);
    },
    [profileUid]
  );

  // Handle launches from Home (unit practice or review) and Progress (focus drills).
  useEffect(() => {
    if (!launch || handledLaunchRef.current === launch.id) return;
    handledLaunchRef.current = launch.id;
    const filter: TagFilter = {
      skill: launch.skill ?? null,
      theme: launch.theme ?? null,
    };
    setSelectedPeriods(launch.units);
    setActiveFilter(filter);
    setReturnToProgress(launch.returnTo === 'progress');
    onClearLaunch();
    if (launch.mode === 'review') {
      startReviewSession(launch.units);
    } else {
      startSession(launch.units, filter);
    }
  }, [launch, onClearLaunch, startSession, startReviewSession]);

  // Warm the cache for a chosen unit or focus before the user taps Start.
  // "All units" and a just-finished session wait, so unused batches do not spend tokens.
  useEffect(() => {
    if (loading || questions.length > 0 || isPrefetching || !auth.currentUser) return;
    if (!pickerSelectionChosenRef.current) return;
    if (selectedPeriods.length === 0 && !activeFilter.skill && !activeFilter.theme) return;
    const modelArg = isAdmin ? modelSelection : undefined;
    if (hasCachedQuestionBatch(selectedPeriods, activeFilter, modelArg)) return;
    const timer = window.setTimeout(() => {
      const seenTexts = getRecentlySeenQuestionTexts(getProgressSnapshot(profileUid), selectedPeriods);
      prefetchQuestionBatch(selectedPeriods, activeFilter, modelArg, seenTexts).catch(() => {});
    }, 500);
    return () => window.clearTimeout(timer);
  }, [
    loading,
    questions.length,
    isPrefetching,
    selectedPeriods,
    activeFilter,
    isAdmin,
    modelSelection,
    profileUid,
  ]);

  // Prefetch the next 5 questions when 3 remain in the loaded set (question 3 of 5),
  // so short sessions do not fetch an extra batch. Review sessions use saved questions.
  useEffect(() => {
    if (loading || isPrefetching || offlineSessionRef.current || sessionMode === 'review') return;
    if (questions.length === 0 || cachedBatch.length > 0) return;
    if (questions.length - currentIndex > 3) return;
    if (prefetchedForCountRef.current === questions.length) return;
    prefetchedForCountRef.current = questions.length;
    prefetchNextBatch(questions, selectedPeriods, activeFilter);
  }, [
    loading,
    isPrefetching,
    sessionMode,
    questions,
    currentIndex,
    cachedBatch.length,
    selectedPeriods,
    activeFilter,
    prefetchNextBatch,
  ]);

  const handleLoadMore = async () => {
    if (appending || isPrefetching || sessionMode === 'review') return;
    setAppending(true);
    haptics.tap();

    if (cachedBatch.length > 0) {
      const next = [...questions, ...cachedBatch];
      setQuestions(next);
      setCachedBatch([]);
      setAppending(false);
      clearCachedQuestionBatch(selectedPeriods, activeFilter, isAdmin ? modelSelection : undefined);
      toast.success(`Added ${cachedBatch.length} more questions.`);
      return;
    }

    try {
      const seenTexts = getRecentlySeenQuestionTexts(getProgressSnapshot(profileUid), selectedPeriods);
      const {
        questions: generated,
        isOfflineFallback,
        fallbackReason,
      } = await generateNextQuestionBatch(
        selectedPeriods,
        activeFilter,
        isAdmin ? modelSelection : undefined,
        questions.map((q) => q.text),
        seenTexts
      );
      if (generated.length === 0) {
        toast.info('No more matching questions right now.');
        return;
      }
      const next = [...questions, ...generated];
      setQuestions(next);
      if (isOfflineFallback) {
        toast.info(
          guest ? 'Using offline sample questions. Sign in for AI questions.' : 'Using offline questions.',
          {
            description: isAdmin ? fallbackReason?.slice(0, 160) : undefined,
          }
        );
      } else {
        toast.success(`Loaded ${generated.length} more questions.`);
      }
    } catch {
      toast.error('Failed to load additional questions.');
    } finally {
      setAppending(false);
    }
  };

  const handleAnswer = useCallback(
    async (optionIndex: number) => {
      if (isAnswered || !questions[currentIndex]) return;
      const currentQ = questions[currentIndex];
      const isCorrect = optionIndex === currentQ.correctAnswer;

      setSelectedOption(optionIndex);
      setIsAnswered(true);
      // Wrong answers get encouragement, never a sad or guilty face.
      setMarloState(isCorrect ? 'happy' : 'encouraging');

      const key = questionKey(currentQ.text, currentQ.unit);
      const nextMastery = applyAnswer(key, isCorrect, profileUid);

      const xpResult = recordAnswer(profileUid, {
        questionId: currentQ.id,
        questionText: currentQ.text,
        unit: currentQ.unit,
        correct: isCorrect,
        skill: currentQ.skill ?? null,
        theme: currentQ.theme ?? null,
        source: sessionMode === 'review' ? 'review' : 'practice',
        snapshot: {
          id: currentQ.id,
          text: currentQ.text,
          options: currentQ.options,
          correctAnswer: currentQ.correctAnswer,
          explanation: currentQ.explanation,
          unit: currentQ.unit,
          category: currentQ.category,
          difficulty: currentQ.difficulty,
          skill: currentQ.skill ?? null,
          theme: currentQ.theme ?? null,
        },
      });
      setXpAwarded(xpResult.xpAwarded);
      if (xpResult.leveledUp) {
        toast.success(`Unit ${currentQ.unit} reached Level ${xpResult.levelAfter}.`);
      }

      const daily = recordPracticeAnswer(profileUid);
      let milestoneEarned = 0;
      if (isCorrect && nextMastery >= MAX_MASTERY) {
        milestoneEarned = awardMasteryMilestone(profileUid, key);
      }

      if (isCorrect) {
        setScore((s) => s + 1);
        haptics.success();
      } else {
        haptics.error();
      }

      if (daily.dailyGoalEarned > 0) {
        toast.success(`Daily goal reached. +${daily.dailyGoalEarned} tokens`, {
          description: `${daily.answeredToday}/${daily.goal} practice questions today.`,
        });
      }
      if (milestoneEarned > 0) {
        toast.success(`Mastery milestone. +${milestoneEarned} tokens`, {
          description: 'That question reached 5/5 mastery.',
        });
      }

      const cloudUser = auth.currentUser;
      if (cloudUser) {
        try {
          const streakResult = await recordQuestionAttempt(
            cloudUser.uid,
            userProfile,
            currentQ,
            isCorrect
          );
          if (streakResult.usedFreeze) {
            toast.info('Streak freeze used.', {
              description: `Your ${streakResult.streak}-day streak is safe.`,
            });
          }
        } catch {
          toast.error('Could not sync attempt to cloud.');
        }
      }
    },
    [isAnswered, questions, currentIndex, userProfile, profileUid, sessionMode]
  );

  const handleExit = useCallback(() => {
    haptics.tap();
    prefetchRequestRef.current += 1;
    prefetchedForCountRef.current = 0;
    offlineSessionRef.current = false;
    pickerSelectionChosenRef.current = false;
    setIsPrefetching(false);
    setSessionMode('practice');
    setQuestions([]);
    setCachedBatch([]);
    setDeepDiveText(null);
    setExplaining(false);
    deepDiveRequestRef.current += 1;
    setReportedIds(new Set());
    setMarloState('idle');
    setXpAwarded(0);
    setIsAnswered(false);
    setSelectedOption(null);
    if (returnToProgress) {
      setReturnToProgress(false);
      setActiveFilter({ skill: null, theme: null });
      setSelectedPeriods([]);
      onReturnToProgress();
    }
  }, [returnToProgress, onReturnToProgress]);

  const handleNext = useCallback(() => {
    haptics.tap();
    setMarloState('idle');
    if (currentIndex < questions.length - 1) {
      setCurrentIndex((i) => i + 1);
      setSelectedOption(null);
      setIsAnswered(false);
      setDeepDiveText(null);
      setExplaining(false);
      deepDiveRequestRef.current += 1;
      setXpAwarded(0);
    } else {
      const totalQuestions = questions.length;
      const isReview = sessionMode === 'review';
      // Review sessions do not pay session tokens, so repeating a review cannot farm them.
      const earned = isReview ? 0 : awardPracticeSession(profileUid, totalQuestions);
      toast.success(isReview ? 'Review complete' : 'Session complete', {
        description: isReview
          ? `You got ${score} of ${totalQuestions} right. Missed questions stay due.`
          : earned > 0
            ? `You answered ${score} of ${totalQuestions} correctly. +${earned} tokens earned.`
            : `You answered ${score} of ${totalQuestions} correctly.`,
      });
      prefetchRequestRef.current += 1;
      prefetchedForCountRef.current = 0;
      offlineSessionRef.current = false;
      pickerSelectionChosenRef.current = false;
      setIsPrefetching(false);
      setSessionMode('practice');
      setQuestions([]);
      setCachedBatch([]);
      setDeepDiveText(null);
      setExplaining(false);
      deepDiveRequestRef.current += 1;
      setReportedIds(new Set());
      setXpAwarded(0);
      if (returnToProgress) {
        setReturnToProgress(false);
        setActiveFilter({ skill: null, theme: null });
        setSelectedPeriods([]);
        onReturnToProgress();
      }
    }
  }, [
    currentIndex,
    questions.length,
    score,
    profileUid,
    sessionMode,
    returnToProgress,
    onReturnToProgress,
  ]);

  const handleDeepDive = async () => {
    const currentQ = questions[currentIndex];
    if (!currentQ || selectedOption === null || explaining) return;
    const qKey = questionKey(currentQ.text, currentQ.unit);
    const cached = readCachedDeepDive(profileUid, qKey, selectedOption);
    if (cached) {
      setDeepDiveText(cached);
      return;
    }
    haptics.tap();
    const requestId = ++deepDiveRequestRef.current;
    setExplaining(true);
    try {
      const detail = await aiService.getDetailedExplanation(
        currentQ.text,
        currentQ.options[currentQ.correctAnswer],
        currentQ.options[selectedOption],
        currentQ.explanation,
        isAdmin ? modelSelection : undefined
      );
      // Ignore a late answer if the session moved on to another question.
      if (requestId !== deepDiveRequestRef.current) return;
      setDeepDiveText(detail.text);
      if (!detail.isFallback) {
        saveCachedDeepDive(profileUid, qKey, selectedOption, detail.text);
      }
    } catch {
      if (requestId === deepDiveRequestRef.current) {
        toast.error('Could not load Deep Dive.');
      }
    } finally {
      if (requestId === deepDiveRequestRef.current) {
        setExplaining(false);
      }
    }
  };

  const handleReport = async () => {
    const currentQ = questions[currentIndex];
    const cloudUser = auth.currentUser;
    if (!currentQ || !cloudUser || reporting || reportedIds.has(currentQ.id)) return;
    setReporting(true);
    haptics.tap();
    try {
      await reportQuestion(cloudUser.uid, currentQ, selectedOption);
      setReportedIds((prev) => new Set(prev).add(currentQ.id));
      haptics.success();
      toast.success('Report sent. Thanks for helping.');
    } catch {
      toast.error('Could not send the report.');
    } finally {
      setReporting(false);
    }
  };

  // Keyboard shortcuts for desktop users (1-4 to answer, Enter/Right for next)
  useEffect(() => {
    if (questions.length === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (!isAnswered && ['1', '2', '3', '4'].includes(e.key)) {
        handleAnswer(Number(e.key) - 1);
      } else if (isAnswered && (e.key === 'Enter' || e.key === 'ArrowRight')) {
        handleNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [questions.length, isAnswered, handleAnswer, handleNext]);

  const togglePeriod = (unitId: string) => {
    haptics.tap();
    pickerSelectionChosenRef.current = true;
    setSelectedPeriods((prev) =>
      prev.includes(unitId) ? prev.filter((id) => id !== unitId) : [...prev, unitId]
    );
  };

  if (loading) {
    return (
      <div className="min-h-[60dvh] flex items-center justify-center px-4">
        <div className="w-full max-w-sm bg-card border border-border rounded-2xl p-6 sm:p-8 text-center space-y-4">
          <div className="flex justify-center">
            <Marlo state="thinking" look={wallet.equipped} size={88} hideInCalm />
          </div>
          <div className="space-y-1.5">
            <h2 className="font-heading text-2xl text-foreground">Preparing 5 questions</h2>
            <p className="text-sm text-muted-foreground">Pulling questions from your notes.</p>
          </div>
        </div>
      </div>
    );
  }

  // Unit picker screen
  if (questions.length === 0) {
    return (
      <UnitPicker
        title="Practice"
        subtitle="Choose units for a 5-question set."
        selectedUnits={selectedPeriods}
        onToggleUnit={togglePeriod}
        onSelectAll={() => {
          pickerSelectionChosenRef.current = false;
          setSelectedPeriods([]);
        }}
        startLabel="Start 5 questions"
        onStart={() => startSession()}
        secondaryAction={
          returnToProgress ? (
            <GlassButton
              variant="ghost"
              size="md"
              onClick={handleExit}
              className="w-full sm:h-12 sm:w-auto"
            >
              Back to Progress
            </GlassButton>
          ) : undefined
        }
        model={
          isAdmin && !guest
            ? { value: modelSelection, onChange: handleModelChange }
            : undefined
        }
        banner={
          activeFilter.skill || activeFilter.theme ? (
            <div className="flex flex-col gap-2.5 rounded-xl bg-[var(--flat-fill)] px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
              <div className="min-w-0 space-y-0.5">
                <p className="text-xs font-semibold text-accent">Focus drill</p>
                <p className="text-sm text-foreground">
                  {selectedPeriods.length > 0
                    ? `Unit${selectedPeriods.length > 1 ? 's' : ''} ${selectedPeriods.join(', ')}`
                    : 'All units'}
                  {activeFilter.skill ? ` · ${SKILL_LABELS[activeFilter.skill]}` : ''}
                  {activeFilter.theme ? ` · ${THEME_LABELS[activeFilter.theme]}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  pickerSelectionChosenRef.current = true;
                  setActiveFilter({ skill: null, theme: null });
                }}
                className="tap-44 inline-flex h-9 shrink-0 cursor-pointer items-center justify-center self-start rounded-full border border-accent/30 bg-card px-4 text-xs font-semibold text-accent transition-colors hover:bg-accent-tint sm:self-auto"
              >
                Clear focus
              </button>
            </div>
          ) : undefined
        }
      />
    );
  }

  const currentQ = questions[currentIndex];
  const progressPct = ((currentIndex + 1) / questions.length) * 100;
  const displayState: MarloState = explaining ? 'thinking' : marloState;
  const loadingNextBatch = isPrefetching && cachedBatch.length === 0;
  const batchBusy = appending || loadingNextBatch;
  const isReview = sessionMode === 'review';
  // Guests use the small offline pool, so loading more would repeat questions.
  const canLoadMore = !isReview && !guest;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Session bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-baseline gap-3">
          <span className="font-heading text-2xl sm:text-3xl text-foreground tabular-nums">
            Question {currentIndex + 1}{' '}
            <span className="text-muted-foreground">/ {questions.length}</span>
          </span>
          <span className="text-xs text-muted-foreground tabular-nums">
            {score} correct
          </span>
          {isReview && (
            <span className="text-xs font-semibold text-accent">Review</span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {canLoadMore && (
            <GlassButton
              variant="glass"
              size="sm"
              onClick={handleLoadMore}
              disabled={batchBusy}
              title="Append 5 more unique questions"
              className="whitespace-nowrap"
            >
              {batchBusy ? (
                <RotateCw size={14} className="animate-spin" aria-hidden="true" />
              ) : (
                <Plus size={14} aria-hidden="true" />
              )}
              <span>
                {cachedBatch.length > 0
                  ? 'Add 5 ready'
                  : loadingNextBatch
                    ? 'Loading 5…'
                    : 'Load 5 more'}
              </span>
            </GlassButton>
          )}
          <GlassButton variant="ghost" size="sm" onClick={handleExit} className="whitespace-nowrap">
            <X size={15} /> Exit
          </GlassButton>
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-1.5 w-full rounded-full bg-accent-track overflow-hidden">
        <motion.div
          className="h-full bg-accent-fill"
          initial={false}
          animate={{ width: `${progressPct}%` }}
          transition={{ duration: stillMotion ? 0 : 0.3 }}
        />
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={currentQ.id}
          initial={stillMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={stillMotion ? { opacity: 1 } : { opacity: 0, y: -8 }}
          transition={{ duration: stillMotion ? 0 : 0.18 }}
          className="space-y-4"
        >
          <article className="bg-card border border-border rounded-2xl p-4 sm:p-6 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <p className="text-xs text-muted-foreground tabular-nums">
                  Unit {currentQ.unit} · {currentQ.category} · {currentQ.difficulty}
                </p>
                {(activeFilter.skill || activeFilter.theme) && (
                  <p className="text-xs font-medium text-accent">
                    Focus:{' '}
                    {activeFilter.skill
                      ? SKILL_LABELS[activeFilter.skill]
                      : THEME_LABELS[activeFilter.theme as ThemeTag]}
                  </p>
                )}
              </div>
              <div className="lg:hidden shrink-0 -mt-1 -mr-1">
                <Marlo
                  look={wallet.equipped}
                  state={displayState}
                  size={48}
                  hideInCalm
                />
              </div>
            </div>

            <h2 className="font-sans text-lg sm:text-xl font-semibold text-foreground leading-relaxed">
              {currentQ.text}
            </h2>

            <div className="grid grid-cols-1 gap-2.5">
              {currentQ.options.map((option, idx) => {
                const isCorrect = idx === currentQ.correctAnswer;
                const isSelected = selectedOption === idx;
                const letters = ['A', 'B', 'C', 'D'];

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={isAnswered}
                    onClick={() => handleAnswer(idx)}
                    className={cn(
                      'w-full min-h-[56px] px-4 py-3.5 rounded-xl text-left flex items-center justify-between gap-4 border transition-colors cursor-pointer',
                      !isAnswered &&
                        'bg-card border-border hover:border-accent/60 hover:bg-[var(--flat-fill)]',
                      isAnswered && isCorrect && 'bg-sage-tint border-sage/60 text-foreground',
                      isAnswered &&
                        isSelected &&
                        !isCorrect &&
                        'bg-clay-tint border-clay/60 text-foreground',
                      isAnswered &&
                        !isCorrect &&
                        !isSelected &&
                        'bg-card border-border opacity-50'
                    )}
                  >
                    <span className="flex items-center gap-3.5 min-w-0">
                      <span
                        className={cn(
                          'w-7 h-7 rounded-md flex items-center justify-center text-xs font-semibold shrink-0',
                          isAnswered && isCorrect
                            ? 'bg-sage text-white'
                            : isAnswered && isSelected && !isCorrect
                              ? 'bg-clay text-white'
                              : 'bg-[var(--flat-fill)] text-muted-foreground'
                        )}
                      >
                        {letters[idx]}
                      </span>
                      <span className="text-sm sm:text-[15px] leading-snug text-foreground">
                        {option}
                      </span>
                    </span>

                    <span className="shrink-0">
                      {isAnswered && isCorrect && (
                        <CheckCircle2 size={20} className="text-sage" />
                      )}
                      {isAnswered && isSelected && !isCorrect && (
                        <XCircle size={20} className="text-clay" />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </article>

          {isAnswered && (
            <motion.div
              initial={stillMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: stillMotion ? 0 : 0.18 }}
              className="space-y-4"
            >
              <section className="bg-card border border-border rounded-2xl p-4 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="flex items-center gap-2 font-sans text-sm font-semibold text-foreground">
                    <BookOpen size={15} className="text-muted-foreground" />
                    Explanation
                  </h3>
                  <div className="flex items-center gap-3">
                    {xpAwarded > 0 && (
                      <span className="text-xs font-semibold text-accent tabular-nums">
                        +{xpAwarded} XP
                      </span>
                    )}
                    {cachedBatch.length > 0 && canLoadMore && (
                      <span className="text-xs text-muted-foreground">5 more ready</span>
                    )}
                    {!guest && (
                      <button
                        type="button"
                        onClick={handleReport}
                        disabled={reporting || reportedIds.has(currentQ.id)}
                        aria-label={
                          reportedIds.has(currentQ.id)
                            ? 'Question reported'
                            : 'Report a problem with this question'
                        }
                        className="text-xs font-medium text-muted-foreground hover:text-foreground inline-flex items-center gap-1 cursor-pointer disabled:opacity-60 disabled:pointer-events-none"
                      >
                        <Flag size={12} aria-hidden="true" />
                        {reportedIds.has(currentQ.id) ? 'Reported' : 'Report'}
                      </button>
                    )}
                  </div>
                </div>

                <p className="text-sm sm:text-base text-foreground/90 leading-relaxed">
                  {currentQ.explanation}
                </p>

                {!deepDiveText ? (
                  <GlassButton
                    variant="glass"
                    size="sm"
                    onClick={handleDeepDive}
                    disabled={explaining}
                  >
                    {explaining ? (
                      <>
                        <RotateCw size={14} className="animate-spin" />
                        Generating…
                      </>
                    ) : (
                      <>
                        <BookOpen size={14} />
                        Deep Dive
                      </>
                    )}
                  </GlassButton>
                ) : (
                  <div className="bg-[var(--flat-fill)] rounded-xl p-4 sm:p-5 space-y-3">
                    <p className="text-xs font-semibold text-accent">Historical Deep Dive</p>
                    <div className="deep-dive">
                      <ReactMarkdown>
                        {deepDiveText.replace(/^\s*#{1,6}\s+Historical Deep Dive\s*(?:\r?\n)+/i, '')}
                      </ReactMarkdown>
                    </div>
                  </div>
                )}
              </section>

              <div className="flex flex-col sm:flex-row gap-3">
                <GlassButton size="lg" onClick={handleNext} className="w-full sm:w-auto sm:flex-1">
                  {currentIndex === questions.length - 1
                    ? isReview
                      ? 'Finish Review'
                      : 'Finish Session'
                    : 'Next Question'}
                  <ChevronRight size={18} />
                </GlassButton>

                {currentIndex === questions.length - 1 && canLoadMore && (
                  <GlassButton
                    variant="glass"
                    size="lg"
                    onClick={handleLoadMore}
                    disabled={batchBusy}
                  >
                    {batchBusy ? (
                      <RotateCw size={18} className="animate-spin" aria-hidden="true" />
                    ) : (
                      <Plus size={18} aria-hidden="true" />
                    )}
                    {cachedBatch.length > 0
                      ? 'Add 5 Ready'
                      : loadingNextBatch
                        ? 'Loading 5…'
                        : 'Load 5 More'}
                  </GlassButton>
                )}
              </div>
            </motion.div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Wide screens: small Marlo in the empty corner. */}
      <div className="hidden lg:block pointer-events-none fixed right-6 bottom-6 z-20">
        <Marlo
          look={wallet.equipped}
          state={displayState}
          size={104}
          hint={
            displayState === 'encouraging'
              ? 'Good try. Read the why, then keep going.'
              : undefined
          }
          hideInCalm
        />
      </div>
    </div>
  );
}
