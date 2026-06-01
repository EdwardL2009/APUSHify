import { Preferences } from '@capacitor/preferences';

const memoryStore = new Map<string, string>();

export const persistence = {
  async set(key: string, value: any): Promise<void> {
    const valStr = JSON.stringify(value);
    try {
      await Preferences.set({
        key,
        value: valStr,
      });
    } catch (e) {
      console.warn(`persistence.set failed due to sandbox constraints for key "${key}". Saving in Memory...`, e);
      memoryStore.set(key, valStr);
    }
  },

  async get<T>(key: string): Promise<T | null> {
    let rawValue: string | null = null;
    try {
      const { value } = await Preferences.get({ key });
      rawValue = value;
    } catch (e) {
      console.warn(`persistence.get failed due to sandbox constraints for key "${key}". Retreiving from Memory...`, e);
      rawValue = memoryStore.get(key) || null;
    }

    if (!rawValue) return null;
    try {
      return JSON.parse(rawValue) as T;
    } catch (e) {
      console.error(`Error parsing persisted key ${key}:`, e);
      return null;
    }
  },

  async remove(key: string): Promise<void> {
    try {
      await Preferences.remove({ key });
    } catch (e) {
      console.warn(`persistence.remove failed for key "${key}".`, e);
      memoryStore.delete(key);
    }
  },

  async clear(): Promise<void> {
    try {
      await Preferences.clear();
    } catch (e) {
      console.warn('persistence.clear failed.', e);
      memoryStore.clear();
    }
  },
};

