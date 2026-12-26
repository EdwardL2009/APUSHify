import { useEffect, useState } from 'react';

const CALM_KEY = 'calm_mode';
const CALM_EVENT = 'calm-mode-change';

const listeners = new Set<(calm: boolean) => void>();

function read(): boolean {
  try {
    return localStorage.getItem(CALM_KEY) === 'on';
  } catch {
    return false;
  }
}

export function setCalmMode(value: boolean) {
  try {
    localStorage.setItem(CALM_KEY, value ? 'on' : 'off');
  } catch {
    // Storage can be blocked; keep the in-memory listeners in sync anyway.
  }
  listeners.forEach((fn) => fn(value));
}

/** Calm mode hides the companion sprite and its motion for every screen. */
export function useCalmMode(): [boolean, (value: boolean) => void] {
  const [calm, setCalm] = useState<boolean>(read);

  useEffect(() => {
    const onChange = (value: boolean) => setCalm(value);
    listeners.add(onChange);

    const onStorage = () => setCalm(read());
    const onEvent = () => setCalm(read());
    window.addEventListener('storage', onStorage);
    window.addEventListener(CALM_EVENT, onEvent);

    return () => {
      listeners.delete(onChange);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(CALM_EVENT, onEvent);
    };
  }, []);

  const update = (value: boolean) => {
    setCalmMode(value);
    window.dispatchEvent(new Event(CALM_EVENT));
  };

  return [calm, update];
}

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function readPrefersReducedMotion(): boolean {
  try {
    return window.matchMedia(REDUCED_MOTION_QUERY).matches;
  } catch {
    return false;
  }
}

/** Tracks the system Reduce Motion setting live, including changes after load. */
export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(readPrefersReducedMotion);

  useEffect(() => {
    let query: MediaQueryList;
    try {
      query = window.matchMedia(REDUCED_MOTION_QUERY);
    } catch {
      return;
    }

    const onChange = () => setReduced(query.matches);
    onChange();
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

/** Motion should stop for Quiet mode and for the system Reduce Motion setting. */
export function useStillMotion(): boolean {
  const [calm] = useCalmMode();
  const reduced = usePrefersReducedMotion();
  return calm || reduced;
}
