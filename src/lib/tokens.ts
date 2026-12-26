import { useEffect, useSyncExternalStore } from 'react';
import { getLocalDateKey } from './utils';
import { registerCloudStore, scheduleCloudSave } from './cloud-sync';
import {
  DEFAULT_LOOK,
  FREE_ITEM_IDS,
  LEGACY_OUTFIT_ITEMS,
  MARLO_SLOTS,
  getMarloItem,
  isItemOwned,
  type MarloItem,
  type MarloLook,
  type MarloSlot,
} from './wardrobe';

/**
 * Marlo tokens — earned by studying, never bought with money.
 * Stored on this device per user, next to the local mastery store.
 */

export const DAILY_GOAL = 5;

export const TOKEN_REWARDS = {
  practiceSession: 20,
  dailyGoal: 20,
  reviewClear: 20,
  masteryMilestone: 10,
} as const;

export type TokenRewardReason = keyof typeof TOKEN_REWARDS;
export type TokenReason = TokenRewardReason | 'item_purchase';

export interface TokenEvent {
  id: string;
  reason: TokenReason;
  label: string;
  amount: number;
  at: number;
}

export interface DailyGoalState {
  date: string;
  answered: number;
  goalAwarded: boolean;
}

export interface MarloWallet {
  balance: number;
  lifetime: number;
  ownedItems: string[];
  equipped: MarloLook;
  daily: DailyGoalState;
  milestones: string[];
  clearedDecks: string[];
  completedSessions: number;
  clearedReviews: number;
  events: TokenEvent[];
  updatedAt: number;
}

const listeners = new Map<string, Set<() => void>>();
const wallets = new Map<string, MarloWallet>();

function userKey(uid?: string | null): string {
  return uid || 'local';
}

function storageKey(key: string): string {
  return `marlo_wallet_v1_${key}`;
}

function makeEvent(reason: TokenReason, label: string, amount: number): TokenEvent {
  return {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    reason,
    label,
    amount,
    at: Date.now(),
  };
}

function defaultWallet(): MarloWallet {
  return {
    balance: 0,
    lifetime: 0,
    ownedItems: [...FREE_ITEM_IDS],
    equipped: { ...DEFAULT_LOOK },
    daily: { date: getLocalDateKey(), answered: 0, goalAwarded: false },
    milestones: [],
    clearedDecks: [],
    completedSessions: 0,
    clearedReviews: 0,
    events: [],
    updatedAt: 0,
  };
}

function addKnownItem(target: Set<string>, itemId: unknown) {
  if (typeof itemId !== 'string') return;
  const item = getMarloItem(itemId);
  if (item && item.price > 0) target.add(item.id);
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : [];
}

function normalize(raw: unknown): MarloWallet {
  const base = defaultWallet();
  if (!raw || typeof raw !== 'object') return base;
  const data = raw as Partial<MarloWallet> & {
    ownedOutfits?: unknown;
    equippedOutfit?: unknown;
  };

  // Owned pieces. Old wallets stored full outfits; unlock their three pieces.
  const owned = new Set<string>();
  for (const itemId of stringArray(data.ownedItems)) addKnownItem(owned, itemId);
  for (const outfitId of stringArray(data.ownedOutfits)) {
    for (const itemId of LEGACY_OUTFIT_ITEMS[outfitId] ?? []) addKnownItem(owned, itemId);
  }
  const ownedItems = Array.from(new Set([...FREE_ITEM_IDS, ...owned]));

  // Equipped look. New wallets have `equipped`; old wallets have one outfit id.
  const equipped: MarloLook = { ...DEFAULT_LOOK };
  if (data.equipped && typeof data.equipped === 'object') {
    const rawLook = data.equipped as Partial<Record<MarloSlot, unknown>>;
    for (const slot of MARLO_SLOTS) {
      const id = rawLook[slot];
      if (typeof id !== 'string' || !ownedItems.includes(id)) continue;
      const item = getMarloItem(id);
      if (item && item.slot === slot) equipped[slot] = item.id;
    }
  } else if (typeof data.equippedOutfit === 'string') {
    for (const itemId of LEGACY_OUTFIT_ITEMS[data.equippedOutfit] ?? []) {
      const item = getMarloItem(itemId);
      if (item && ownedItems.includes(item.id)) equipped[item.slot] = item.id;
    }
  }

  const dailyRaw = data.daily && typeof data.daily === 'object' ? data.daily : null;
  const daily: DailyGoalState = {
    date: typeof dailyRaw?.date === 'string' ? dailyRaw.date : base.daily.date,
    answered: typeof dailyRaw?.answered === 'number' && dailyRaw.answered > 0 ? dailyRaw.answered : 0,
    goalAwarded: Boolean(dailyRaw?.goalAwarded),
  };

  return {
    balance:
      typeof data.balance === 'number' && Number.isFinite(data.balance)
        ? Math.max(0, Math.floor(data.balance))
        : 0,
    lifetime:
      typeof data.lifetime === 'number' && Number.isFinite(data.lifetime)
        ? Math.max(0, Math.floor(data.lifetime))
        : 0,
    ownedItems,
    equipped,
    daily,
    milestones: stringArray(data.milestones),
    clearedDecks: stringArray(data.clearedDecks),
    completedSessions:
      typeof data.completedSessions === 'number' && data.completedSessions > 0
        ? Math.floor(data.completedSessions)
        : 0,
    clearedReviews:
      typeof data.clearedReviews === 'number' && data.clearedReviews > 0
        ? Math.floor(data.clearedReviews)
        : 0,
    events: Array.isArray(data.events)
      ? data.events.filter(
          (event): event is TokenEvent =>
            Boolean(event) && typeof event === 'object' && typeof (event as TokenEvent).label === 'string'
        )
      : [],
    updatedAt:
      typeof data.updatedAt === 'number' && Number.isFinite(data.updatedAt)
        ? data.updatedAt
        : 0,
  };
}

function loadWallet(key: string): MarloWallet {
  try {
    const raw = localStorage.getItem(storageKey(key));
    if (!raw) return defaultWallet();
    return normalize(JSON.parse(raw));
  } catch {
    return defaultWallet();
  }
}

function getSnapshot(key: string): MarloWallet {
  let wallet = wallets.get(key);
  if (!wallet) {
    wallet = loadWallet(key);
    wallets.set(key, wallet);
  }
  return wallet;
}

function emit(key: string) {
  listeners.get(key)?.forEach((listener) => listener());
}

interface SaveWalletOptions {
  sync?: boolean;
  touch?: boolean;
}

function saveWallet(key: string, next: MarloWallet, options: SaveWalletOptions = {}) {
  const trimmed: MarloWallet = {
    ...next,
    events: next.events.slice(-30),
    updatedAt: options.touch === false ? next.updatedAt : Date.now(),
  };
  wallets.set(key, trimmed);
  try {
    localStorage.setItem(storageKey(key), JSON.stringify(trimmed));
  } catch {
    // Storage can be blocked; keep the in-memory wallet for this session.
  }
  emit(key);
  if (options.sync !== false) {
    scheduleCloudSave('wallet', key);
  }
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

function currentDaily(wallet: MarloWallet): DailyGoalState {
  const today = getLocalDateKey();
  if (wallet.daily.date === today) return wallet.daily;
  return { date: today, answered: 0, goalAwarded: false };
}

/** Practice answers counted today, with stale days rolled over to zero. */
export function getAnsweredToday(wallet: MarloWallet): number {
  return currentDaily(wallet).answered;
}

function addReward(
  wallet: MarloWallet,
  reason: TokenRewardReason,
  label: string,
  amount: number
): MarloWallet {
  return {
    ...wallet,
    balance: wallet.balance + amount,
    lifetime: wallet.lifetime + amount,
    events: [...wallet.events, makeEvent(reason, label, amount)],
  };
}

/** Reactive wallet for the signed-in user. */
export function useMarloWallet(uid?: string | null): MarloWallet {
  const key = userKey(uid);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === storageKey(key)) {
        wallets.delete(key);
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

/** Count one practice answer toward today's goal. Awards tokens when the goal is met. */
export function recordPracticeAnswer(uid?: string | null): {
  dailyGoalEarned: number;
  answeredToday: number;
  goal: number;
} {
  const key = userKey(uid);
  const wallet = getSnapshot(key);
  const daily = currentDaily(wallet);
  const answeredToday = daily.answered + 1;
  let next: MarloWallet = { ...wallet, daily: { ...daily, answered: answeredToday } };
  let dailyGoalEarned = 0;

  if (answeredToday >= DAILY_GOAL && !daily.goalAwarded) {
    next = {
      ...next,
      daily: { ...next.daily, answered: answeredToday, goalAwarded: true },
    };
    dailyGoalEarned = TOKEN_REWARDS.dailyGoal;
    next = addReward(next, 'dailyGoal', 'Daily goal met', dailyGoalEarned);
  }

  saveWallet(key, next);
  return { dailyGoalEarned, answeredToday, goal: DAILY_GOAL };
}

/** Award tokens for finishing a full practice session (5+ questions). */
export function awardPracticeSession(uid?: string | null, questionCount = 0): number {
  if (questionCount < DAILY_GOAL) return 0;
  const key = userKey(uid);
  const wallet = getSnapshot(key);
  const next = addReward(
    { ...wallet, completedSessions: wallet.completedSessions + 1 },
    'practiceSession',
    'Practice session complete',
    TOKEN_REWARDS.practiceSession
  );
  saveWallet(key, next);
  return TOKEN_REWARDS.practiceSession;
}

/** Award tokens once per flashcard deck clear (all 5+ cards reviewed). */
export function awardReviewClear(
  uid: string | null | undefined,
  deckKey: string,
  cardCount: number
): number {
  if (cardCount < DAILY_GOAL || !deckKey) return 0;
  const key = userKey(uid);
  const wallet = getSnapshot(key);
  if (wallet.clearedDecks.includes(deckKey)) return 0;

  const next = addReward(
    {
      ...wallet,
      clearedDecks: [...wallet.clearedDecks, deckKey].slice(-60),
      clearedReviews: wallet.clearedReviews + 1,
    },
    'reviewClear',
    'Review deck cleared',
    TOKEN_REWARDS.reviewClear
  );
  saveWallet(key, next);
  return TOKEN_REWARDS.reviewClear;
}

/** Award tokens the first time a question reaches full mastery (5/5). */
export function awardMasteryMilestone(uid?: string | null, questionKeyValue?: string): number {
  if (!questionKeyValue) return 0;
  const key = userKey(uid);
  const wallet = getSnapshot(key);
  if (wallet.milestones.includes(questionKeyValue)) return 0;

  const next = addReward(
    { ...wallet, milestones: [...wallet.milestones, questionKeyValue] },
    'masteryMilestone',
    'Mastery milestone reached',
    TOKEN_REWARDS.masteryMilestone
  );
  saveWallet(key, next);
  return TOKEN_REWARDS.masteryMilestone;
}

export interface BuyItemResult {
  ok: boolean;
  reason?: 'owned' | 'insufficient';
  balance: number;
  shortfall: number;
}

/**
 * Spend earned tokens on one clothing piece and wear it right away.
 * Free pieces and owned pieces cost nothing. No real-money path exists.
 */
export function buyItem(uid: string | null | undefined, item: MarloItem): BuyItemResult {
  const key = userKey(uid);
  const wallet = getSnapshot(key);
  const cost = Math.max(0, Math.round(item.price));

  if (isItemOwned(item, wallet.ownedItems)) {
    equipItem(uid, item);
    return { ok: true, reason: 'owned', balance: wallet.balance, shortfall: 0 };
  }

  if (wallet.balance < cost) {
    return {
      ok: false,
      reason: 'insufficient',
      balance: wallet.balance,
      shortfall: cost - wallet.balance,
    };
  }

  const next: MarloWallet = {
    ...wallet,
    balance: wallet.balance - cost,
    ownedItems: [...wallet.ownedItems, item.id],
    equipped: { ...wallet.equipped, [item.slot]: item.id },
    events: [...wallet.events, makeEvent('item_purchase', `Unlocked ${item.name}`, -cost)],
  };
  saveWallet(key, next);
  return { ok: true, balance: next.balance, shortfall: 0 };
}

/** Wear one owned piece in its slot. Free pieces are always available. */
export function equipItem(uid: string | null | undefined, item: MarloItem): boolean {
  const key = userKey(uid);
  const wallet = getSnapshot(key);
  if (!isItemOwned(item, wallet.ownedItems)) return false;
  if (wallet.equipped[item.slot] === item.id) return true;
  saveWallet(key, { ...wallet, equipped: { ...wallet.equipped, [item.slot]: item.id } });
  return true;
}

/* ------------------------------------------------------------------ */
/* Cloud sync                                                          */
/* ------------------------------------------------------------------ */

function mergeWallets(local: MarloWallet, cloudRaw: unknown): MarloWallet | null {
  if (!cloudRaw || typeof cloudRaw !== 'object') return null;
  const candidate = cloudRaw as Partial<MarloWallet>;
  if (
    typeof candidate.balance !== 'number' &&
    !Array.isArray(candidate.ownedItems) &&
    !Array.isArray(candidate.events)
  ) {
    return null;
  }
  const cloud = normalize(cloudRaw);
  const cloudIsNewer = cloud.updatedAt > local.updatedAt;
  const base = cloudIsNewer ? cloud : local;
  const other = cloudIsNewer ? local : cloud;

  // Never lose a piece that was unlocked on either device.
  const ownedSet = new Set<string>(FREE_ITEM_IDS);
  for (const id of [...base.ownedItems, ...other.ownedItems]) addKnownItem(ownedSet, id);
  const ownedItems = Array.from(ownedSet);

  const equipped: MarloLook = { ...DEFAULT_LOOK };
  for (const slot of MARLO_SLOTS) {
    const item = getMarloItem(base.equipped[slot]);
    if (item && item.slot === slot && isItemOwned(item, ownedItems)) equipped[slot] = item.id;
  }

  const daily =
    local.daily.date === cloud.daily.date
      ? {
          date: local.daily.date,
          answered: Math.max(local.daily.answered, cloud.daily.answered),
          goalAwarded: local.daily.goalAwarded || cloud.daily.goalAwarded,
        }
      : local.daily.date > cloud.daily.date
        ? local.daily
        : cloud.daily;

  const eventMap = new Map<string, TokenEvent>();
  for (const event of [...cloud.events, ...local.events]) {
    if (!eventMap.has(event.id)) eventMap.set(event.id, event);
  }
  const events = Array.from(eventMap.values())
    .sort((a, b) => a.at - b.at)
    .slice(-30);

  return {
    // Use the newer wallet's balance, so tokens spent on one device are not
    // granted again by an older, higher balance from the other device.
    balance: base.balance,
    lifetime: Math.max(local.lifetime, cloud.lifetime),
    ownedItems,
    equipped,
    daily,
    milestones: Array.from(new Set([...cloud.milestones, ...local.milestones])),
    clearedDecks: Array.from(new Set([...cloud.clearedDecks, ...local.clearedDecks])).slice(-60),
    completedSessions: Math.max(local.completedSessions, cloud.completedSessions),
    clearedReviews: Math.max(local.clearedReviews, cloud.clearedReviews),
    events,
    updatedAt: Math.max(local.updatedAt, cloud.updatedAt),
  };
}

function hydrateWallet(uid: string, merged: MarloWallet): void {
  saveWallet(userKey(uid), merged, { sync: false, touch: false });
}

registerCloudStore<MarloWallet>({
  kind: 'wallet',
  readLocal: (uid) => getSnapshot(userKey(uid)),
  hydrate: hydrateWallet,
  merge: mergeWallets,
  isEmpty: (wallet) =>
    wallet.balance === 0 &&
    wallet.lifetime === 0 &&
    wallet.completedSessions === 0 &&
    wallet.clearedReviews === 0 &&
    wallet.milestones.length === 0 &&
    wallet.clearedDecks.length === 0 &&
    wallet.events.length === 0 &&
    wallet.daily.answered === 0,
});
