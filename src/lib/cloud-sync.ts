import { useEffect } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from './firebase';

/**
 * Cloud sync for study data stored on this device.
 *
 * Each local store (progress, wallet, mastery, decks) registers here. When a
 * user signs in, the app loads the cloud copy, merges it with the local copy,
 * and pushes later changes back with a short delay.
 */

export type CloudStoreKind = 'progress' | 'wallet' | 'mastery' | 'decks';

export interface CloudStore<T> {
  kind: CloudStoreKind;
  readLocal(uid: string): T;
  hydrate(uid: string, merged: T): void;
  merge(local: T, cloud: unknown): T | null;
  isEmpty(state: T): boolean;
  prepareForCloud?(state: T): T;
}

const SAVE_DEBOUNCE_MS = 1200;

const stores = new Map<CloudStoreKind, CloudStore<any>>();

export function registerCloudStore<T>(store: CloudStore<T>): void {
  stores.set(store.kind, store as CloudStore<any>);
}

interface SyncRuntime {
  uid: string;
  ready: boolean;
  pending: Set<CloudStoreKind>;
  timers: Map<CloudStoreKind, ReturnType<typeof setTimeout>>;
  writes: Map<CloudStoreKind, Promise<void>>;
}

let runtime: SyncRuntime | null = null;
let generation = 0;

/**
 * Push one store to the cloud. Each write reads the cloud copy first and merges
 * it, so a change saved on another device is kept instead of overwritten.
 * Writes for the same store run one at a time.
 */
async function writeStore(rt: SyncRuntime, kind: CloudStoreKind): Promise<void> {
  const store = stores.get(kind);
  if (!store) return;

  const previous = rt.writes.get(kind) ?? Promise.resolve();
  const task = previous
    .catch(() => undefined)
    .then(async () => {
      if (runtime !== rt || !rt.ready) return;
      const docRef = doc(db, 'users', rt.uid, 'state', kind);

      try {
        const snap = await getDoc(docRef);
        if (runtime !== rt || !rt.ready) return;

        let local = store.readLocal(rt.uid);
        if (snap.exists()) {
          const remote = (snap.data() as { data?: unknown }).data;
          const merged = store.merge(local, remote);
          if (merged !== null && JSON.stringify(merged) !== JSON.stringify(local)) {
            store.hydrate(rt.uid, merged);
            local = merged;
          }
        }

        const payload = store.prepareForCloud ? store.prepareForCloud(local) : local;
        if (store.isEmpty(payload)) return;
        if (runtime !== rt || !rt.ready) return;

        await setDoc(docRef, {
          data: payload,
          updatedAt: Date.now(),
        });
      } catch (err) {
        console.warn(`Could not save ${kind} to the cloud.`, err);
      }
    });

  rt.writes.set(kind, task);
  try {
    await task;
  } finally {
    if (rt.writes.get(kind) === task) rt.writes.delete(kind);
  }
}

/** Queue a cloud write for one local store after its state changes. */
export function scheduleCloudSave(kind: CloudStoreKind, uid: string): void {
  const rt = runtime;
  if (!rt || rt.uid !== uid) return;

  if (!rt.ready) {
    rt.pending.add(kind);
    return;
  }

  const existing = rt.timers.get(kind);
  if (existing) clearTimeout(existing);
  rt.timers.set(
    kind,
    setTimeout(() => {
      rt.timers.delete(kind);
      void writeStore(rt, kind);
    }, SAVE_DEBOUNCE_MS)
  );
}

export function stopCloudSync(): void {
  generation += 1;
  if (!runtime) return;
  for (const timer of runtime.timers.values()) clearTimeout(timer);
  runtime = null;
}

/** Load cloud study data, merge it with local data, then push changes back. */
export async function startCloudSync(uid: string): Promise<void> {
  if (!uid) return;
  stopCloudSync();
  const myGeneration = generation;
  const rt: SyncRuntime = {
    uid,
    ready: false,
    pending: new Set(),
    timers: new Map(),
    writes: new Map(),
  };
  runtime = rt;

  await Promise.all(
    Array.from(stores.values()).map(async (store) => {
      try {
        const snap = await getDoc(doc(db, 'users', uid, 'state', store.kind));
        if (generation !== myGeneration || runtime !== rt) return;

        const raw = snap.exists() ? (snap.data() as { data?: unknown }).data : null;
        const local = store.readLocal(uid);
        let merged = local;
        let cloudValid = false;

        if (raw !== null && raw !== undefined) {
          const remote = store.merge(local, raw);
          if (remote !== null) {
            merged = remote;
            cloudValid = true;
          }
        }

        const localJson = JSON.stringify(local);
        const mergedJson = JSON.stringify(merged);
        if (mergedJson !== localJson) {
          store.hydrate(uid, merged);
        }

        const cloudJson = cloudValid ? JSON.stringify(raw) : null;
        const cloudMissing = raw === null || raw === undefined || !cloudValid;
        if (!store.isEmpty(merged) && (cloudMissing || cloudJson !== mergedJson)) {
          rt.pending.add(store.kind);
        }
      } catch (err) {
        console.warn(`Could not load ${store.kind} from the cloud.`, err);
      }
    })
  );

  if (generation !== myGeneration || runtime !== rt) return;
  rt.ready = true;
  const toPush = Array.from(rt.pending);
  rt.pending.clear();
  for (const kind of toPush) {
    void writeStore(rt, kind);
  }
}

/** Keep study data in sync with Firestore while a real user is signed in. */
export function useCloudSync(uid?: string | null): void {
  useEffect(() => {
    if (!uid) {
      stopCloudSync();
      return;
    }
    void startCloudSync(uid);
    return () => stopCloudSync();
  }, [uid]);
}
