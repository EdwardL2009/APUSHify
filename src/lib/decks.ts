import { useEffect, useSyncExternalStore } from 'react';
import { CATEGORIES, type Category, type Flashcard } from '../types';
import { registerCloudStore, scheduleCloudSave } from './cloud-sync';

/**
 * Saved flashcard decks and the "Again" card review queue.
 * Stored per user on this device and synced to the cloud.
 */

export type DeckCard = Omit<Flashcard, 'userId' | 'createdAt'>;

export interface SavedDeck {
  id: string;
  title: string;
  units: string[];
  cards: DeckCard[];
  createdAt: number;
  updatedAt: number;
}

export interface StudyDecksState {
  saved: SavedDeck[];
  reviewCards: DeckCard[];
  updatedAt: number;
}

export const MAX_SAVED_DECKS = 12;
export const MAX_REVIEW_CARDS = 60;

const STORAGE_PREFIX = 'study_decks_v1_';

const listeners = new Map<string, Set<() => void>>();
const states = new Map<string, StudyDecksState>();

function userKey(uid?: string | null): string {
  return uid || 'local';
}

function storageKey(key: string): string {
  return `${STORAGE_PREFIX}${key}`;
}

export function deckCardKey(card: Pick<DeckCard, 'unit' | 'front'>): string {
  return `${card.unit}::${card.front.trim().toLowerCase()}`;
}

function defaultState(): StudyDecksState {
  return { saved: [], reviewCards: [], updatedAt: 0 };
}

function normalizeCard(raw: unknown): DeckCard | null {
  if (!raw || typeof raw !== 'object') return null;
  const card = raw as Partial<DeckCard>;
  if (typeof card.front !== 'string' || !card.front.trim()) return null;
  if (typeof card.back !== 'string' || !card.back.trim()) return null;
  const unit = typeof card.unit === 'string' && /^[1-9]$/.test(card.unit) ? card.unit : '1';
  const category = CATEGORIES.includes(card.category as Category)
    ? (card.category as Category)
    : 'Other';
  return {
    id:
      typeof card.id === 'string' && card.id
        ? card.id
        : `fc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    front: card.front.trim(),
    back: card.back.trim(),
    unit,
    category,
  };
}

function normalizeCards(raw: unknown): DeckCard[] {
  if (!Array.isArray(raw)) return [];
  return raw.map(normalizeCard).filter((card): card is DeckCard => card !== null);
}

function normalizeState(raw: unknown): StudyDecksState {
  const base = defaultState();
  if (!raw || typeof raw !== 'object') return base;
  const data = raw as Partial<StudyDecksState>;

  const saved: SavedDeck[] = [];
  if (Array.isArray(data.saved)) {
    for (const rawDeck of data.saved) {
      if (!rawDeck || typeof rawDeck !== 'object') continue;
      const deck = rawDeck as Partial<SavedDeck>;
      const cards = normalizeCards(deck.cards);
      if (cards.length === 0) continue;
      saved.push({
        id:
          typeof deck.id === 'string' && deck.id
            ? deck.id
            : `deck-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: typeof deck.title === 'string' && deck.title.trim() ? deck.title.trim() : 'Saved deck',
        units: Array.isArray(deck.units)
          ? deck.units.filter((unit): unit is string => typeof unit === 'string')
          : [],
        cards,
        createdAt:
          typeof deck.createdAt === 'number' && Number.isFinite(deck.createdAt)
            ? deck.createdAt
            : Date.now(),
        updatedAt:
          typeof deck.updatedAt === 'number' && Number.isFinite(deck.updatedAt)
            ? deck.updatedAt
            : 0,
      });
      if (saved.length >= MAX_SAVED_DECKS) break;
    }
  }

  const reviewCards: DeckCard[] = [];
  const seen = new Set<string>();
  for (const card of normalizeCards(data.reviewCards)) {
    const key = deckCardKey(card);
    if (seen.has(key)) continue;
    seen.add(key);
    reviewCards.push(card);
    if (reviewCards.length >= MAX_REVIEW_CARDS) break;
  }

  return {
    saved,
    reviewCards,
    updatedAt:
      typeof data.updatedAt === 'number' && Number.isFinite(data.updatedAt) ? data.updatedAt : 0,
  };
}

function loadState(key: string): StudyDecksState {
  try {
    const raw = localStorage.getItem(storageKey(key));
    if (!raw) return defaultState();
    return normalizeState(JSON.parse(raw));
  } catch {
    return defaultState();
  }
}

function getSnapshot(key: string): StudyDecksState {
  let state = states.get(key);
  if (!state) {
    state = loadState(key);
    states.set(key, state);
  }
  return state;
}

function emit(key: string) {
  listeners.get(key)?.forEach((listener) => listener());
}

interface SaveOptions {
  sync?: boolean;
  touch?: boolean;
}

function saveState(key: string, next: StudyDecksState, options: SaveOptions = {}) {
  const trimmed: StudyDecksState = {
    saved: next.saved.slice(0, MAX_SAVED_DECKS),
    reviewCards: next.reviewCards.slice(0, MAX_REVIEW_CARDS),
    updatedAt: options.touch === false ? next.updatedAt : Date.now(),
  };
  states.set(key, trimmed);
  try {
    localStorage.setItem(storageKey(key), JSON.stringify(trimmed));
  } catch {
    // Storage can be blocked; keep the in-memory copy.
  }
  emit(key);
  if (options.sync !== false) scheduleCloudSave('decks', key);
}

function subscribe(key: string, listener: () => void): () => void {
  let set = listeners.get(key);
  if (!set) {
    set = new Set();
    listeners.set(key, set);
  }
  set.add(listener);
  return () => {
    set?.delete(listener);
  };
}

/** Reactive saved decks and card review queue for the signed-in user. */
export function useStudyDecks(uid?: string | null): StudyDecksState {
  const key = userKey(uid);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === storageKey(key)) {
        states.delete(key);
        emit(key);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [key]);

  return useSyncExternalStore(
    (listener) => subscribe(key, listener),
    () => getSnapshot(key),
    () => getSnapshot(key)
  );
}

export interface SaveDeckInput {
  id?: string | null;
  title: string;
  units: string[];
  cards: DeckCard[];
}

/** Add a deck, or update the cards of a deck that is already saved. */
export function saveDeck(uid: string | null | undefined, input: SaveDeckInput): SavedDeck {
  const key = userKey(uid);
  const state = getSnapshot(key);
  const now = Date.now();
  const existing = input.id ? state.saved.find((deck) => deck.id === input.id) : undefined;
  const deck: SavedDeck = {
    id: existing?.id ?? input.id ?? `deck-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    title: input.title,
    units: [...input.units],
    cards: input.cards.map((card) => ({ ...card })),
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  const saved = [deck, ...state.saved.filter((item) => item.id !== deck.id)].slice(
    0,
    MAX_SAVED_DECKS
  );
  saveState(key, { ...state, saved });
  return deck;
}

export function deleteSavedDeck(uid: string | null | undefined, deckId: string): void {
  const key = userKey(uid);
  const state = getSnapshot(key);
  if (!state.saved.some((deck) => deck.id === deckId)) return;
  saveState(key, { ...state, saved: state.saved.filter((deck) => deck.id !== deckId) });
}

/** Send an "Again" card to the card review queue. */
export function markCardAgain(uid: string | null | undefined, card: DeckCard): void {
  const key = userKey(uid);
  const state = getSnapshot(key);
  const cardKey = deckCardKey(card);
  if (state.reviewCards.some((item) => deckCardKey(item) === cardKey)) return;
  saveState(key, { ...state, reviewCards: [{ ...card }, ...state.reviewCards] });
}

/** Clear one card from the review queue when the student marks it "Got it". */
export function markCardKnown(uid: string | null | undefined, card: DeckCard): void {
  const key = userKey(uid);
  const state = getSnapshot(key);
  const cardKey = deckCardKey(card);
  if (!state.reviewCards.some((item) => deckCardKey(item) === cardKey)) return;
  saveState(key, {
    ...state,
    reviewCards: state.reviewCards.filter((item) => deckCardKey(item) !== cardKey),
  });
}

function mergeStates(local: StudyDecksState, cloudRaw: unknown): StudyDecksState | null {
  if (!cloudRaw || typeof cloudRaw !== 'object') return null;
  const candidate = cloudRaw as Partial<StudyDecksState>;
  if (!Array.isArray(candidate.saved) && !Array.isArray(candidate.reviewCards)) return null;
  const cloud = normalizeState(cloudRaw);
  // Last edit wins, so a cleared review card stays cleared on other devices.
  return cloud.updatedAt > local.updatedAt ? cloud : local;
}

registerCloudStore<StudyDecksState>({
  kind: 'decks',
  readLocal: (uid) => getSnapshot(userKey(uid)),
  hydrate: (uid, merged) => saveState(userKey(uid), merged, { sync: false, touch: false }),
  merge: mergeStates,
  isEmpty: (state) => state.saved.length === 0 && state.reviewCards.length === 0,
});
