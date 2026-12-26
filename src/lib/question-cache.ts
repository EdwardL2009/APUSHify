import { CATEGORIES, type Question } from '../types';
import type { SkillTag, ThemeTag } from './progress';

export interface QuestionFocus {
  skill?: SkillTag | null;
  theme?: ThemeTag | null;
}

export const QUESTION_BATCH_SIZE = 5;

const STORAGE_PREFIX = 'apushify_qcache_v1:';
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

interface CacheEntry {
  savedAt: number;
  questions: Question[];
}

/** One saved batch per unit selection, focus filter, and model priority. */
export function questionCacheKey(
  periods: string[],
  focus?: QuestionFocus,
  modelSelection?: string
): string {
  const units = periods.length
    ? [...periods].sort((a, b) => Number(a) - Number(b)).join(',')
    : 'all';
  const tags = `${focus?.skill ?? 'any'}+${focus?.theme ?? 'any'}`;
  return `${STORAGE_PREFIX}${units}|${tags}|${modelSelection || 'auto'}`;
}

function isQuestion(value: unknown): value is Question {
  if (!value || typeof value !== 'object') return false;
  const q = value as Partial<Question>;
  return (
    typeof q.id === 'string' &&
    typeof q.text === 'string' &&
    q.text.length > 0 &&
    Array.isArray(q.options) &&
    q.options.length === 4 &&
    q.options.every((option) => typeof option === 'string' && option.length > 0) &&
    typeof q.correctAnswer === 'number' &&
    Number.isInteger(q.correctAnswer) &&
    q.correctAnswer >= 0 &&
    q.correctAnswer < 4 &&
    typeof q.explanation === 'string' &&
    typeof q.unit === 'string' &&
    q.unit.length > 0 &&
    CATEGORIES.includes(q.category as Question['category']) &&
    (q.difficulty === 'Simple' || q.difficulty === 'Challenging')
  );
}

function pruneExpired(): void {
  const now = Date.now();
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const key = localStorage.key(i);
    if (!key?.startsWith(STORAGE_PREFIX)) continue;
    try {
      const entry = JSON.parse(localStorage.getItem(key) || '') as CacheEntry;
      if (!entry || typeof entry.savedAt !== 'number' || now - entry.savedAt > MAX_AGE_MS) {
        localStorage.removeItem(key);
      }
    } catch {
      localStorage.removeItem(key);
    }
  }
}

/** Return a saved batch of 5 valid questions, or null when none is ready. */
export function readCachedQuestions(
  periods: string[],
  focus?: QuestionFocus,
  modelSelection?: string
): Question[] | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const key = questionCacheKey(periods, focus, modelSelection);
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const entry = JSON.parse(raw) as CacheEntry;
    if (!entry || typeof entry.savedAt !== 'number' || Date.now() - entry.savedAt > MAX_AGE_MS) {
      localStorage.removeItem(key);
      return null;
    }
    if (!Array.isArray(entry.questions)) return null;
    const questions = entry.questions.filter(isQuestion).slice(0, QUESTION_BATCH_SIZE);
    return questions.length >= QUESTION_BATCH_SIZE ? questions : null;
  } catch {
    return null;
  }
}

/** Save a full AI batch. Incomplete batches and offline cards are never saved. */
export function saveCachedQuestions(
  periods: string[],
  focus: QuestionFocus | undefined,
  modelSelection: string | undefined,
  questions: Question[]
): void {
  if (questions.length < QUESTION_BATCH_SIZE) return;
  try {
    if (typeof localStorage === 'undefined') return;
    pruneExpired();
    const key = questionCacheKey(periods, focus, modelSelection);
    const entry: CacheEntry = {
      savedAt: Date.now(),
      questions: questions.slice(0, QUESTION_BATCH_SIZE),
    };
    localStorage.setItem(key, JSON.stringify(entry));
  } catch {
    // Storage can be full or blocked. The app still works without the cache.
  }
}

export function clearCachedQuestions(
  periods: string[],
  focus?: QuestionFocus,
  modelSelection?: string
): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(questionCacheKey(periods, focus, modelSelection));
  } catch {
    // Ignore restricted storage.
  }
}

/* ------------------------------------------------------------------ */
/* Deep Dive cache                                                     */
/* ------------------------------------------------------------------ */

const DEEP_DIVE_PREFIX = 'apushify_deepdive_v1:';
const DEEP_DIVE_MAX_ENTRIES = 60;

interface DeepDiveEntry {
  savedAt: number;
  text: string;
}

function deepDiveCacheKey(
  uid: string | null | undefined,
  qKey: string,
  selectedOption: number
): string {
  return `${DEEP_DIVE_PREFIX}${uid || 'local'}:${qKey}:${selectedOption}`;
}

/** Saved Deep Dive for one question and one selected answer, or null. */
export function readCachedDeepDive(
  uid: string | null | undefined,
  qKey: string,
  selectedOption: number
): string | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(deepDiveCacheKey(uid, qKey, selectedOption));
    if (!raw) return null;
    const entry = JSON.parse(raw) as Partial<DeepDiveEntry>;
    return typeof entry.text === 'string' && entry.text.trim() ? entry.text : null;
  } catch {
    return null;
  }
}

function pruneDeepDives(): void {
  const entries: Array<{ key: string; savedAt: number }> = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key?.startsWith(DEEP_DIVE_PREFIX)) continue;
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || '{}') as Partial<DeepDiveEntry>;
      entries.push({ key, savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : 0 });
    } catch {
      entries.push({ key, savedAt: 0 });
    }
  }
  const overflow = entries.length - DEEP_DIVE_MAX_ENTRIES + 1;
  if (overflow <= 0) return;
  entries.sort((a, b) => a.savedAt - b.savedAt);
  for (const entry of entries.slice(0, overflow)) {
    localStorage.removeItem(entry.key);
  }
}

/** Cache a Deep Dive reply so the same answer does not call the AI again. */
export function saveCachedDeepDive(
  uid: string | null | undefined,
  qKey: string,
  selectedOption: number,
  text: string
): void {
  if (!text.trim()) return;
  try {
    if (typeof localStorage === 'undefined') return;
    pruneDeepDives();
    const entry: DeepDiveEntry = { savedAt: Date.now(), text };
    localStorage.setItem(deepDiveCacheKey(uid, qKey, selectedOption), JSON.stringify(entry));
  } catch {
    // The cache is optional; the app still works without it.
  }
}
