import { useState, useEffect, useCallback } from 'react';
import { motion } from 'motion/react';
import {
  Sparkles,
  RotateCw,
  Plus,
  ChevronLeft,
  ChevronRight,
  X,
  ChevronDown,
  Zap,
  Layers,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  APUSH_UNITS,
  AI_MODEL_OPTIONS,
  Flashcard,
  UserProfile,
  isUserAdmin,
} from '../types';
import { auth, recordStudyActivity } from '../lib/firebase';
import { loadStudyNotesForUnits } from '../lib/notes-service';
import { aiService } from '../lib/ai-services';
import { cn } from '../lib/utils';
import { haptics } from '../lib/haptics';
import { GlassButton, GlassPanel } from './ui/glass';

interface FlashcardsProps {
  userProfile: UserProfile | null;
}

export default function Flashcards({ userProfile }: FlashcardsProps) {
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
  const [cards, setCards] = useState<Array<Omit<Flashcard, 'userId' | 'createdAt'>>>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  const [loading, setLoading] = useState(false);
  const [cachedCards, setCachedCards] = useState<Array<Omit<Flashcard, 'userId' | 'createdAt'>>>([]);
  const [isPrefetching, setIsPrefetching] = useState(false);
  const [appending, setAppending] = useState(false);

  const handleModelChange = (val: string) => {
    setModelSelection(val);
    try {
      localStorage.setItem('admin_model_selection', val);
    } catch {
      // Ignore
    }
    const found = AI_MODEL_OPTIONS.find((m) => m.id === val);
    toast.success(`Model priority: ${found?.label || val}`);
  };

  const prefetchNextBatch = useCallback(
    async (existingCards: Array<Omit<Flashcard, 'userId' | 'createdAt'>>, periods: string[]) => {
      if (isPrefetching || !auth.currentUser) return;
      setIsPrefetching(true);
      try {
        const bundle = await loadStudyNotesForUnits(periods);
        const excludeFronts = existingCards.map((c) => c.front);
        const { cards: nextFive } = await aiService.generateFlashcards(
          bundle.content,
          periods,
          5,
          excludeFronts,
          isAdmin ? modelSelection : undefined
        );
        if (nextFive.length > 0) {
          setCachedCards(nextFive);
        }
      } catch {
        // Silent background prefetch
      } finally {
        setIsPrefetching(false);
      }
    },
    [isPrefetching, isAdmin, modelSelection]
  );

  const generateDeck = async () => {
    if (!auth.currentUser) return;
    haptics.medium();
    setLoading(true);
    setCachedCards([]);

    try {
      const bundle = await loadStudyNotesForUnits(selectedPeriods);
      const { cards: generated, isOfflineFallback } = await aiService.generateFlashcards(
        bundle.content,
        selectedPeriods,
        5,
        [],
        isAdmin ? modelSelection : undefined
      );

      setCards(generated);
      setCurrentIndex(0);
      setIsFlipped(false);

      recordStudyActivity(auth.currentUser.uid, userProfile).catch(() => {});

      if (isOfflineFallback) {
        toast.info('Loaded curated offline APUSH flashcards.');
      } else {
        toast.success(`Generated ${generated.length} conceptual flashcards.`);
      }

      prefetchNextBatch(generated, selectedPeriods);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Could not generate flashcards.');
    } finally {
      setLoading(false);
    }
  };

  const handleLoadMore = async () => {
    if (appending || !auth.currentUser) return;
    setAppending(true);
    haptics.tap();

    if (cachedCards.length > 0) {
      const combined = [...cards, ...cachedCards];
      setCards(combined);
      setCachedCards([]);
      setAppending(false);
      toast.success(`Appended ${cachedCards.length} flashcards instantly!`);
      prefetchNextBatch(combined, selectedPeriods);
      return;
    }

    try {
      const bundle = await loadStudyNotesForUnits(selectedPeriods);
      const excludeFronts = cards.map((c) => c.front);
      const { cards: generated } = await aiService.generateFlashcards(
        bundle.content,
        selectedPeriods,
        5,
        excludeFronts,
        isAdmin ? modelSelection : undefined
      );
      const combined = [...cards, ...generated];
      setCards(combined);
      toast.success(`Appended ${generated.length} new flashcards.`);
      prefetchNextBatch(combined, selectedPeriods);
    } catch {
      toast.error('Failed to append more cards.');
    } finally {
      setAppending(false);
    }
  };

  const nextCard = useCallback(() => {
    if (cards.length === 0) return;
    haptics.tap();
    setIsFlipped(false);
    setTimeout(() => {
      setCurrentIndex((i) => (i + 1) % cards.length);
    }, 120);
  }, [cards.length]);

  const prevCard = useCallback(() => {
    if (cards.length === 0) return;
    haptics.tap();
    setIsFlipped(false);
    setTimeout(() => {
      setCurrentIndex((i) => (i - 1 + cards.length) % cards.length);
    }, 120);
  }, [cards.length]);

  const toggleFlip = useCallback(() => {
    haptics.tap();
    setIsFlipped((f) => !f);
  }, []);

  // Keyboard support for desktop (Space to flip, Left/Right arrows to step)
  useEffect(() => {
    if (cards.length === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if (e.key === ' ') {
        e.preventDefault();
        toggleFlip();
      } else if (e.key === 'ArrowRight') {
        nextCard();
      } else if (e.key === 'ArrowLeft') {
        prevCard();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cards.length, toggleFlip, nextCard, prevCard]);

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
          <div className="w-16 h-16 rounded-2xl bg-primary/15 text-primary flex items-center justify-center mx-auto animate-pulse">
            <Layers size={30} />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-xl font-heading font-extrabold text-foreground">
              Building 5 Flashcards
            </h3>
            <p className="text-sm text-muted-foreground">
              Distilling key historical terms, acts, and cause-and-effect concepts…
            </p>
          </div>
          <div className="h-2 w-full rounded-full bg-black/5 dark:bg-white/10 overflow-hidden">
            <motion.div
              className="h-full bg-gradient-to-r from-primary to-amber-500 rounded-full"
              initial={{ width: '12%' }}
              animate={{ width: '92%' }}
              transition={{ duration: 3.5, ease: 'easeOut' }}
            />
          </div>
        </GlassPanel>
      </div>
    );
  }

  // Unit Picker Screen
  if (cards.length === 0) {
    return (
      <div className="space-y-6">
        <header className="space-y-1">
          <h1 className="text-2xl sm:text-4xl font-heading font-black text-foreground">
            Study Cards
          </h1>
          <p className="text-sm text-muted-foreground">
            Pick specific APUSH units or review concepts across all periods.
          </p>
        </header>

        <GlassPanel className="p-5 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
              Select Units for Deck
            </h2>
            <button
              onClick={() => {
                haptics.tap();
                setSelectedPeriods([]);
              }}
              className={cn(
                'px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer',
                selectedPeriods.length === 0
                  ? 'liquid-btn-primary'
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
                      ? 'bg-primary/12 border-primary/45 text-foreground shadow-sm'
                      : 'liquid-glass-subtle border-transparent hover:border-black/10 dark:hover:border-white/15'
                  )}
                >
                  <div
                    className={cn(
                      'w-10 h-10 rounded-xl flex items-center justify-center font-heading font-black text-base shrink-0',
                      isSelected
                        ? 'liquid-btn-primary'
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
            <div className="liquid-glass-subtle rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-dashed border-primary/30">
              <div className="flex items-center gap-2 text-xs font-bold text-foreground">
                <Sparkles size={15} className="text-primary" />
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
              variant="primary"
              size="lg"
              onClick={generateDeck}
              className="w-full sm:w-auto min-w-[220px]"
            >
              Generate 5 Cards
              <Sparkles size={17} />
            </GlassButton>
          </div>
        </GlassPanel>
      </div>
    );
  }

  const currentCard = cards[currentIndex];
  const progressPct = ((currentIndex + 1) / cards.length) * 100;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-heading font-black text-foreground">
            Card {currentIndex + 1}{' '}
            <span className="text-muted-foreground font-semibold">/ {cards.length}</span>
          </h2>
          {cachedCards.length > 0 && (
            <p className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
              <Zap size={11} /> Next 5 cards preloaded
            </p>
          )}
        </div>

        <div className="flex items-center gap-2">
          <GlassButton variant="glass" size="sm" onClick={handleLoadMore} disabled={appending}>
            {appending ? <RotateCw size={14} className="animate-spin" /> : <Plus size={14} />}
            <span>{cachedCards.length > 0 ? 'Add 5 Ready' : 'Load 5 More'}</span>
          </GlassButton>
          <GlassButton
            variant="ghost"
            size="sm"
            onClick={() => {
              haptics.tap();
              setCards([]);
            }}
          >
            <X size={15} /> Exit
          </GlassButton>
        </div>
      </div>

      {/* 3D Flip Card */}
      <div className="perspective-1200 h-[360px] sm:h-[420px] w-full">
        <motion.div
          onClick={toggleFlip}
          animate={{ rotateY: isFlipped ? 180 : 0 }}
          transition={{ type: 'spring', stiffness: 260, damping: 22 }}
          className="relative w-full h-full preserve-3d cursor-pointer select-none"
        >
          {/* Front */}
          <div className="absolute inset-0 backface-hidden liquid-glass rounded-[2rem] p-6 sm:p-10 flex flex-col items-center justify-between text-center">
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-primary/12 text-primary text-[11px] font-bold uppercase tracking-wider">
                Unit {currentCard.unit}
              </span>
              <span className="liquid-glass-subtle px-3 py-1 rounded-full text-[11px] font-semibold text-muted-foreground">
                {currentCard.category}
              </span>
            </div>

            <h3 className="text-xl sm:text-3xl font-heading font-extrabold text-foreground leading-snug max-w-lg">
              {currentCard.front}
            </h3>

            <span className="liquid-glass-subtle px-4 py-2 rounded-full text-xs font-semibold text-primary inline-flex items-center gap-2">
              <RotateCw size={13} /> Tap or press Space to flip
            </span>
          </div>

          {/* Back */}
          <div
            style={{ transform: 'rotateY(180deg)' }}
            className="absolute inset-0 backface-hidden rounded-[2rem] p-6 sm:p-10 flex flex-col items-center justify-between text-center bg-gradient-to-br from-primary via-primary-soft to-primary-dark text-white border border-white/25 shadow-2xl"
          >
            <span className="px-3.5 py-1 rounded-full bg-white/20 text-white text-[11px] font-bold uppercase tracking-widest">
              Key Takeaway • Unit {currentCard.unit}
            </span>

            <p className="text-base sm:text-xl font-medium text-white leading-relaxed max-w-lg">
              {currentCard.back}
            </p>

            <span className="text-xs font-semibold text-white/75 inline-flex items-center gap-2">
              <RotateCw size={13} /> Tap to see concept
            </span>
          </div>
        </motion.div>
      </div>

      {/* Controls & Progress */}
      <div className="flex items-center gap-4">
        <GlassButton
          variant="glass"
          onClick={prevCard}
          aria-label="Previous card"
          className="w-12 h-12 p-0 rounded-2xl shrink-0"
        >
          <ChevronLeft size={22} />
        </GlassButton>

        <div className="flex-1 h-2.5 rounded-full bg-black/5 dark:bg-white/10 overflow-hidden">
          <motion.div
            className="h-full bg-gradient-to-r from-primary to-amber-500 rounded-full"
            animate={{ width: `${progressPct}%` }}
            transition={{ duration: 0.3 }}
          />
        </div>

        <GlassButton
          variant="glass"
          onClick={nextCard}
          aria-label="Next card"
          className="w-12 h-12 p-0 rounded-2xl shrink-0"
        >
          <ChevronRight size={22} />
        </GlassButton>
      </div>
    </div>
  );
}
