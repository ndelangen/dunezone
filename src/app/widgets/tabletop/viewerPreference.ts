import { useSyncExternalStore } from 'react';

/*
 * What this viewer picks for their own table, kept per browser and never sent to the game.
 * Each preference reads storage once, stays right for the page view even when storage refuses writes, and follows other tabs.
 */
type ViewerPreference = Readonly<{
  min: number;
  max: number;
  /** The current choice, for code outside React such as a frame loop. */
  read: () => number;
  set: (next: number) => void;
  /** Like set, but storage is written once the changes pause, for a gesture that sends many values a second. */
  setSoon: (next: number) => void;
  use: () => number;
}>;

/** A choice this viewer makes, kept per browser as text and never sent to the game. */
type ViewerChoice<T> = Readonly<{
  /** The current choice, for code outside React such as a frame loop. */
  read: () => T;
  set: (next: T) => void;
  setSoon: (next: T) => void;
  use: () => T;
}>;

/* How long a gesture's last value waits before it reaches storage. */
const SOON_WRITE_MS = 200;

export function viewerChoice<T>(
  storageKey: string,
  codec: Readonly<{ parse: (stored: string | null) => T; serialize: (value: T) => string; fallback: T }>
): ViewerChoice<T> {
  const { parse, serialize, fallback } = codec;
  const listeners = new Set<() => void>();
  let value: T | undefined;

  function readStored(): T {
    try {
      return parse(localStorage.getItem(storageKey));
    } catch {
      return fallback;
    }
  }

  /* Once anything reads the preference it follows other tabs for good, so a frame loop reading it with no slider open stays right. */
  let following = false;
  function follow(): void {
    if (!following && typeof window !== 'undefined') {
      window.addEventListener('storage', relayStorage);
      following = true;
    }
  }

  function read(): T {
    follow();
    value ??= readStored();
    return value;
  }

  function notify(): void {
    for (const listener of listeners) {
      listener();
    }
  }

  function write(next: T): void {
    try {
      localStorage.setItem(storageKey, serialize(next));
    } catch {
      // Storage may be unavailable (private mode); the value in memory keeps this page view right.
    }
  }

  let pendingWrite: ReturnType<typeof setTimeout> | undefined;
  function set(next: T): void {
    clearTimeout(pendingWrite);
    value = next;
    write(next);
    notify();
  }

  /* Every other tab re-reads on each write, so a wheel or drag gesture writes once it pauses, while this page follows every step. */
  function setSoon(next: T): void {
    clearTimeout(pendingWrite);
    value = next;
    pendingWrite = setTimeout(() => write(next), SOON_WRITE_MS);
    notify();
  }

  // Another tab changing the preference reaches this one through the storage event.
  function relayStorage(event: StorageEvent): void {
    if (event.key !== null && event.key !== storageKey) {
      return;
    }
    value = readStored();
    notify();
  }

  function subscribe(listener: () => void): () => void {
    follow();
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  const use = () => useSyncExternalStore(subscribe, read, () => fallback);
  return { read, set, setSoon, use };
}

/** A number this viewer picks on a slider, clamped to its bounds. */
export function viewerPreference(
  storageKey: string,
  bounds: Readonly<{ min: number; max: number; fallback: number }>
): ViewerPreference {
  const { min, max, fallback } = bounds;
  const clamp = (next: number) => Math.min(max, Math.max(min, next));
  const choice = viewerChoice(storageKey, {
    parse: (stored) => {
      const number = Number(stored);
      return number > 0 ? clamp(number) : fallback;
    },
    serialize: String,
    fallback,
  });
  return {
    min,
    max,
    read: choice.read,
    set: (next) => choice.set(clamp(next)),
    setSoon: (next) => choice.setSoon(clamp(next)),
    use: choice.use,
  };
}
