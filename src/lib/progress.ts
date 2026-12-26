import { useEffect, useSyncExternalStore } from 'react';
import { CATEGORIES, type Category, type Question } from '../types';
import { questionKey } from './mastery';
import { registerCloudStore, scheduleCloudSave } from './cloud-sync';
import { getLocalDateKey } from './utils';

/**
 * Unit XP, answer history and diagnostic calculations.
 *
 * All scoring and diagnostic math lives here as pure functions so it is
 * deterministic and easy to test. Local storage keeps the same pattern as
 * mastery and tokens: one store per signed-in user on this device.
 */

export const SKILL_TAGS = [
  'causation',
  'comparison',
  'chronology',
  'context',
  'continuity_and_change',
  'stimulus_analysis',
] as const;

export type SkillTag = (typeof SKILL_TAGS)[number];

export const SKILL_LABELS: Record<SkillTag, string> = {
  causation: 'Causation',
  comparison: 'Comparison',
  chronology: 'Chronology',
  context: 'Context',
  continuity_and_change: 'Continuity and Change',
  stimulus_analysis: 'Stimulus Analysis',
};

export const THEME_TAGS = [
  'american_and_national_identity',
  'work_exchange_and_technology',
  'geography_and_the_environment',
  'migration_and_settlement',
  'politics_and_power',
  'america_in_the_world',
  'american_and_regional_culture',
  'social_structures',
] as const;

export type ThemeTag = (typeof THEME_TAGS)[number];

export const THEME_LABELS: Record<ThemeTag, string> = {
  american_and_national_identity: 'American and National Identity',
  work_exchange_and_technology: 'Work, Exchange, and Technology',
  geography_and_the_environment: 'Geography and the Environment',
  migration_and_settlement: 'Migration and Settlement',
  politics_and_power: 'Politics and Power',
  america_in_the_world: 'America in the World',
  american_and_regional_culture: 'American and Regional Culture',
  social_structures: 'Social Structures',
};

export type AnswerSource = 'practice' | 'review' | 'retry';

function canonicalTag(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export function normalizeSkillTag(value: unknown): SkillTag | null {
  const key = canonicalTag(value);
  if (!key) return null;
  for (const tag of SKILL_TAGS) {
    if (tag === key || canonicalTag(SKILL_LABELS[tag]) === key) return tag;
  }
  return null;
}

export function normalizeThemeTag(value: unknown): ThemeTag | null {
  const key = canonicalTag(value);
  if (!key) return null;
  for (const tag of THEME_TAGS) {
    if (tag === key || canonicalTag(THEME_LABELS[tag]) === key) return tag;
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* XP and levels                                                       */
/* ------------------------------------------------------------------ */

export const XP_FIRST_TRY = 10;
export const XP_RETRY = 5;
export const XP_WRONG = 0;
export const XP_MASTERED = 0;
export const MASTERED_CORRECT_THRESHOLD = 3;
export const MAX_LEVEL = 99;

/** Cumulative XP needed to reach a level: 50 * L * (L + 1). */
export function cumulativeXpForLevel(level: number): number {
  const l = Math.max(0, Math.floor(level));
  return 50 * l * (l + 1);
}

/** Highest achieved level for a cumulative XP total, capped at level 99. */
export function levelFromXp(totalXp: number): number {
  const xp = Math.max(0, Math.floor(Number.isFinite(totalXp) ? totalXp : 0));
  let level = 0;
  while (level < MAX_LEVEL && xp >= cumulativeXpForLevel(level + 1)) {
    level += 1;
  }
  return level;
}

export interface LevelInfo {
  level: number;
  totalXp: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
  progress: number;
  isMaxLevel: boolean;
}

export function getLevelInfo(totalXp: number): LevelInfo {
  const xp = Math.max(0, Math.floor(Number.isFinite(totalXp) ? totalXp : 0));
  const level = levelFromXp(xp);
  const currentFloor = cumulativeXpForLevel(level);

  if (level >= MAX_LEVEL) {
    return {
      level: MAX_LEVEL,
      totalXp: xp,
      xpIntoLevel: xp - currentFloor,
      xpForNextLevel: 0,
      progress: 1,
      isMaxLevel: true,
    };
  }

  const nextFloor = cumulativeXpForLevel(level + 1);
  const xpForNextLevel = nextFloor - currentFloor;
  const xpIntoLevel = xp - currentFloor;
  return {
    level,
    totalXp: xp,
    xpIntoLevel,
    xpForNextLevel,
    progress: xpForNextLevel > 0 ? Math.min(1, Math.max(0, xpIntoLevel / xpForNextLevel)) : 0,
    isMaxLevel: false,
  };
}

export interface XpAwardContext {
  correct: boolean;
  firstTry: boolean;
  priorCorrect: number;
  priorWrong: number;
  needsReview: boolean;
  source?: AnswerSource;
}

/**
 * XP for one answer.
 * - Wrong: 0 XP and the question goes to review.
 * - First-try correct: 10 XP.
 * - Correct after a miss, in a retry, or in review: 5 XP.
 * - Already correct 3+ times: 0 XP, so it cannot be farmed.
 */
export function calculateXpAward(context: XpAwardContext): number {
  if (!context.correct) return XP_WRONG;
  if (context.priorCorrect >= MASTERED_CORRECT_THRESHOLD) return XP_MASTERED;

  const isFirstTry =
    context.firstTry &&
    context.priorCorrect === 0 &&
    context.priorWrong === 0 &&
    !context.needsReview &&
    context.source !== 'review' &&
    context.source !== 'retry';

  return isFirstTry ? XP_FIRST_TRY : XP_RETRY;
}

/* ------------------------------------------------------------------ */
/* Answer history and per-question state                               */
/* ------------------------------------------------------------------ */

export interface QuestionSnapshot {
  id: string;
  text: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
  unit: string;
  category: string;
  difficulty: string;
  skill: SkillTag | null;
  theme: ThemeTag | null;
}

export interface QuestionProgress {
  unit: string;
  attempts: number;
  correct: number;
  wrong: number;
  needsReview: boolean;
  lastAnsweredAt: number;
}

export interface AnswerHistoryEntry {
  id: string;
  questionKey: string;
  questionId: string | null;
  questionText: string;
  unit: string;
  correct: boolean;
  firstTry: boolean;
  skill: SkillTag | null;
  theme: ThemeTag | null;
  timestamp: number;
  xpAwarded: number;
  source: AnswerSource;
}

export interface ProgressState {
  xpByUnit: Record<string, number>;
  history: AnswerHistoryEntry[];
  questions: Record<string, QuestionProgress>;
  snapshots: Record<string, QuestionSnapshot>;
  updatedAt: number;
}

const STORAGE_PREFIX = 'progress_v1_';
const MAX_HISTORY = 1000;

const listeners = new Map<string, Set<() => void>>();
const states = new Map<string, ProgressState>();

function userKey(uid?: string | null): string {
  return uid || 'local';
}

function storageKey(key: string): string {
  return `${STORAGE_PREFIX}${key}`;
}

function defaultState(): ProgressState {
  return { xpByUnit: {}, history: [], questions: {}, snapshots: {}, updatedAt: 0 };
}

function normalizeHistoryEntry(raw: unknown): AnswerHistoryEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Partial<AnswerHistoryEntry>;
  if (typeof data.unit !== 'string' || typeof data.correct !== 'boolean') return null;
  const questionText = typeof data.questionText === 'string' ? data.questionText : '';
  const timestamp =
    typeof data.timestamp === 'number' && Number.isFinite(data.timestamp) ? data.timestamp : 0;
  const source: AnswerSource =
    data.source === 'review' || data.source === 'retry' ? data.source : 'practice';
  return {
    id: typeof data.id === 'string' ? data.id : `h-${timestamp}-${Math.random().toString(36).slice(2, 7)}`,
    questionKey:
      typeof data.questionKey === 'string' && data.questionKey
        ? data.questionKey
        : questionKey(questionText, data.unit),
    questionId: typeof data.questionId === 'string' ? data.questionId : null,
    questionText,
    unit: data.unit,
    correct: data.correct,
    firstTry: Boolean(data.firstTry),
    skill: normalizeSkillTag(data.skill),
    theme: normalizeThemeTag(data.theme),
    timestamp,
    xpAwarded:
      typeof data.xpAwarded === 'number' && Number.isFinite(data.xpAwarded)
        ? Math.max(0, Math.floor(data.xpAwarded))
        : 0,
    source,
  };
}

function normalizeSnapshot(raw: QuestionSnapshot): QuestionSnapshot {
  return {
    id: String(raw.id || ''),
    text: String(raw.text || ''),
    options: Array.isArray(raw.options) ? raw.options.map((o) => String(o)) : [],
    correctAnswer:
      typeof raw.correctAnswer === 'number' && Number.isFinite(raw.correctAnswer)
        ? raw.correctAnswer
        : 0,
    explanation: String(raw.explanation || ''),
    unit: String(raw.unit || ''),
    category: String(raw.category || 'Other'),
    difficulty: String(raw.difficulty || 'Simple'),
    skill: normalizeSkillTag(raw.skill),
    theme: normalizeThemeTag(raw.theme),
  };
}

function normalizeState(raw: unknown): ProgressState {
  const base = defaultState();
  if (!raw || typeof raw !== 'object') return base;
  const data = raw as Partial<ProgressState>;

  const xpByUnit: Record<string, number> = {};
  if (data.xpByUnit && typeof data.xpByUnit === 'object') {
    for (const [unit, value] of Object.entries(data.xpByUnit)) {
      if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
        xpByUnit[unit] = Math.floor(value);
      }
    }
  }

  const history = Array.isArray(data.history)
    ? data.history
        .map(normalizeHistoryEntry)
        .filter((entry): entry is AnswerHistoryEntry => entry !== null)
        .slice(-MAX_HISTORY)
    : [];

  const questions: Record<string, QuestionProgress> = {};
  if (data.questions && typeof data.questions === 'object') {
    for (const [key, value] of Object.entries(data.questions)) {
      if (!value || typeof value !== 'object') continue;
      const q = value as Partial<QuestionProgress>;
      if (typeof q.unit !== 'string') continue;
      questions[key] = {
        unit: q.unit,
        attempts: typeof q.attempts === 'number' && q.attempts > 0 ? Math.floor(q.attempts) : 0,
        correct: typeof q.correct === 'number' && q.correct > 0 ? Math.floor(q.correct) : 0,
        wrong: typeof q.wrong === 'number' && q.wrong > 0 ? Math.floor(q.wrong) : 0,
        needsReview: Boolean(q.needsReview),
        lastAnsweredAt:
          typeof q.lastAnsweredAt === 'number' && Number.isFinite(q.lastAnsweredAt)
            ? q.lastAnsweredAt
            : 0,
      };
    }
  }

  const snapshots: Record<string, QuestionSnapshot> = {};
  if (data.snapshots && typeof data.snapshots === 'object') {
    for (const [key, value] of Object.entries(data.snapshots)) {
      if (!value || typeof value !== 'object') continue;
      const s = value as Partial<QuestionSnapshot>;
      if (typeof s.text !== 'string' || !Array.isArray(s.options)) continue;
      snapshots[key] = normalizeSnapshot(s as QuestionSnapshot);
    }
  }

  return {
    xpByUnit,
    history,
    questions,
    snapshots,
    updatedAt:
      typeof data.updatedAt === 'number' && Number.isFinite(data.updatedAt)
        ? data.updatedAt
        : 0,
  };
}

function loadState(key: string): ProgressState {
  try {
    const raw = localStorage.getItem(storageKey(key));
    if (!raw) return defaultState();
    return normalizeState(JSON.parse(raw));
  } catch {
    return defaultState();
  }
}

function getSnapshot(key: string): ProgressState {
  let state = states.get(key);
  if (!state) {
    state = loadState(key);
    states.set(key, state);
  }
  return state;
}

/** Latest stored progress for this user, even outside React. */
export function getProgressSnapshot(uid?: string | null): ProgressState {
  return getSnapshot(userKey(uid));
}

function emit(key: string) {
  listeners.get(key)?.forEach((listener) => listener());
}

interface SaveStateOptions {
  sync?: boolean;
  touch?: boolean;
}

function saveState(key: string, next: ProgressState, options: SaveStateOptions = {}) {
  const trimmed: ProgressState = {
    ...next,
    history: next.history.slice(-MAX_HISTORY),
    updatedAt: options.touch === false ? next.updatedAt : Date.now(),
  };
  states.set(key, trimmed);
  try {
    localStorage.setItem(storageKey(key), JSON.stringify(trimmed));
  } catch {
    // Storage can be blocked; keep the in-memory state for this session.
  }
  emit(key);
  if (options.sync !== false) {
    scheduleCloudSave('progress', key);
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

/** Reactive progress state for the signed-in user. */
export function useProgress(uid?: string | null): ProgressState {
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

export interface RecordAnswerInput {
  questionId?: string | null;
  questionText: string;
  unit: string;
  correct: boolean;
  skill?: SkillTag | null;
  theme?: ThemeTag | null;
  source?: AnswerSource;
  timestamp?: number;
  snapshot?: QuestionSnapshot | null;
}

export interface RecordAnswerResult {
  xpAwarded: number;
  firstTry: boolean;
  unitXpBefore: number;
  unitXpAfter: number;
  levelBefore: number;
  levelAfter: number;
  leveledUp: boolean;
  needsReview: boolean;
  entry: AnswerHistoryEntry;
}

/** Record one answer, award XP to its unit, and update review state. */
export function recordAnswer(
  uid: string | null | undefined,
  input: RecordAnswerInput
): RecordAnswerResult {
  const key = userKey(uid);
  const state = getSnapshot(key);
  const qKey = questionKey(input.questionText, input.unit);
  const prior: QuestionProgress = state.questions[qKey] ?? {
    unit: input.unit,
    attempts: 0,
    correct: 0,
    wrong: 0,
    needsReview: false,
    lastAnsweredAt: 0,
  };

  const firstTry = prior.attempts === 0;
  const source: AnswerSource = input.source ?? 'practice';
  const xpAwarded = calculateXpAward({
    correct: input.correct,
    firstTry,
    priorCorrect: prior.correct,
    priorWrong: prior.wrong,
    needsReview: prior.needsReview,
    source,
  });

  const timestamp =
    typeof input.timestamp === 'number' && Number.isFinite(input.timestamp)
      ? input.timestamp
      : Date.now();
  const unitXpBefore = state.xpByUnit[input.unit] ?? 0;
  const unitXpAfter = unitXpBefore + xpAwarded;
  const levelBefore = levelFromXp(unitXpBefore);
  const levelAfter = levelFromXp(unitXpAfter);
  const skill = normalizeSkillTag(input.skill ?? input.snapshot?.skill ?? null);
  const theme = normalizeThemeTag(input.theme ?? input.snapshot?.theme ?? null);

  const entry: AnswerHistoryEntry = {
    id: `h-${timestamp}-${Math.random().toString(36).slice(2, 7)}`,
    questionKey: qKey,
    questionId: input.questionId ?? input.snapshot?.id ?? null,
    questionText: input.questionText,
    unit: input.unit,
    correct: input.correct,
    firstTry,
    skill,
    theme,
    timestamp,
    xpAwarded,
    source,
  };

  const nextQuestion: QuestionProgress = {
    unit: input.unit,
    attempts: prior.attempts + 1,
    correct: prior.correct + (input.correct ? 1 : 0),
    wrong: prior.wrong + (input.correct ? 0 : 1),
    needsReview: !input.correct,
    lastAnsweredAt: timestamp,
  };

  const nextSnapshots = input.snapshot
    ? {
        ...state.snapshots,
        [qKey]: normalizeSnapshot({
          ...input.snapshot,
          skill,
          theme,
        }),
      }
    : state.snapshots;

  saveState(key, {
    xpByUnit: { ...state.xpByUnit, [input.unit]: unitXpAfter },
    history: [...state.history, entry],
    questions: { ...state.questions, [qKey]: nextQuestion },
    snapshots: nextSnapshots,
    updatedAt: state.updatedAt,
  });

  return {
    xpAwarded,
    firstTry,
    unitXpBefore,
    unitXpAfter,
    levelBefore,
    levelAfter,
    leveledUp: levelAfter > levelBefore,
    needsReview: nextQuestion.needsReview,
    entry,
  };
}

/* ------------------------------------------------------------------ */
/* Summary helpers                                                     */
/* ------------------------------------------------------------------ */

export function countDueForUnit(state: ProgressState, unitId: string): number {
  let due = 0;
  for (const question of Object.values(state.questions)) {
    if (question.unit === unitId && question.needsReview) due += 1;
  }
  return due;
}

export function getTotalDue(state: ProgressState): number {
  let due = 0;
  for (const question of Object.values(state.questions)) {
    if (question.needsReview) due += 1;
  }
  return due;
}

export function getTotalXp(state: ProgressState): number {
  return Object.values(state.xpByUnit).reduce((sum, xp) => sum + Math.max(0, xp), 0);
}

export interface StrongestUnit {
  unitId: string;
  xp: number;
  level: number;
}

/** Unit with the most XP. Ties pick the lower unit number. */
export function getStrongestUnit(state: ProgressState): StrongestUnit | null {
  let best: StrongestUnit | null = null;
  for (const [unitId, xp] of Object.entries(state.xpByUnit)) {
    if (!Number.isFinite(xp) || xp <= 0) continue;
    if (
      !best ||
      xp > best.xp ||
      (xp === best.xp && Number(unitId) < Number(best.unitId))
    ) {
      best = { unitId, xp, level: levelFromXp(xp) };
    }
  }
  return best;
}

export interface ProgressSummary {
  totalXp: number;
  totalDue: number;
  strongestUnit: StrongestUnit | null;
}

export function summarizeProgress(state: ProgressState): ProgressSummary {
  return {
    totalXp: getTotalXp(state),
    totalDue: getTotalDue(state),
    strongestUnit: getStrongestUnit(state),
  };
}

/* ------------------------------------------------------------------ */
/* Diagnostics (deterministic, pure)                                   */
/* ------------------------------------------------------------------ */

export const DIAGNOSTIC_WINDOW = 50;
export const RECENT_TREND_WINDOW = 25;
export const EARLY_ESTIMATE_THRESHOLD = 10;
export const MIN_TAG_ATTEMPTS = 5;
export const WEAK_TAG_THRESHOLD = 0.85;
export const TREND_MIN_ANSWERS = 30;
export const TREND_THRESHOLD = 0.05;

export type DiagnosticFallback = 'not_enough_data' | 'no_clear_weak_spot';
export type DiagnosticTrend = 'improving' | 'down' | 'steady';

export interface TagStat {
  tag: SkillTag | ThemeTag;
  label: string;
  attempts: number;
  correct: number;
  accuracy: number;
  accuracyPercent: number;
  qualifies: boolean;
}

export interface UnitDiagnostics {
  unitId: string;
  windowSize: number;
  accuracy: number | null;
  accuracyPercent: number | null;
  earlyEstimate: boolean;
  caption: string;
  skillStats: TagStat[];
  themeStats: TagStat[];
  focusSkill: TagStat | null;
  focusTheme: TagStat | null;
  fallback: DiagnosticFallback | null;
  trend: DiagnosticTrend | null;
  trendLabel: 'Improving' | 'Down recently' | 'Steady' | null;
  trendDelta: number | null;
  recentAccuracyPercent: number | null;
  previousAccuracyPercent: number | null;
}

function buildTagStats(window: AnswerHistoryEntry[], kind: 'skill' | 'theme'): TagStat[] {
  const order: readonly string[] = kind === 'skill' ? SKILL_TAGS : THEME_TAGS;
  const labels: Record<string, string> = kind === 'skill' ? SKILL_LABELS : THEME_LABELS;
  const counts = new Map<string, { attempts: number; correct: number }>();

  for (const entry of window) {
    const raw = kind === 'skill' ? entry.skill : entry.theme;
    const tag = kind === 'skill' ? normalizeSkillTag(raw) : normalizeThemeTag(raw);
    if (!tag) continue;
    const current = counts.get(tag) ?? { attempts: 0, correct: 0 };
    current.attempts += 1;
    if (entry.correct) current.correct += 1;
    counts.set(tag, current);
  }

  return Array.from(counts.entries())
    .map(([tag, count]) => ({
      tag: tag as SkillTag | ThemeTag,
      label: labels[tag] ?? tag,
      attempts: count.attempts,
      correct: count.correct,
      accuracy: count.attempts > 0 ? count.correct / count.attempts : 0,
      accuracyPercent: count.attempts > 0 ? Math.round((count.correct / count.attempts) * 100) : 0,
      qualifies: count.attempts >= MIN_TAG_ATTEMPTS,
    }))
    .sort((a, b) => {
      if (b.attempts !== a.attempts) return b.attempts - a.attempts;
      return order.indexOf(a.tag) - order.indexOf(b.tag);
    });
}

function pickWeakestTag(stats: TagStat[]): TagStat | null {
  const qualifying = stats.filter((stat) => stat.qualifies);
  if (qualifying.length === 0) return null;

  const ranked = qualifying
    .map((stat, index) => ({ stat, index }))
    .sort((a, b) => {
      // Ascending accuracy, exact cross-multiplication to avoid float ties.
      const accuracyDiff =
        a.stat.correct * b.stat.attempts - b.stat.correct * a.stat.attempts;
      if (accuracyDiff !== 0) return accuracyDiff;
      if (b.stat.attempts !== a.stat.attempts) return b.stat.attempts - a.stat.attempts;
      return a.index - b.index;
    });

  const lowest = ranked[0].stat;
  // Every qualifying tag at or above 85% means there is no clear weak spot.
  return lowest.correct * 100 < lowest.attempts * 85 ? lowest : null;
}

/**
 * Compute the diagnostic view for one unit from answer history.
 * Uses the last 50 answers for the unit in time order.
 */
export function computeUnitDiagnostics(
  history: AnswerHistoryEntry[],
  unitId: string
): UnitDiagnostics {
  const ordered = history
    .map((entry, index) => ({ entry, index }))
    .filter(({ entry }) => entry.unit === unitId)
    .sort((a, b) => {
      const timeDiff = a.entry.timestamp - b.entry.timestamp;
      return timeDiff !== 0 ? timeDiff : a.index - b.index;
    })
    .map(({ entry }) => entry);

  const window = ordered.slice(-DIAGNOSTIC_WINDOW);
  const windowSize = window.length;
  const correctCount = window.filter((entry) => entry.correct).length;
  const accuracy = windowSize > 0 ? correctCount / windowSize : null;
  const accuracyPercent =
    windowSize > 0 ? Math.round((correctCount / windowSize) * 100) : null;
  const earlyEstimate = windowSize > 0 && windowSize < EARLY_ESTIMATE_THRESHOLD;
  const caption =
    windowSize === 0
      ? 'No answers yet.'
      : `Last ${windowSize} ${windowSize === 1 ? 'question' : 'questions'} in this unit`;

  const skillStats = buildTagStats(window, 'skill');
  const themeStats = buildTagStats(window, 'theme');
  const focusSkill = pickWeakestTag(skillStats);
  const focusTheme = pickWeakestTag(themeStats);

  const hasQualifying =
    skillStats.some((stat) => stat.qualifies) || themeStats.some((stat) => stat.qualifies);
  let fallback: DiagnosticFallback | null = null;
  if (!hasQualifying) fallback = 'not_enough_data';
  else if (!focusSkill && !focusTheme) fallback = 'no_clear_weak_spot';

  let trend: DiagnosticTrend | null = null;
  let trendLabel: 'Improving' | 'Down recently' | 'Steady' | null = null;
  let trendDelta: number | null = null;
  let recentAccuracyPercent: number | null = null;
  let previousAccuracyPercent: number | null = null;

  if (windowSize >= TREND_MIN_ANSWERS) {
    const recent = window.slice(-RECENT_TREND_WINDOW);
    const previous = window.slice(-DIAGNOSTIC_WINDOW, -RECENT_TREND_WINDOW);
    const recentAccuracy =
      recent.length > 0 ? recent.filter((entry) => entry.correct).length / recent.length : 0;
    const previousAccuracy =
      previous.length > 0
        ? previous.filter((entry) => entry.correct).length / previous.length
        : 0;
    trendDelta = recentAccuracy - previousAccuracy;
    recentAccuracyPercent = Math.round(recentAccuracy * 100);
    previousAccuracyPercent = Math.round(previousAccuracy * 100);
    trend =
      trendDelta >= TREND_THRESHOLD
        ? 'improving'
        : trendDelta <= -TREND_THRESHOLD
          ? 'down'
          : 'steady';
    trendLabel =
      trend === 'improving' ? 'Improving' : trend === 'down' ? 'Down recently' : 'Steady';
  }

  return {
    unitId,
    windowSize,
    accuracy,
    accuracyPercent,
    earlyEstimate,
    caption,
    skillStats,
    themeStats,
    focusSkill,
    focusTheme,
    fallback,
    trend,
    trendLabel,
    trendDelta,
    recentAccuracyPercent,
    previousAccuracyPercent,
  };
}

/* ------------------------------------------------------------------ */
/* Review queue, repeat avoidance, and weekly activity                 */
/* ------------------------------------------------------------------ */

/** Saved missed questions for one or more units, oldest miss first. */
export function buildReviewQuestions(state: ProgressState, unitIds: string[]): Question[] {
  const inUnits = (unit: string) => unitIds.length === 0 || unitIds.includes(unit);
  const due = Object.entries(state.questions)
    .filter(([, progress]) => progress.needsReview && inUnits(progress.unit))
    .sort((a, b) => a[1].lastAnsweredAt - b[1].lastAnsweredAt);

  const questions: Question[] = [];
  for (const [key, progress] of due) {
    const snap = state.snapshots[key];
    if (!snap || !snap.text || !Array.isArray(snap.options) || snap.options.length !== 4) continue;
    if (!Number.isInteger(snap.correctAnswer) || snap.correctAnswer < 0 || snap.correctAnswer > 3) {
      continue;
    }
    const category = CATEGORIES.includes(snap.category as Category)
      ? (snap.category as Category)
      : 'Other';
    questions.push({
      id: snap.id || `review-${key}`,
      text: snap.text,
      options: [...snap.options],
      correctAnswer: snap.correctAnswer,
      explanation: snap.explanation || 'Review the historical context for this question.',
      unit: snap.unit || progress.unit,
      category,
      difficulty: snap.difficulty === 'Challenging' ? 'Challenging' : 'Simple',
      skill: snap.skill ?? null,
      theme: snap.theme ?? null,
    });
  }
  return questions;
}

/** Recent answered questions for the selected units, newest first, to avoid repeats. */
export function getRecentlySeenQuestionTexts(
  state: ProgressState,
  unitIds: string[] = [],
  limit = 12
): string[] {
  const inUnits = (unit: string) => unitIds.length === 0 || unitIds.includes(unit);
  const answered = Object.entries(state.questions)
    .filter(([, progress]) => progress.attempts > 0 && inUnits(progress.unit))
    .sort((a, b) => b[1].lastAnsweredAt - a[1].lastAnsweredAt);

  const texts: string[] = [];
  const seen = new Set<string>();
  for (const [key] of answered) {
    const text = state.snapshots[key]?.text?.trim();
    if (!text || seen.has(text)) continue;
    seen.add(text);
    texts.push(text);
    if (texts.length >= limit) break;
  }
  return texts;
}

export interface WeeklyActivityDay {
  dateKey: string;
  label: string;
  count: number;
  isToday: boolean;
}

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Questions answered this week, Monday through Sunday, in local time. */
export function getWeeklyActivity(state: ProgressState, today: Date = new Date()): WeeklyActivityDay[] {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const weekday = (start.getDay() + 6) % 7; // Monday = 0
  start.setDate(start.getDate() - weekday);

  const counts = new Map<string, number>();
  for (const entry of state.history) {
    const date = new Date(entry.timestamp);
    if (Number.isNaN(date.getTime())) continue;
    const key = getLocalDateKey(date);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const todayKey = getLocalDateKey(today);
  return WEEKDAY_LABELS.map((label, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    const dateKey = getLocalDateKey(date);
    return { dateKey, label, count: counts.get(dateKey) ?? 0, isToday: dateKey === todayKey };
  });
}

/* ------------------------------------------------------------------ */
/* Cloud sync                                                          */
/* ------------------------------------------------------------------ */

const CLOUD_PROGRESS_LIMIT = 700_000;

/** Keep the cloud progress document under the Firestore 1 MiB document limit. */
function fitProgressForCloud(state: ProgressState): ProgressState {
  if (JSON.stringify(state).length <= CLOUD_PROGRESS_LIMIT) return state;

  let next: ProgressState = { ...state, history: state.history.slice(-300) };
  if (JSON.stringify(next).length <= CLOUD_PROGRESS_LIMIT) return next;

  // Keep every snapshot that is still due, then the 150 most recent ones.
  const orderedKeys = Object.keys(next.snapshots).sort(
    (a, b) => (next.questions[b]?.lastAnsweredAt ?? 0) - (next.questions[a]?.lastAnsweredAt ?? 0)
  );
  const snapshots: Record<string, QuestionSnapshot> = {};
  let recentKept = 0;
  for (const key of orderedKeys) {
    if (next.questions[key]?.needsReview) {
      snapshots[key] = next.snapshots[key];
    } else if (recentKept < 150) {
      snapshots[key] = next.snapshots[key];
      recentKept += 1;
    }
  }
  return { ...next, snapshots };
}

function mergeProgressState(local: ProgressState, cloudRaw: unknown): ProgressState | null {
  if (!cloudRaw || typeof cloudRaw !== 'object') return null;
  const candidate = cloudRaw as Partial<ProgressState>;
  if (
    !candidate.xpByUnit &&
    !Array.isArray(candidate.history) &&
    !candidate.questions &&
    !candidate.snapshots
  ) {
    return null;
  }
  const cloud = normalizeState(cloudRaw);

  const xpByUnit: Record<string, number> = { ...cloud.xpByUnit };
  for (const [unit, xp] of Object.entries(local.xpByUnit)) {
    xpByUnit[unit] = Math.max(xpByUnit[unit] ?? 0, xp);
  }

  const historyById = new Map<string, AnswerHistoryEntry>();
  for (const entry of [...cloud.history, ...local.history]) {
    if (!historyById.has(entry.id)) historyById.set(entry.id, entry);
  }
  const history = Array.from(historyById.values())
    .sort((a, b) => a.timestamp - b.timestamp)
    .slice(-MAX_HISTORY);

  const questions: Record<string, QuestionProgress> = {};
  for (const key of new Set([...Object.keys(cloud.questions), ...Object.keys(local.questions)])) {
    const localQuestion = local.questions[key];
    const cloudQuestion = cloud.questions[key];
    if (!localQuestion) {
      questions[key] = cloudQuestion;
    } else if (!cloudQuestion) {
      questions[key] = localQuestion;
    } else {
      questions[key] =
        cloudQuestion.lastAnsweredAt > localQuestion.lastAnsweredAt ? cloudQuestion : localQuestion;
    }
  }

  return {
    xpByUnit,
    history,
    questions,
    snapshots: { ...cloud.snapshots, ...local.snapshots },
    updatedAt: Math.max(local.updatedAt, cloud.updatedAt),
  };
}

function hydrateProgressState(uid: string, merged: ProgressState): void {
  saveState(userKey(uid), merged, { sync: false, touch: false });
}

registerCloudStore<ProgressState>({
  kind: 'progress',
  readLocal: (uid) => getProgressSnapshot(uid),
  hydrate: hydrateProgressState,
  merge: mergeProgressState,
  isEmpty: (state) =>
    state.history.length === 0 &&
    Object.keys(state.xpByUnit).length === 0 &&
    Object.keys(state.questions).length === 0,
  prepareForCloud: fitProgressForCloud,
});
