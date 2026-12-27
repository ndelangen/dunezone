import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import {
  RELOAD_GUARD_MS,
  RELOAD_KEY,
  installStaleBundleReload,
  reloadForStaleBundle,
  staleBundleReloadOutcome,
} from './staleBundleReload';

function memoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    get length() {
      return values.size;
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => void values.delete(key),
    setItem: (key, value) => void values.set(key, value),
  };
}

let reload: ReturnType<typeof vi.fn>;
let storage: Storage;

beforeEach(() => {
  reload = vi.fn();
  storage = memoryStorage();
  vi.stubGlobal('window', { location: { reload } });
  vi.stubGlobal('navigator', { onLine: true });
  vi.stubGlobal('sessionStorage', storage);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('reloading for a stale bundle', () => {
  it('reloads a tab that has not reloaded for this yet, and remembers when', () => {
    expect(reloadForStaleBundle(1_000_000)).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(storage.getItem(RELOAD_KEY)).toBe('1000000');
  });

  it('counts as reloading only after asking to, and only for the guard window', async () => {
    vi.resetModules();
    const fresh = await import('./staleBundleReload');
    vi.stubGlobal('navigator', { onLine: false });
    fresh.reloadForStaleBundle(1_000_000);
    expect(fresh.isReloadingForStaleBundle(1_000_000)).toBe(false);
    vi.stubGlobal('navigator', { onLine: true });
    fresh.reloadForStaleBundle(1_000_000);
    expect(fresh.isReloadingForStaleBundle(1_000_000)).toBe(true);
    expect(fresh.isReloadingForStaleBundle(1_000_000 + RELOAD_GUARD_MS)).toBe(false);
  });

  it('remembers which way the last reload went, for error monitoring', async () => {
    vi.resetModules();
    const fresh = await import('./staleBundleReload');
    expect(fresh.staleBundleReloadOutcome()).toBe('none');
    fresh.reloadForStaleBundle(1_000_000);
    expect(fresh.staleBundleReloadOutcome()).toBe('reloaded');
    fresh.reloadForStaleBundle(1_000_001);
    expect(fresh.staleBundleReloadOutcome()).toBe('guarded');
    fresh.reloadForStaleBundle(1_000_000 + RELOAD_GUARD_MS);
    expect(fresh.staleBundleReloadOutcome()).toBe('repeated');
    vi.stubGlobal('navigator', { onLine: false });
    fresh.reloadForStaleBundle(2_000_000);
    expect(fresh.staleBundleReloadOutcome()).toBe('offline');
    vi.stubGlobal('navigator', { onLine: true });
  });

  it('stops counting as reloading once a later reload is refused', async () => {
    vi.resetModules();
    const fresh = await import('./staleBundleReload');
    expect(fresh.reloadForStaleBundle(1_000_000)).toBe(true);
    expect(fresh.reloadForStaleBundle(1_000_001)).toBe(false);
    expect(fresh.isReloadingForStaleBundle(1_000_001)).toBe(false);
  });

  it('does not count a reload that repeats a recent one, since the first did not help', async () => {
    vi.resetModules();
    const fresh = await import('./staleBundleReload');
    storage.setItem(RELOAD_KEY, String(1_000_000));
    const later = 1_000_000 + RELOAD_GUARD_MS + 1;
    expect(fresh.reloadForStaleBundle(later)).toBe(true);
    expect(fresh.isReloadingForStaleBundle(later)).toBe(false);
    const muchLater = 1_000_000 + fresh.REPEAT_RELOAD_MS;
    expect(fresh.reloadForStaleBundle(muchLater)).toBe(true);
    expect(fresh.isReloadingForStaleBundle(muchLater)).toBe(false);
    const afterQuiet = muchLater + fresh.REPEAT_RELOAD_MS;
    expect(fresh.reloadForStaleBundle(afterQuiet)).toBe(true);
    expect(fresh.isReloadingForStaleBundle(afterQuiet)).toBe(true);
  });

  it('refuses a second reload inside the guard window, so a chunk that stays missing cannot loop', () => {
    reloadForStaleBundle(1_000_000);
    expect(reloadForStaleBundle(1_000_000 + RELOAD_GUARD_MS - 1)).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('reloads again for a later deploy once the window has passed', () => {
    reloadForStaleBundle(1_000_000);
    expect(reloadForStaleBundle(1_000_000 + RELOAD_GUARD_MS)).toBe(true);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it('does not reload where the guard cannot be stored', () => {
    vi.stubGlobal('sessionStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
    });
    expect(reloadForStaleBundle()).toBe(false);
    expect(reload).not.toHaveBeenCalled();
    expect(staleBundleReloadOutcome()).toBe('no-storage');
  });

  it('does not reload while offline, where the failure is the network rather than the deploy', () => {
    vi.stubGlobal('navigator', { onLine: false });
    expect(reloadForStaleBundle()).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });

  it("reloads on Vite's chunk-load failure event without canceling it", () => {
    const target = new EventTarget();
    installStaleBundleReload(target);
    const event = new Event('vite:preloadError', { cancelable: true });
    target.dispatchEvent(event);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(false);
  });
  it('leaves the page alone when error monitoring fails to load, since the page works without it', () => {
    const target = new EventTarget();
    installStaleBundleReload(target);
    for (const file of ['sentry-CyGRgiT8.js', 'release-B1x_9-a2.js']) {
      const event = Object.assign(new Event('vite:preloadError', { cancelable: true }), {
        payload: new TypeError(`Failed to fetch dynamically imported module: https://dune.zone/public/${file}`),
      });
      target.dispatchEvent(event);
    }
    expect(reload).not.toHaveBeenCalled();
  });
  it('still reloads for any other missing chunk', () => {
    const target = new EventTarget();
    installStaleBundleReload(target);
    const event = Object.assign(new Event('vite:preloadError', { cancelable: true }), {
      payload: new TypeError(
        'Failed to fetch dynamically imported module: https://dune.zone/public/HostedTable-Ab12.js'
      ),
    });
    target.dispatchEvent(event);
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
