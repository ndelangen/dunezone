import { describe, expect, test, vi } from 'vite-plus/test';

import type { Release } from '../../src/shared/changelog/releases';
import { releaseCardPath } from '../../src/shared/changelog/releases';
import { handleChangelogImageRequest } from './changelog-preview';
import type { PublicCache } from './public-cache';

const RELEASE: Release = {
  date: '2026-12-09',
  title: 'Bug reports and a steadier board',
  changes: [{ kind: 'new', area: 'Play', text: 'Report a bug from the game menu.' }],
};

function memoryCache(): PublicCache & { lifetimes: string[] } {
  const stored = new Map<string, Response>();
  const lifetimes: string[] = [];
  return {
    release: 'test',
    lifetimes,
    storage: {
      match: async (key: RequestInfo | URL) => stored.get(String((key as Request).url))?.clone(),
      put: async (key: RequestInfo | URL, response: Response) => {
        lifetimes.push(response.headers.get('Cache-Control') ?? '');
        stored.set(String((key as Request).url), response.clone());
      },
      delete: async () => true,
    } as unknown as PublicCache['storage'],
  };
}

describe('the changelog card', () => {
  test('leaves other addresses alone', async () => {
    await expect(
      handleChangelogImageRequest(new Request('https://dune.zone/social/image.png'), {})
    ).resolves.toBeNull();
  });

  test('is kept briefly when the desert did not arrive, and for a day when it did', async () => {
    const renderer = vi.fn(async () => new Uint8Array([1, 2, 3]));
    const url = `https://dune.zone${releaseCardPath(RELEASE)}`;

    const bare = memoryCache();
    const missingDesert = { fetch: async () => new Response('gone', { status: 404 }) };
    const plain = await handleChangelogImageRequest(new Request(url), { ASSETS: missingDesert }, bare, renderer, [
      RELEASE,
    ]);
    expect(plain!.headers.get('X-Public-Fallback')).toBe('true');
    expect(bare.lifetimes).toEqual(['public, max-age=300']);
    expect(renderer).toHaveBeenLastCalledWith(RELEASE, null);

    const full = memoryCache();
    const desert = { fetch: async () => new Response(new Uint8Array([9])) };
    const drawn = await handleChangelogImageRequest(new Request(url), { ASSETS: desert }, full, renderer, [RELEASE]);
    expect(drawn!.headers.get('X-Public-Fallback')).toBe('false');
    expect(full.lifetimes).toEqual(['public, max-age=86400']);
  });

  test('gives up on a desert that stalls, and draws the plain card', async () => {
    vi.useFakeTimers();
    try {
      const renderer = vi.fn(async () => new Uint8Array([1]));
      const stalled = { fetch: () => new Promise<Response>(() => undefined) };
      const pending = handleChangelogImageRequest(
        new Request(`https://dune.zone${releaseCardPath(RELEASE)}`),
        { ASSETS: stalled },
        undefined,
        renderer,
        [RELEASE]
      );
      await vi.advanceTimersByTimeAsync(3000);
      const response = await pending;
      expect(response!.headers.get('X-Public-Fallback')).toBe('true');
      expect(renderer).toHaveBeenCalledWith(RELEASE, null);
    } finally {
      vi.useRealTimers();
    }
  });
});
