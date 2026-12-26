import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { CATEGORIES, Category, Difficulty } from '../types';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const DAY_MS = 24 * 60 * 60 * 1000;
export const STREAK_FREEZE_COOLDOWN_DAYS = 7;

function parseDateKey(key?: string): Date | null {
  if (!key) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Whole days from one local date key to another, or null for a bad key. */
export function daysBetweenDateKeys(fromKey?: string, toKey?: string): number | null {
  const from = parseDateKey(fromKey);
  const to = parseDateKey(toKey);
  if (!from || !to) return null;
  const fromUtc = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const toUtc = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((toUtc - fromUtc) / DAY_MS);
}

export interface StreakFreezeStatus {
  available: boolean;
  daysUntil: number;
}

/** One streak freeze is ready again 7 days after it was last used. */
export function getStreakFreezeStatus(
  lastFreezeDate?: string,
  today: Date = new Date()
): StreakFreezeStatus {
  const days = daysBetweenDateKeys(lastFreezeDate, getLocalDateKey(today));
  if (days === null || days >= STREAK_FREEZE_COOLDOWN_DAYS) {
    return { available: true, daysUntil: 0 };
  }
  return { available: false, daysUntil: Math.max(0, STREAK_FREEZE_COOLDOWN_DAYS - days) };
}

export interface NextStreakResult {
  streak: number;
  lastStudyDate: string;
  changed: boolean;
  usedFreeze: boolean;
  streakFreezeDate?: string;
}

export function computeNextStreak(
  currentStreak: number = 0,
  lastStudyDate?: string,
  today: Date = new Date(),
  lastFreezeDate?: string
): NextStreakResult {
  const todayKey = getLocalDateKey(today);
  if (lastStudyDate === todayKey) {
    return {
      streak: Math.max(1, currentStreak),
      lastStudyDate: todayKey,
      changed: false,
      usedFreeze: false,
    };
  }

  const safeStreak = Math.max(0, Math.floor(currentStreak || 0));
  const gap = daysBetweenDateKeys(lastStudyDate, todayKey);

  if (gap === 1) {
    return {
      streak: safeStreak + 1,
      lastStudyDate: todayKey,
      changed: true,
      usedFreeze: false,
    };
  }

  // Exactly one missed day: a ready freeze keeps the streak alive.
  if (gap === 2 && safeStreak >= 1 && getStreakFreezeStatus(lastFreezeDate, today).available) {
    return {
      streak: safeStreak + 1,
      lastStudyDate: todayKey,
      changed: true,
      usedFreeze: true,
      streakFreezeDate: todayKey,
    };
  }

  return { streak: 1, lastStudyDate: todayKey, changed: true, usedFreeze: false };
}

export function normalizeUnit(raw: unknown): string {
  const match = String(raw ?? '').match(/[1-9]/);
  return match ? match[0] : '1';
}

export function normalizeCategory(raw: unknown): Category {
  const val = String(raw ?? '').trim().toLowerCase();
  if (val.includes('domestic')) return 'Domestic Policy';
  if (val.includes('foreign')) return 'Foreign Policy';
  if (val.includes('act') || val.includes('law') || val.includes('tariff')) return 'Acts';
  if (val.includes('court') || val.includes('case') || val.includes('v.')) return 'Supreme Court Cases';
  const exact = CATEGORIES.find((c) => c.toLowerCase() === val);
  return exact ?? 'Other';
}

export function normalizeDifficulty(raw: unknown): Difficulty {
  const val = String(raw ?? '').trim().toLowerCase();
  if (val.includes('challeng') || val.includes('hard') || val.includes('ap')) {
    return 'Challenging';
  }
  return 'Simple';
}

export async function compressAvatarFile(file: File, maxSize = 256): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const scale = Math.min(maxSize / img.width, maxSize / img.height, 1);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
