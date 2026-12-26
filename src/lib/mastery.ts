/**
 * Per-question mastery, level 0-5, kept on this device.
 *
 * A correct answer moves the level up by one. A wrong answer moves it down by
 * one. The level never passes 0 or 5. Nothing is sent to Firestore, so this
 * stays a local study aid until the backend decides to store it.
 */

export const MAX_MASTERY = 5;

const keyFor = (uid?: string | null) => `mastery_v1_${uid ?? 'local'}`;

export function questionKey(text: string, unit: string): string {
  const raw = `${unit}::${text}`;
  let hash = 5381;
  for (let i = 0; i < raw.length; i += 1) {
    hash = ((hash << 5) + hash + raw.charCodeAt(i)) | 0;
  }
  return `q${Math.abs(hash)}`;
}

function readAll(uid?: string | null): Record<string, number> {
  try {
    const raw = localStorage.getItem(keyFor(uid));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return typeof parsed === 'object' && parsed ? parsed : {};
  } catch {
    return {};
  }
}

export function getMastery(key: string, uid?: string | null): number {
  const all = readAll(uid);
  const value = all[key];
  return typeof value === 'number' ? Math.min(MAX_MASTERY, Math.max(0, value)) : 0;
}

export function applyAnswer(key: string, isCorrect: boolean, uid?: string | null): number {
  const all = readAll(uid);
  const current = typeof all[key] === 'number' ? all[key] : 0;
  const next = Math.min(MAX_MASTERY, Math.max(0, current + (isCorrect ? 1 : -1)));
  all[key] = next;
  try {
    localStorage.setItem(keyFor(uid), JSON.stringify(all));
  } catch {
    // Ignore storage limits.
  }
  return next;
}
