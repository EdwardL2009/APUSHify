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

export function computeNextStreak(
  currentStreak: number = 0,
  lastStudyDate?: string,
  today: Date = new Date()
): { streak: number; lastStudyDate: string; changed: boolean } {
  const todayKey = getLocalDateKey(today);
  if (lastStudyDate === todayKey) {
    return { streak: Math.max(1, currentStreak), lastStudyDate: todayKey, changed: false };
  }

  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = getLocalDateKey(yesterday);

  if (lastStudyDate === yesterdayKey) {
    return { streak: currentStreak + 1, lastStudyDate: todayKey, changed: true };
  }

  return { streak: 1, lastStudyDate: todayKey, changed: true };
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
