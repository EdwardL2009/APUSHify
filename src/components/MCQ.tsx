import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import {
  CheckCircle2,
  XCircle,
  ChevronRight,
  RotateCw,
  Sparkles,
  Plus,
  X,
  BookOpen,
  ChevronDown,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  APUSH_UNITS,
  AI_MODEL_OPTIONS,
  Question,
  UserProfile,
  isUserAdmin,
} from '../types';
import { auth, recordQuestionAttempt } from '../lib/firebase';
import { loadStudyNotesForUnits } from '../lib/notes-service';
import { aiService } from '../lib/ai-services';
import { cn } from '../lib/utils';
import { haptics } from '../lib/haptics';
import { GlassButton, GlassPanel } from './ui/glass';

interface MCQProps {
  userProfile: UserProfile | null;
  preselectedUnits: string[] | null;
  onClearPreselectedUnits: () => void;
}

export default function MCQ({
  userProfile,
  preselectedUnits,
  onClearPreselectedUnits,
}: MCQProps) {
  const isAdmin = isUserAdmin(
    userProfile?.email ?? auth.currentUser?.email,
    userProfile?.uid ?? auth.currentUser?.uid
  );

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

  const [loading, setLoading] = useState(false);
  const [cachedBatch, setCachedBatch] = useState<Question[]>([]);
  const [isPrefetching, setIsPrefetching] = useState(false);
  const [appending, setAppending] = useState(false);
  const [explaining, setExplaining] = useState(false);
  const [deepDiveText, setDeepDiveText] = useState<string | null>(null);

  const handleModelChange = (val: string) => {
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
    async (existingQuestions: Question[], periods: string[]) => {
      if (isPrefetching || !auth.currentUser) return;
      setIsPrefetching(true);
      try {
        const bundle = await loadStudyNotesForUnits(periods);
        const excludeTexts = existingQuestions.map((q) => q.text);
        const { questions: nextFive } = await aiService.generateQuestions(
          bundle.content,
          periods,
          5,
          excludeTexts,
          isAdmin ? modelSelection : undefined
        );
        if (nextFive.length > 0) {
          setCachedBatch(nextFive);
        }
      } catch {
        // Silent background prefetch failure
      } finally {
        setIsPrefetching(false);
      }
    },
    [isPrefetching, isAdmin, modelSelection]
  );

  const startSession = useCallback(
    async (periodsOverride?: string[]) => {
      if (!auth.currentUser) return;
      const activePeriods = periodsOverride ?? selectedPeriods;
      haptics.medium();
      setLoading(true);
      setCachedBatch([]);
      setDeepDiveText(null);

      try {
        const bundle = await loadStudyNotesForUnits(activePeriods);
        const { questions: generated, isOfflineFallback } =
          await aiService.generateQuestions(
            bundle.content,
            activePeriods,
            5,
            [],
            isAdmin ? modelSelection : undefined
          );

        setQuestions(generated);
        setCurrentIndex(0);
        setSelectedOption(null);
        setIsAnswered(false);
        setScore(0);

        if (isOfflineFallback) {
          toast.info('Loaded curated offline APUSH drills.');
        } else {
          toast.success(`Generated ${generated.length} APUSH questions.`);
        }

        prefetchNextBatch(generated, activePeriods);
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : 'Could not start practice session.');
      } finally {
        setLoading(false);
      }
    },
    [selectedPeriods, isAdmin, modelSelection, prefetchNextBatch]
  );

  // Handle direct jump from Home unit card
  useEffect(() => {
    if (preselectedUnits && preselectedUnits.length > 0) {
      setSelectedPeriods(preselectedUnits);
      onClearPreselectedUnits();
      startSession(preselectedUnits);
    }
  }, [preselectedUnits, onClearPreselectedUnits, startSession]);

  const handleLoadMore = async () => {
    if (appending || !auth.currentUser) return;
    setAppending(true);
    haptics.tap();

    if (cachedBatch.length > 0) {
      const next = [...questions, ...cachedBatch];
      setQuestions(next);
      setCachedBatch([]);
      setAppending(false);
      toast.success(`Added ${cachedBatch.length} new questions from background queue!`);
      prefetchNextBatch(next, selectedPeriods);
      return;
    }

    try {
      const bundle = await loadStudyNotesForUnits(selectedPeriods);
      const excludeTexts = questions.map((q) => q.text);
      const { questions: generated } = await aiService.generateQuestions(
        bundle.content,
        selectedPeriods,
        5,
        excludeTexts,
        isAdmin ? modelSelection : undefined
      );
      const next = [...questions, ...generated];
      setQuestions(next);
      toast.success(`Loaded ${generated.length} more questions.`);
      prefetchNextBatch(next, selectedPeriods);
    } catch {
      toast.error('Failed to load additional questions.');
    } finally {
      setAppending(false);
    }
  };

  const handleAnswer = useCallback(
    async (optionIndex: number) => {
      if (isAnswered || !auth.currentUser || !questions[currentIndex]) return;
      const currentQ = questions[currentIndex];
      const isCorrect = optionIndex === currentQ.correctAnswer;

      setSelectedOption(optionIndex);
      setIsAnswered(true);

      if (isCorrect) {
        setScore((s) => s + 1);
        haptics.success();
      } else {
        haptics.error();
      }

      try {
        await recordQuestionAttempt(auth.currentUser.uid, userProfile, currentQ, isCorrect);
      } catch {
        toast.error('Could not sync attempt to cloud.');
      }
    },
    [isAnswered, questions, currentIndex, userProfile]
  );

  const handleNext = useCallback(() => {
    haptics.tap();
    if (currentIndex < questions.length - 1) {
      setCurrentIndex((i) => i + 1);
      setSelectedOption(null);
      setIsAnswered(false);
      setDeepDiveText(null);
    } else {
      const pct = Math.round((score / questions.length) * 100);
      toast.success('Practice Complete!', {
        description: `Session accuracy: ${pct}% (${score}/${questions.length})`,
      });
      setQuestions([]);
      setDeepDiveText(null);
    }
  }, [currentIndex, questions.length, score]);

  const handleDeepDive = async () => {
    const currentQ = questions[currentIndex];
    if (!currentQ || selectedOption === null || explaining) return;
    haptics.tap();
    setExplaining(true);
    try {
      const detail = await aiService.getDetailedExplanation(
        currentQ.text,
        currentQ.options[currentQ.correctAnswer],
        currentQ.options[selectedOption],
        currentQ.explanation,
        isAdmin ? modelSelection : undefined
      );
      setDeepDiveText(detail);
    } catch {
      toast.error('Could not load Deep Dive.');
    } finally {
      setExplaining(false);
    }
  };

  // Keyboard shortcuts for desktop users (1-4 to answer, Enter/Right for next)
  useEffect(() => {
    if (questions.length === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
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
    setSelectedPeriods((prev) =>
      prev.includes(unitId) ? prev.filter((id) => id !== unitId) : [...prev, unitId]
    );
  };

  if (loading) {
    return (
      <div className="min-h-[65dvh] flex flex-col items-center justify-center text-center px-4">
        <GlassPanel className="p-8 sm:p-10 max-w-md w-full space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-emerald-500/15 text-emerald-500 flex items-center justify-center mx-auto animate-pulse">
            <Sparkles size={30} />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-xl font-heading font-extrabold text-foreground">
              Preparing 5 APUSH Questions
            </h3>
            <p className="text-sm text-muted-foreground">
              Synthesizing stimulus-ready multiple-choice drills from your study notes…
            </p>
          </div>
          <div className="h-2 w-full rounded-full bg-black/5 dark:bg-white/10 overflow-hidden">
            <motion.div
              className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full"
              initial={{ width: '12%' }}
              animate={{ width: '92%' }}
              transition={{ duration: 4, ease: 'easeOut' }}
            />
          </div>
        </GlassPanel>
      </div>
    );
  }

  // Unit Picker Screen
  if (questions.length === 0) {
    return (
      <div className="space-y-6">
        <header className="space-y-1">
          <h1 className="text-2xl sm:text-4xl font-heading font-black text-foreground">
            Practice Drills
          </h1>
          <p className="text-sm text-muted-foreground">
            Select one or more APUSH periods or train across all 9 units.
          </p>
        </header>

        <GlassPanel className="p-5 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
              Choose Historical Units
            </h2>
            <button
              onClick={() => {
                haptics.tap();
                setSelectedPeriods([]);
              }}
              className={cn(
                'px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer',
                selectedPeriods.length === 0
                  ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/25'
                  : 'liquid-glass-subtle text-foreground hover:bg-white/80 dark:hover:bg-white/10'
              )}
            >
              All Periods (1–9)
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {APUSH_UNITS.map((unit) => {
              const isSelected = selectedPeriods.includes(unit.id);
              return (
                <button
                  key={unit.id}
                  onClick={() => togglePeriod(unit.id)}
                  className={cn(
                    'rounded-2xl p-4 text-left flex items-center gap-3.5 transition-all cursor-pointer border',
                    isSelected
                      ? 'bg-emerald-500/12 border-emerald-500/50 text-foreground shadow-sm'
                      : 'liquid-glass-subtle border-transparent hover:border-black/10 dark:hover:border-white/15'
                  )}
                >
                  <div
                    className={cn(
                      'w-10 h-10 rounded-xl flex items-center justify-center font-heading font-black text-base shrink-0',
                      isSelected
                        ? 'bg-emerald-500 text-white'
                        : 'bg-black/5 dark:bg-white/10 text-muted-foreground'
                    )}
                  >
                    {unit.id}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-foreground truncate">{unit.theme}</p>
                    <p className="text-[11px] text-muted-foreground">{unit.era}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {isAdmin && (
            <div className="liquid-glass-subtle rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-dashed border-emerald-500/30">
              <div className="flex items-center gap-2 text-xs font-bold text-foreground">
                <Sparkles size={15} className="text-emerald-500" />
                <span>Admin AI Model Routing</span>
              </div>
              <div className="relative min-w-[220px]">
                <select
                  value={modelSelection}
                  onChange={(e) => handleModelChange(e.target.value)}
                  className="w-full liquid-glass-subtle rounded-xl py-2 pl-3.5 pr-9 text-xs font-semibold text-foreground appearance-none outline-none cursor-pointer"
                >
                  {AI_MODEL_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id} className="bg-background text-foreground">
                      {opt.label}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={14}
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                />
              </div>
            </div>
          )}

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-xs text-muted-foreground">
              {selectedPeriods.length === 0
                ? 'Active scope: All Periods (Units 1–9)'
                : `Active scope: Unit${selectedPeriods.length > 1 ? 's' : ''} ${[...selectedPeriods].sort().join(', ')}`}
            </p>
            <GlassButton
              variant="emerald"
              size="lg"
              onClick={() => startSession()}
              className="w-full sm:w-auto min-w-[220px]"
            >
              Generate 5 Questions
              <ChevronRight size={18} />
            </GlassButton>
          </div>
        </GlassPanel>
      </div>
    );
  }

  const currentQ = questions[currentIndex];
  const progressPct = ((currentIndex + 1) / questions.length) * 100;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Top Session Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="text-lg sm:text-2xl font-heading font-black text-foreground">
            Question {currentIndex + 1}{' '}
            <span className="text-muted-foreground font-semibold">/ {questions.length}</span>
          </span>
          <span className="px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-xs font-bold">
            {score} Correct
          </span>
        </div>

        <div className="flex items-center gap-2">
          <GlassButton
            variant="glass"
            size="sm"
            onClick={handleLoadMore}
            disabled={appending}
            title="Append 5 more unique questions"
          >
            {appending ? <RotateCw size={14} className="animate-spin" /> : <Plus size={14} />}
            <span>{cachedBatch.length > 0 ? 'Add 5 Ready' : 'Load 5 More'}</span>
          </GlassButton>
          <GlassButton
            variant="ghost"
            size="sm"
            onClick={() => {
              haptics.tap();
              setQuestions([]);
              setDeepDiveText(null);
            }}
          >
            <X size={15} /> Exit
          </GlassButton>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="h-2 w-full rounded-full bg-black/5 dark:bg-white/10 overflow-hidden">
        <motion.div
          className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full"
          animate={{ width: `${progressPct}%` }}
          transition={{ duration: 0.35 }}
        />
      </div>

      {/* Active Question Card */}
      <AnimatePresence mode="wait">
        <motion.div
          key={currentQ.id}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.22 }}
          className="space-y-4"
        >
          <GlassPanel className="p-5 sm:p-7 space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-primary/12 text-primary text-[11px] font-bold uppercase tracking-wider">
                Unit {currentQ.unit}
              </span>
              <span className="liquid-glass-subtle px-3 py-1 rounded-full text-[11px] font-semibold text-muted-foreground">
                {currentQ.category}
              </span>
              <span
                className={cn(
                  'px-3 py-1 rounded-full text-[11px] font-bold',
                  currentQ.difficulty === 'Challenging'
                    ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                    : 'bg-sky-500/15 text-sky-600 dark:text-sky-400'
                )}
              >
                {currentQ.difficulty}
              </span>
            </div>

            <h2 className="text-base sm:text-xl font-heading font-bold text-foreground leading-snug">
              {currentQ.text}
            </h2>

            <div className="grid grid-cols-1 gap-3 pt-1">
              {currentQ.options.map((option, idx) => {
                const isCorrect = idx === currentQ.correctAnswer;
                const isSelected = selectedOption === idx;
                const letters = ['A', 'B', 'C', 'D'];

                return (
                  <button
                    key={idx}
                    disabled={isAnswered}
                    onClick={() => handleAnswer(idx)}
                    className={cn(
                      'w-full p-4 sm:p-5 rounded-2xl text-left flex items-center justify-between gap-4 border transition-all cursor-pointer',
                      !isAnswered &&
                        'liquid-glass-subtle hover:bg-white/85 dark:hover:bg-white/12 hover:border-primary/30 active:scale-[0.99]',
                      isAnswered &&
                        isCorrect &&
                        'bg-emerald-500/15 border-emerald-500 text-foreground font-semibold',
                      isAnswered &&
                        isSelected &&
                        !isCorrect &&
                        'bg-rose-500/15 border-rose-500 text-foreground font-semibold',
                      isAnswered &&
                        !isCorrect &&
                        !isSelected &&
                        'opacity-45 border-transparent liquid-glass-subtle'
                    )}
                  >
                    <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                      <span
                        className={cn(
                          'w-7 h-7 rounded-lg flex items-center justify-center text-xs font-extrabold shrink-0 mt-0.5 sm:mt-0',
                          isAnswered && isCorrect
                            ? 'bg-emerald-500 text-white'
                            : isAnswered && isSelected && !isCorrect
                              ? 'bg-rose-500 text-white'
                              : 'bg-black/5 dark:bg-white/10 text-muted-foreground'
                        )}
                      >
                        {letters[idx]}
                      </span>
                      <span className="text-sm sm:text-base leading-snug">{option}</span>
                    </div>

                    <div className="shrink-0">
                      {isAnswered && isCorrect && (
                        <CheckCircle2 size={22} className="text-emerald-500" />
                      )}
                      {isAnswered && isSelected && !isCorrect && (
                        <XCircle size={22} className="text-rose-500" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </GlassPanel>

          {/* Explanation & Deep Dive */}
          {isAnswered && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-4"
            >
              <GlassPanel className="p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
                    <BookOpen size={15} /> Explanation
                  </div>
                  {cachedBatch.length > 0 && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      <Zap size={12} /> Next 5 preloaded
                    </span>
                  )}
                </div>

                <p className="text-sm sm:text-base text-foreground/90 leading-relaxed">
                  {currentQ.explanation}
                </p>

                {!deepDiveText ? (
                  <div className="pt-2">
                    <GlassButton
                      variant="glass"
                      size="sm"
                      onClick={handleDeepDive}
                      disabled={explaining}
                    >
                      {explaining ? (
                        <>
                          <RotateCw size={14} className="animate-spin" />
                          Generating Deep Dive...
                        </>
                      ) : (
                        <>
                          <Sparkles size={14} className="text-amber-500" />
                          Deep Dive
                        </>
                      )}
                    </GlassButton>
                  </div>
                ) : (
                  <div className="liquid-glass-subtle rounded-2xl p-4 sm:p-5 space-y-2 border border-primary/20">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
                      <Sparkles size={14} /> Historical Deep Dive
                    </div>
                    <div className="prose prose-sm dark:prose-invert max-w-none text-foreground/90 leading-relaxed">
                      <ReactMarkdown>{deepDiveText}</ReactMarkdown>
                    </div>
                  </div>
                )}
              </GlassPanel>

              <div className="flex flex-col sm:flex-row gap-3">
                <GlassButton
                  variant="emerald"
                  size="lg"
                  onClick={handleNext}
                  className="flex-1"
                >
                  {currentIndex === questions.length - 1 ? 'Finish Session' : 'Next Question'}
                  <ChevronRight size={18} />
                </GlassButton>

                {currentIndex === questions.length - 1 && (
                  <GlassButton
                    variant="glass"
                    size="lg"
                    onClick={handleLoadMore}
                    disabled={appending}
                  >
                    <Plus size={18} />
                    Load 5 More
                  </GlassButton>
                )}
              </div>
            </motion.div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
