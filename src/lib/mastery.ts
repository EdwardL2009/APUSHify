import { registerCloudStore, scheduleCloudSave } from './cloud-sync';

/**
 * Per-question mastery, level 0-5, kept on this device and synced to the cloud.
 *
 * A correct answer moves the level up by one. A wrong answer moves it down by
 * one. The level never passes 0 or 5.
 */

export const MAX_MASTERY = 5;

type MasteryMap = Record<string, number>;

const keyFor = (uid?: string | null) => `mastery_v1_${uid ?? 'local'}`;
const userKey = (uid?: string | null) => uid || 'local';

export function questionKey(text: string, unit: string): string {
  const raw = `${unit}::${text}`;
  let hash = 5381;
  for (let i = 0; i < raw.length; i += 1) {
    hash = ((hash << 5) + hash + raw.charCodeAt(i)) | 0;
  }
  return `q${Math.abs(hash)}`;
}

function clampLevel(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(MAX_MASTERY, Math.max(0, Math.floor(value)))
    : 0;
}

function normalizeMap(raw: unknown): MasteryMap {
  const out: MasteryMap = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof value === 'number' && Number.isFinite(value)) out[key] = clampLevel(value);
  }
  return out;
}

function readAll(uid?: string | null): MasteryMap {
  try {
    const raw = localStorage.getItem(keyFor(uid));
    if (!raw) return {};
    return normalizeMap(JSON.parse(raw));
  } catch {
    return {};
  }
}

function writeAll(uid: string, map: MasteryMap): void {
  try {
    localStorage.setItem(keyFor(uid), JSON.stringify(map));
  } catch {
    // Ignore storage limits.
  }
}

export function getMastery(key: string, uid?: string | null): number {
  const all = readAll(uid);
  const value = all[key];
  return typeof value === 'number' ? clampLevel(value) : 0;
}

export function applyAnswer(key: string, isCorrect: boolean, uid?: string | null): number {
  const all = readAll(uid);
  const current = typeof all[key] === 'number' ? all[key] : 0;
  const next = Math.min(MAX_MASTERY, Math.max(0, current + (isCorrect ? 1 : -1)));
  all[key] = next;
  writeAll(userKey(uid), all);
  scheduleCloudSave('mastery', userKey(uid));
  return next;
}

registerCloudStore<MasteryMap>({
  kind: 'mastery',
  readLocal: (uid) => readAll(uid),
  hydrate: (uid, merged) => writeAll(uid, merged),
  merge: (local, cloud) => {
    if (!cloud || typeof cloud !== 'object' || Array.isArray(cloud)) return null;
    const merged = normalizeMap(cloud);
    for (const [key, value] of Object.entries(local)) {
      merged[key] = Math.max(merged[key] ?? 0, clampLevel(value));
    }
    return merged;
  },
  isEmpty: (map) => Object.keys(map).length === 0,
});
