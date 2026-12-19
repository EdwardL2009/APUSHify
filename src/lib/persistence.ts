import { Preferences } from '@capacitor/preferences';

const memoryStore = new Map<string, string>();

export const persistence = {
  async set(key: string, value: unknown): Promise<void> {
    const valStr = JSON.stringify(value);
    try {
      await Preferences.set({ key, value: valStr });
    } catch {
      memoryStore.set(key, valStr);
    }
  },

  async get<T>(key: string): Promise<T | null> {
    let rawValue: string | null = null;
    try {
      const { value } = await Preferences.get({ key });
      rawValue = value;
    } catch {
      rawValue = memoryStore.get(key) ?? null;
    }

    if (!rawValue) return null;
    try {
      return JSON.parse(rawValue) as T;
    } catch {
      return null;
    }
  },

  async remove(key: string): Promise<void> {
    try {
      await Preferences.remove({ key });
    } catch {
      memoryStore.delete(key);
    }
  },
};
