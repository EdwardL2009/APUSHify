import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  RotateCw,
  Plus,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  AI_MODEL_OPTIONS,
  Flashcard,
  UserProfile,
  isUserAdmin,
} from '../types';
import { auth, recordStudyActivity } from '../lib/firebase';
import { loadStudyNotesForUnits } from '../lib/notes-service';
import { aiService } from '../lib/ai-services';
import { haptics } from '../lib/haptics';
import { useCalmMode } from '../lib/preferences';
import { DAILY_GOAL, awardReviewClear, useMarloWallet } from '../lib/tokens';
import { GlassButton } from './ui/glass';
import UnitPicker from './UnitPicker';
import Marlo, { MarloState } from './Marlo';

interface FlashcardsProps {
  userProfile: UserProfile | null;
}

type DeckCard = Omit<Flashcard, 'userId' | 'createdAt'>;

function deckKeyFor(cards: DeckCard[]): string {
  const raw = cards.map((card) => `${card.unit}::${card.front}`).join('|');
  let hash = 5381;
  for (let i = 0; i < raw.length; i += 1) {
    hash = ((hash << 5) + hash + raw.charCodeAt(i)) | 0;
  }
  return `deck${Math.abs(hash)}_${cards.length}`;
}

export default function Flashcards({ userProfile }: FlashcardsProps) {
  const isAdmin = isUserAdmin(
    userProfile?.email ?? auth.currentUser?.email,
    userProfile?.uid ?? auth.currentUser?.uid
  );
  const wallet = useMarloWallet(userProfile?.uid);

  const [modelSelection, setModelSelection] = useState<string>(() => {
    try {
      return localStorage.getItem('admin_model_selection') || 'standard';
    } catch {
      return 'standard';
    }
  });

  const [selectedPeriods, setSelectedPeriods] = useState<string[]>([]);
  const [cards, setCards] = useState<DeckCard[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const [marloState, setMarloState] = useState<MarloState>('idle');
  const [calm] = useCalmMode();
  const reduceMotion = useReducedMotion();
  const stillMotion = calm || !!reduceMotion;

  const [loading, setLoading] = useState(false);
  const prefetchRequestRef = useRef(0);
  const prefetchedForCountRef = useRef(0);
  const offlineDeckRef = useRef(false);
  const [cachedCards, setCachedCards] = useState<DeckCard[]>([]);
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
    async (existingCards: DeckCard[], periods: string[]) => {
      if (isPrefetching || !auth.currentUser) return;
      const requestId = ++prefetchRequestRef.current;
      setIsPrefetching(true);
      try {
        const bundle = await loadStudyNotesForUnits(periods);
        const excludeFronts = existingCards.map((c) => c.front);
        const { cards: nextFive, isOfflineFallback } = await aiService.generateFlashcards(
          bundle.content,
          periods,
          5,
          excludeFronts,
          isAdmin ? modelSelection : undefined
        );
        // Drop the result if the deck was closed while this one loaded.
        if (requestId === prefetchRequestRef.current && !isOfflineFallback && nextFive.length > 0) {
          setCachedCards(nextFive);
        }
      } catch {
        // Silent background prefetch
      } finally {
        if (requestId === prefetchRequestRef.current) {
          setIsPrefetching(false);
        }
      }
    },
    [isPrefetching, isAdmin, modelSelection]
  );

  const generateDeck = async () => {
    if (!auth.currentUser) return;
    haptics.medium();
    setLoading(true);
    prefetchRequestRef.current += 1;
    setIsPrefetching(false);
    prefetchedForCountRef.current = 0;
    offlineDeckRef.current = false;
    setCachedCards([]);
    setRevealed(new Set());
    setMarloState('idle');

    try {
      const bundle = await loadStudyNotesForUnits(selectedPeriods);
      const {
        cards: generated,
        isOfflineFallback,
        fallbackReason,
      } = await aiService.generateFlashcards(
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
      offlineDeckRef.current = isOfflineFallback;

      if (isOfflineFallback) {
        toast.info('Using offline cards.', {
          description: isAdmin ? fallbackReason?.slice(0, 160) : undefined,
        });
      } else {
        toast.success(`Made ${generated.length} cards.`);
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Could not generate flashcards.');
    } finally {
      setLoading(false);
    }
  };

  const handleLoadMore = async () => {
    if (appending || isPrefetching || !auth.currentUser) return;
    setAppending(true);
    haptics.tap();

    if (cachedCards.length > 0) {
      const combined = [...cards, ...cachedCards];
      setCards(combined);
      setCachedCards([]);
      setAppending(false);
      toast.success(`Added ${cachedCards.length} more cards.`);
      return;
    }

    try {
      const bundle = await loadStudyNotesForUnits(selectedPeriods);
      const excludeFronts = cards.map((c) => c.front);
      const {
        cards: generated,
        isOfflineFallback,
        fallbackReason,
      } = await aiService.generateFlashcards(
        bundle.content,
        selectedPeriods,
        5,
        excludeFronts,
        isAdmin ? modelSelection : undefined
      );
      const combined = [...cards, ...generated];
      setCards(combined);
      offlineDeckRef.current = isOfflineFallback;
      if (isOfflineFallback) {
        toast.info('Using offline cards.', {
          description: isAdmin ? fallbackReason?.slice(0, 160) : undefined,
        });
      } else {
        toast.success(`Added ${generated.length} more cards.`);
      }
    } catch {
      toast.error('Could not add more cards.');
    } finally {
      setAppending(false);
    }
  };

  // Prefetch the next 5 cards when 3 remain in the deck (card 3 of 5),
  // so short reviews do not fetch an extra batch.
  useEffect(() => {
    if (loading || isPrefetching || offlineDeckRef.current) return;
    if (cards.length === 0 || cachedCards.length > 0) return;
    if (cards.length - currentIndex > 3) return;
    if (prefetchedForCountRef.current === cards.length) return;
    prefetchedForCountRef.current = cards.length;
    prefetchNextBatch(cards, selectedPeriods);
  }, [
    loading,
    isPrefetching,
    cards,
    currentIndex,
    cachedCards.length,
    selectedPeriods,
    prefetchNextBatch,
  ]);

  const nextCard = useCallback(() => {
    if (cards.length === 0) return;
    haptics.tap();
    setMarloState('idle');
    setIsFlipped(false);
    setTimeout(() => {
      setCurrentIndex((i) => (i + 1) % cards.length);
    }, 120);
  }, [cards.length]);

  const prevCard = useCallback(() => {
    if (cards.length === 0) return;
    haptics.tap();
    setMarloState('idle');
    setIsFlipped(false);
    setTimeout(() => {
      setCurrentIndex((i) => (i - 1 + cards.length) % cards.length);
    }, 120);
  }, [cards.length]);

  const toggleFlip = useCallback(() => {
    haptics.tap();

    if (!isFlipped) {
      const currentCard = cards[currentIndex];
      if (currentCard) {
        const nextRevealed = new Set(revealed);
        nextRevealed.add(currentIndex);
        setRevealed(nextRevealed);

        // A review clear means the learner saw the back of every card in a 5+ deck.
        if (nextRevealed.size >= cards.length && cards.length >= DAILY_GOAL) {
          const earned = awardReviewClear(
            userProfile?.uid,
            deckKeyFor(cards),
            cards.length
          );
          if (earned > 0) {
            setMarloState('happy');
            toast.success(`Deck reviewed. +${earned} tokens`, {
              description: 'You saw every card in this deck.',
            });
          } else {
            setMarloState('thinking');
          }
        } else {
          setMarloState('thinking');
        }
      }
    } else {
      setMarloState('idle');
    }

    setIsFlipped((f) => !f);
  }, [isFlipped, cards, currentIndex, revealed, userProfile?.uid]);

  // Keyboard support for desktop (Space to flip, Left/Right arrows to step)
  useEffect(() => {
    if (cards.length === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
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
      <div className="min-h-[60dvh] flex items-center justify-center px-4">
        <div className="w-full max-w-sm bg-card border border-border rounded-2xl p-6 sm:p-8 text-center">
          <div className="flex justify-center mb-4">
            <Marlo state="thinking" look={wallet.equipped} size={88} hideInCalm />
          </div>
          <h2 className="font-heading text-2xl text-foreground">Making your cards</h2>
          <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
            Pulling the key terms and ideas from your notes.
          </p>
        </div>
      </div>
    );
  }

  // Unit picker screen
  if (cards.length === 0) {
    return (
      <UnitPicker
        title="Cards"
        subtitle="Pick units for a 5-card deck."
        selectedUnits={selectedPeriods}
        onToggleUnit={togglePeriod}
        onSelectAll={() => setSelectedPeriods([])}
        startLabel="Make 5 cards"
        onStart={generateDeck}
        model={
          isAdmin
            ? { value: modelSelection, onChange: handleModelChange }
            : undefined
        }
      />
    );
  }

  const currentCard = cards[currentIndex];
  const progressPct = ((currentIndex + 1) / cards.length) * 100;
  const loadingNextBatch = isPrefetching && cachedCards.length === 0;
  const batchBusy = appending || loadingNextBatch;

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-2xl sm:text-3xl text-foreground tabular-nums">
            Card {currentIndex + 1}{' '}
            <span className="text-muted-foreground">of {cards.length}</span>
          </h2>
          {cachedCards.length > 0 && (
            <p className="text-xs text-muted-foreground mt-1">5 more ready</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <GlassButton
            variant="glass"
            size="sm"
            onClick={handleLoadMore}
            disabled={batchBusy}
            className="whitespace-nowrap"
          >
            {batchBusy ? (
              <RotateCw size={14} className="animate-spin" aria-hidden="true" />
            ) : (
              <Plus size={14} aria-hidden="true" />
            )}
            <span>
              {cachedCards.length > 0
                ? 'Add 5'
                : loadingNextBatch
                  ? 'Loading 5…'
                  : 'Load 5 more'}
            </span>
          </GlassButton>
          <GlassButton
            variant="ghost"
            size="sm"
            onClick={() => {
              haptics.tap();
              prefetchRequestRef.current += 1;
              prefetchedForCountRef.current = 0;
              offlineDeckRef.current = false;
              setIsPrefetching(false);
              setCachedCards([]);
              setCards([]);
              setRevealed(new Set());
              setMarloState('idle');
            }}
            className="whitespace-nowrap"
          >
            <X size={15} aria-hidden="true" /> Exit
          </GlassButton>
        </div>
      </div>

      {/* Flip card */}
      <div className="perspective-1200 h-[360px] sm:h-[400px] w-full">
        <motion.div
          onClick={toggleFlip}
          animate={{ rotateY: isFlipped ? 180 : 0 }}
          transition={stillMotion ? { duration: 0 } : { duration: 0.25, ease: 'easeInOut' }}
          className="relative w-full h-full preserve-3d cursor-pointer select-none"
        >
          <div className="absolute inset-0 backface-hidden bg-card border border-border rounded-2xl p-6 sm:p-9 flex flex-col items-center justify-between text-center">
            <p className="text-xs font-medium text-muted-foreground tabular-nums">
              Unit {currentCard.unit} · {currentCard.category}
            </p>

            <h3 className="font-serif text-2xl sm:text-3xl leading-snug text-foreground max-w-lg">
              {currentCard.front}
            </h3>

            <span className="text-xs font-medium text-muted-foreground inline-flex items-center gap-1.5">
              <RotateCw size={13} /> Tap or press Space to flip
            </span>
          </div>

          <div
            style={{ transform: 'rotateY(180deg)' }}
            className="absolute inset-0 backface-hidden rounded-2xl p-6 sm:p-9 flex flex-col items-center justify-between text-center bg-accent-fill text-white"
          >
            <p className="text-xs font-medium text-white/90 tabular-nums">Unit {currentCard.unit}</p>

            <p className="text-base sm:text-xl font-medium text-white leading-relaxed max-w-lg">
              {currentCard.back}
            </p>

            <span className="text-xs font-medium text-white/90 inline-flex items-center gap-1.5">
              <RotateCw size={13} /> Tap to go back
            </span>
          </div>
        </motion.div>
      </div>

      {/* Phone: Marlo sits in the page flow so he never covers the card */}
      <div className="lg:hidden flex justify-end">
        <Marlo look={wallet.equipped} state={marloState} size={76} hideInCalm />
      </div>

      {/* Controls & progress */}
      <div className="flex items-center gap-3">
        <GlassButton
          variant="glass"
          onClick={prevCard}
          aria-label="Previous card"
          className="w-11 h-11 p-0 rounded-full shrink-0"
        >
          <ChevronLeft size={20} />
        </GlassButton>

        <div className="flex-1 h-1.5 rounded-full bg-accent-track overflow-hidden">
          <motion.div
            className="h-full bg-accent-fill rounded-full"
            animate={{ width: `${progressPct}%` }}
            transition={stillMotion ? { duration: 0 } : { duration: 0.25 }}
          />
        </div>

        <GlassButton
          variant="glass"
          onClick={nextCard}
          aria-label="Next card"
          className="w-11 h-11 p-0 rounded-full shrink-0"
        >
          <ChevronRight size={20} />
        </GlassButton>
      </div>
    </div>
  );
}
