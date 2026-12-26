import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Check,
  RotateCw,
  Plus,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  AI_MODEL_OPTIONS,
  UserProfile,
  isUserAdmin,
} from '../types';
import { auth, recordStudyActivity } from '../lib/firebase';
import { loadStudyNotesForUnits } from '../lib/notes-service';
import { aiService } from '../lib/ai-services';
import { haptics } from '../lib/haptics';
import { useCalmMode } from '../lib/preferences';
import { awardReviewClear, useMarloWallet } from '../lib/tokens';
import {
  deckCardKey,
  deleteSavedDeck,
  markCardAgain,
  markCardKnown,
  saveDeck,
  useStudyDecks,
  type DeckCard,
  type SavedDeck,
} from '../lib/decks';
import { GlassButton } from './ui/glass';
import UnitPicker from './UnitPicker';
import Marlo, { MarloState } from './Marlo';

interface FlashcardsProps {
  userProfile: UserProfile | null;
  guest?: boolean;
}

type CardResult = 'known' | 'again';

function deckKeyFor(cards: DeckCard[]): string {
  const raw = cards.map((card) => `${card.unit}::${card.front}`).join('|');
  let hash = 5381;
  for (let i = 0; i < raw.length; i += 1) {
    hash = ((hash << 5) + hash + raw.charCodeAt(i)) | 0;
  }
  return `deck${Math.abs(hash)}_${cards.length}`;
}

function deckTitle(units: string[], count: number): string {
  const unitPart =
    units.length === 0
      ? 'All units'
      : units.length === 1
        ? `Unit ${units[0]}`
        : `Units ${[...units].sort((a, b) => Number(a) - Number(b)).join(', ')}`;
  return `${unitPart} · ${count} ${count === 1 ? 'card' : 'cards'}`;
}

export default function Flashcards({ userProfile, guest = false }: FlashcardsProps) {
  const profileUid = userProfile?.uid;
  const isAdmin = isUserAdmin(
    userProfile?.email ?? auth.currentUser?.email,
    userProfile?.uid ?? auth.currentUser?.uid
  );
  const wallet = useMarloWallet(profileUid);
  const decksState = useStudyDecks(profileUid);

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
  const [cardResults, setCardResults] = useState<Record<string, CardResult>>({});
  const [activeDeckId, setActiveDeckId] = useState<string | null>(null);
  const [summaryEarned, setSummaryEarned] = useState<number | null>(null);
  const [isReviewQueue, setIsReviewQueue] = useState(false);
  const [marloState, setMarloState] = useState<MarloState>('idle');
  const [calm] = useCalmMode();
  const reduceMotion = useReducedMotion();
  const stillMotion = calm || !!reduceMotion;

  const [loading, setLoading] = useState(false);
  const prefetchRequestRef = useRef(0);
  const prefetchedForCountRef = useRef(0);
  const offlineDeckRef = useRef(false);
  const judgeLockRef = useRef(false);
  const summaryAwardedRef = useRef<string | null>(null);
  const [cachedCards, setCachedCards] = useState<DeckCard[]>([]);
  const [isPrefetching, setIsPrefetching] = useState(false);
  const [appending, setAppending] = useState(false);

  const allJudged =
    cards.length > 0 && cards.every((card) => Boolean(cardResults[deckCardKey(card)]));
  const againCards = cards.filter((card) => cardResults[deckCardKey(card)] === 'again');
  const knownCount = cards.filter((card) => cardResults[deckCardKey(card)] === 'known').length;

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
    haptics.medium();
    setLoading(true);
    prefetchRequestRef.current += 1;
    setIsPrefetching(false);
    prefetchedForCountRef.current = 0;
    offlineDeckRef.current = false;
    setIsReviewQueue(false);
    setCachedCards([]);
    setCardResults({});
    setSummaryEarned(null);
    summaryAwardedRef.current = null;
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
        isAdmin && !guest ? modelSelection : undefined
      );

      if (generated.length === 0) {
        toast.error('No cards could be made. Try again.');
        return;
      }

      setCards(generated);
      setCurrentIndex(0);
      setIsFlipped(false);
      offlineDeckRef.current = isOfflineFallback;

      const saved = saveDeck(profileUid, {
        title: deckTitle(selectedPeriods, generated.length),
        units: selectedPeriods,
        cards: generated,
      });
      setActiveDeckId(saved.id);

      if (auth.currentUser) {
        recordStudyActivity(auth.currentUser.uid, userProfile)
          .then((result) => {
            if (result.usedFreeze) {
              toast.info('Streak freeze used.', {
                description: `Your ${result.streak}-day streak is safe.`,
              });
            }
          })
          .catch(() => {});
      }

      if (isOfflineFallback) {
        toast.info(
          guest ? 'Using offline sample cards. Sign in for AI cards.' : 'Using offline cards.',
          {
            description: isAdmin ? fallbackReason?.slice(0, 160) : undefined,
          }
        );
      } else {
        toast.success(`Made ${generated.length} cards. Saved to your decks.`);
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Could not generate flashcards.');
    } finally {
      setLoading(false);
    }
  };

  const handleLoadMore = async () => {
    if (appending || isPrefetching || isReviewQueue) return;
    setAppending(true);
    haptics.tap();

    const appendCards = (extra: DeckCard[], offline: boolean, fallbackReason?: string) => {
      // Two cards with the same front share one result, so skip repeats.
      const have = new Set(cards.map((c) => c.front.trim().toLowerCase()));
      const fresh = extra.filter((c) => {
        const key = c.front.trim().toLowerCase();
        if (!key || have.has(key)) return false;
        have.add(key);
        return true;
      });
      if (fresh.length === 0) {
        toast.info('No new cards this time.');
        return;
      }
      const combined = [...cards, ...fresh];
      setCards(combined);
      if (activeDeckId) {
        saveDeck(profileUid, {
          id: activeDeckId,
          title: deckTitle(selectedPeriods, combined.length),
          units: selectedPeriods,
          cards: combined,
        });
      }
      if (offline) {
        toast.info(
          guest ? 'Using offline sample cards. Sign in for AI cards.' : 'Using offline cards.',
          {
            description: isAdmin ? fallbackReason?.slice(0, 160) : undefined,
          }
        );
      } else {
        toast.success(`Added ${fresh.length} more cards.`);
      }
    };

    if (cachedCards.length > 0) {
      const extra = cachedCards;
      appendCards(extra, false);
      setCachedCards([]);
      setAppending(false);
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
        isAdmin && !guest ? modelSelection : undefined
      );
      if (generated.length === 0) {
        toast.info('No more cards right now.');
        return;
      }
      appendCards(generated, isOfflineFallback, fallbackReason);
      if (isOfflineFallback) offlineDeckRef.current = true;
    } catch {
      toast.error('Could not add more cards.');
    } finally {
      setAppending(false);
    }
  };

  // Prefetch the next 5 cards when 3 remain in the deck (card 3 of 5),
  // so short reviews do not fetch an extra batch. Saved review cards never prefetch.
  useEffect(() => {
    if (loading || isPrefetching || offlineDeckRef.current || isReviewQueue) return;
    if (cards.length === 0 || cachedCards.length > 0) return;
    if (cards.length - currentIndex > 3) return;
    if (prefetchedForCountRef.current === cards.length) return;
    prefetchedForCountRef.current = cards.length;
    prefetchNextBatch(cards, selectedPeriods);
  }, [
    loading,
    isPrefetching,
    isReviewQueue,
    cards,
    currentIndex,
    cachedCards.length,
    selectedPeriods,
    prefetchNextBatch,
  ]);

  // Award tokens once when every card in the deck has been marked.
  useEffect(() => {
    if (!allJudged || cards.length === 0) return;
    const key = `${activeDeckId ?? 'session'}:${deckKeyFor(cards)}`;
    if (summaryAwardedRef.current === key) return;
    summaryAwardedRef.current = key;

    const earned = awardReviewClear(profileUid, deckKeyFor(cards), cards.length);
    setSummaryEarned(earned);
    if (earned > 0) {
      setMarloState('happy');
      toast.success(`Deck reviewed. +${earned} tokens`, {
        description: 'You saw every card in this deck.',
      });
    }
  }, [allJudged, cards, activeDeckId, profileUid]);

  const chooseResult = useCallback(
    (result: CardResult) => {
      if (!isFlipped || judgeLockRef.current) return;
      const card = cards[currentIndex];
      if (!card) return;
      const key = deckCardKey(card);
      if (cardResults[key]) return;

      judgeLockRef.current = true;
      window.setTimeout(() => {
        judgeLockRef.current = false;
      }, 240);

      const nextResults = { ...cardResults, [key]: result };
      setCardResults(nextResults);

      if (result === 'again') {
        markCardAgain(profileUid, card);
        setMarloState('thinking');
        haptics.tap();
      } else {
        markCardKnown(profileUid, card);
        setMarloState('happy');
        haptics.success();
      }
      setIsFlipped(false);

      const allDone = cards.every((item) => Boolean(nextResults[deckCardKey(item)]));
      if (allDone) return;

      let nextIndex = currentIndex;
      for (let step = 1; step <= cards.length; step += 1) {
        const idx = (currentIndex + step) % cards.length;
        if (!nextResults[deckCardKey(cards[idx])]) {
          nextIndex = idx;
          break;
        }
      }
      window.setTimeout(() => {
        setCurrentIndex(nextIndex);
      }, 140);
    },
    [isFlipped, cards, currentIndex, cardResults, profileUid]
  );

  const nextCard = useCallback(() => {
    if (cards.length === 0) return;
    haptics.tap();
    setMarloState('idle');
    setIsFlipped(false);
    window.setTimeout(() => {
      setCurrentIndex((i) => (i + 1) % cards.length);
    }, 120);
  }, [cards.length]);

  const prevCard = useCallback(() => {
    if (cards.length === 0) return;
    haptics.tap();
    setMarloState('idle');
    setIsFlipped(false);
    window.setTimeout(() => {
      setCurrentIndex((i) => (i - 1 + cards.length) % cards.length);
    }, 120);
  }, [cards.length]);

  const toggleFlip = useCallback(() => {
    if (cards.length === 0) return;
    if (cards.every((card) => Boolean(cardResults[deckCardKey(card)]))) return;
    haptics.tap();
    setMarloState(isFlipped ? 'idle' : 'thinking');
    setIsFlipped((f) => !f);
  }, [cards, cardResults, isFlipped]);

  // Keyboard support for desktop (Space to flip, Left/Right to step, 1/2 to mark)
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
      if (cards.every((card) => Boolean(cardResults[deckCardKey(card)]))) return;
      if (e.key === ' ') {
        e.preventDefault();
        toggleFlip();
      } else if (e.key === 'ArrowRight') {
        nextCard();
      } else if (e.key === 'ArrowLeft') {
        prevCard();
      } else if (e.key === '1') {
        chooseResult('again');
      } else if (e.key === '2') {
        chooseResult('known');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cards, cardResults, toggleFlip, nextCard, prevCard, chooseResult]);

  const resetSessionRefs = () => {
    prefetchRequestRef.current += 1;
    setIsPrefetching(false);
    prefetchedForCountRef.current = 0;
    setCachedCards([]);
    setCardResults({});
    setSummaryEarned(null);
    summaryAwardedRef.current = null;
    setMarloState('idle');
    setCurrentIndex(0);
    setIsFlipped(false);
  };

  const openSavedDeck = (deck: SavedDeck) => {
    if (deck.cards.length === 0) return;
    haptics.medium();
    resetSessionRefs();
    offlineDeckRef.current = false;
    setIsReviewQueue(false);
    setCards(deck.cards);
    setSelectedPeriods(deck.units);
    setActiveDeckId(deck.id);
  };

  const openReviewCards = () => {
    const review = decksState.reviewCards;
    if (review.length === 0) return;
    haptics.medium();
    resetSessionRefs();
    // Review cards come from saved data, so no AI prefetch runs.
    offlineDeckRef.current = true;
    setIsReviewQueue(true);
    setCards(review);
    setSelectedPeriods(Array.from(new Set(review.map((card) => card.unit))));
    setActiveDeckId(null);
  };

  const reviewAgainCards = () => {
    if (againCards.length === 0) return;
    haptics.medium();
    resetSessionRefs();
    offlineDeckRef.current = true;
    setIsReviewQueue(true);
    setCards(againCards);
    setActiveDeckId(null);
  };

  const exitDeck = () => {
    haptics.tap();
    resetSessionRefs();
    offlineDeckRef.current = false;
    setIsReviewQueue(false);
    setCards([]);
    setActiveDeckId(null);
  };

  const handleDeleteDeck = (deckId: string) => {
    haptics.tap();
    deleteSavedDeck(profileUid, deckId);
    if (activeDeckId === deckId) setActiveDeckId(null);
  };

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

  // Unit picker screen, with saved decks and the card review queue below it.
  if (cards.length === 0) {
    return (
      <div className="space-y-4 sm:space-y-6">
        <UnitPicker
          title="Cards"
          subtitle="Pick units for a 5-card deck."
          selectedUnits={selectedPeriods}
          onToggleUnit={togglePeriod}
          onSelectAll={() => setSelectedPeriods([])}
          startLabel="Make 5 cards"
          onStart={generateDeck}
          model={
            isAdmin && !guest
              ? { value: modelSelection, onChange: handleModelChange }
              : undefined
          }
        />

        {(decksState.reviewCards.length > 0 || decksState.saved.length > 0) && (
          <section
            aria-label="Your decks"
            className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-6"
          >
            <div>
              <h2 className="font-serif text-2xl text-foreground">Your decks</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Reopen a saved deck, or review cards you marked Again.
              </p>
            </div>

            {decksState.reviewCards.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent/25 bg-accent-tint px-4 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">Review cards</p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {decksState.reviewCards.length}{' '}
                    {decksState.reviewCards.length === 1 ? 'card' : 'cards'} marked Again
                  </p>
                </div>
                <GlassButton size="sm" onClick={openReviewCards}>
                  Review cards
                </GlassButton>
              </div>
            )}

            {decksState.saved.length > 0 && (
              <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border">
                {decksState.saved.map((deck) => (
                  <li
                    key={deck.id}
                    className="flex items-center justify-between gap-3 bg-card px-3.5 py-3"
                  >
                    <button
                      type="button"
                      onClick={() => openSavedDeck(deck)}
                      className="min-w-0 flex-1 cursor-pointer text-left"
                    >
                      <span className="block truncate text-sm font-semibold text-foreground">
                        {deck.title}
                      </span>
                      <span className="block text-xs text-muted-foreground tabular-nums">
                        {deck.cards.length} {deck.cards.length === 1 ? 'card' : 'cards'}
                      </span>
                    </button>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <GlassButton size="sm" variant="glass" onClick={() => openSavedDeck(deck)}>
                        Open
                      </GlassButton>
                      <button
                        type="button"
                        onClick={() => handleDeleteDeck(deck.id)}
                        aria-label={`Remove ${deck.title}`}
                        className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-[var(--flat-fill)] hover:text-foreground"
                      >
                        <X size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    );
  }

  const currentCard = cards[currentIndex] ?? cards[0];
  const progressPct = allJudged ? 100 : ((currentIndex + 1) / cards.length) * 100;
  const loadingNextBatch = isPrefetching && cachedCards.length === 0;
  const batchBusy = appending || loadingNextBatch;
  const currentJudged = Boolean(cardResults[deckCardKey(currentCard)]);

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-2xl sm:text-3xl text-foreground tabular-nums">
            Card {currentIndex + 1}{' '}
            <span className="text-muted-foreground">of {cards.length}</span>
          </h2>
          {cachedCards.length > 0 && !allJudged && !guest && (
            <p className="text-xs text-muted-foreground mt-1">5 more ready</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Guests use the small offline pool, so loading more would repeat cards. */}
          {!isReviewQueue && !allJudged && !guest && (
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
          )}
          <GlassButton
            variant="ghost"
            size="sm"
            onClick={exitDeck}
            className="whitespace-nowrap"
          >
            <X size={15} aria-hidden="true" /> Exit
          </GlassButton>
        </div>
      </div>

      {allJudged ? (
        <section
          aria-label="Deck summary"
          className="bg-card border border-border rounded-2xl p-6 sm:p-8 space-y-4"
        >
          <p className="text-xs font-medium text-muted-foreground">Deck done</p>
          <h3 className="font-serif text-3xl leading-tight text-foreground tabular-nums">
            {knownCount} of {cards.length} {cards.length === 1 ? 'card' : 'cards'} known
          </h3>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {againCards.length > 0
              ? `${againCards.length} ${againCards.length === 1 ? 'card is' : 'cards are'} saved in Review cards. Mark ${againCards.length === 1 ? 'it' : 'them'} Got it there to clear ${againCards.length === 1 ? 'it' : 'them'}.`
              : 'Nice work. Every card in this deck is marked Got it.'}
          </p>
          {summaryEarned !== null && summaryEarned > 0 && (
            <p className="text-sm font-semibold text-accent tabular-nums">
              +{summaryEarned} tokens earned
            </p>
          )}
          <div className="flex flex-col gap-3 pt-2 sm:flex-row">
            {againCards.length > 0 && (
              <GlassButton size="lg" onClick={reviewAgainCards} className="w-full sm:w-auto">
                <RotateCw size={16} aria-hidden="true" />
                Review {againCards.length} again
              </GlassButton>
            )}
            <GlassButton
              size="lg"
              variant={againCards.length > 0 ? 'glass' : 'primary'}
              onClick={exitDeck}
              className="w-full sm:w-auto"
            >
              Done
            </GlassButton>
          </div>
        </section>
      ) : (
        <>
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
                <p className="text-xs font-medium text-white/90 tabular-nums">
                  Unit {currentCard.unit}
                </p>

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

          {/* Mark the card after flipping it */}
          <div className="grid grid-cols-2 gap-3" role="group" aria-label="Mark this card">
            <GlassButton
              variant="glass"
              size="lg"
              onClick={() => chooseResult('again')}
              disabled={!isFlipped || currentJudged}
              title="Shortcut: 1"
            >
              <RotateCw size={16} aria-hidden="true" /> Again
            </GlassButton>
            <GlassButton
              size="lg"
              onClick={() => chooseResult('known')}
              disabled={!isFlipped || currentJudged}
              title="Shortcut: 2"
            >
              <Check size={16} aria-hidden="true" /> Got it
            </GlassButton>
          </div>
          <p className="text-center text-xs text-muted-foreground">
            {isFlipped
              ? 'Mark Got it or Again to continue.'
              : 'Flip the card, then mark it Got it or Again.'}
          </p>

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
        </>
      )}
    </div>
  );
}
