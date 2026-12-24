import { arrakisBoard } from '@shared/boards/geometry';
import type { WebGPURenderer } from 'three/webgpu';
import { afterEach, expect, test, vi } from 'vite-plus/test';

import { leaseSkin, skinImagePath } from './skinTextures';
import { compileTableMaterial } from './tableMaterialCompilation';

const drawn = vi.hoisted(() => ({ calls: 0, signals: [] as AbortSignal[] }));
vi.mock('./drawSkinPixels', () => ({
  drawSkinPixels: (_outline: unknown, _skin: unknown, signal: AbortSignal) => {
    drawn.calls++;
    drawn.signals.push(signal);
    return new Promise(() => {});
  },
}));

afterEach(() => {
  vi.unstubAllGlobals();
  drawn.calls = 0;
  drawn.signals = [];
});

const renderer = {} as WebGPURenderer;

test('a material waits for the current compile on its renderer and runs even when that compile fails', async () => {
  const { promise, reject } = Promise.withResolvers<void>();
  const failure = new Error('shader did not compile');
  const next = vi.fn(async () => {});
  const independent = vi.fn(async () => {});
  const first = compileTableMaterial(renderer, () => promise);
  const second = compileTableMaterial(renderer, next);
  const firstResult = expect(first).rejects.toBe(failure);
  await compileTableMaterial({} as WebGPURenderer, independent);
  expect(independent).toHaveBeenCalledOnce();
  expect(next).not.toHaveBeenCalled();
  reject(failure);
  await firstResult;
  await second;
  expect(next).toHaveBeenCalledOnce();
});

test('a skin image is named by the board outline, so renaming a territory keeps it', () => {
  const board = arrakisBoard();
  const renamed = structuredClone(board);
  const key = Object.keys(renamed.properties)[0];
  renamed.properties[key] = { ...renamed.properties[key], name: 'Renamed flats' };
  expect(skinImagePath(renamed, 'fancy')).toBe(skinImagePath(board, 'fancy'));
  expect(skinImagePath(board, 'fancy')).toMatch(/^\/published\/board-skins\/[0-9a-f]{64}\.fancy\/skin\.jpg$/);
  expect(skinImagePath(board, 'gf9')).not.toBe(skinImagePath(board, 'fancy'));
});

test('meshes asking for one skin share it until the last lets go, and an unpublished skin is drawn here', async () => {
  const fetches = vi.fn(async () => new Response(null, { status: 404 }));
  vi.stubGlobal('fetch', fetches);
  const board = arrakisBoard();
  const first = leaseSkin(board, 'fancy');
  const second = leaseSkin(structuredClone(board), 'fancy');
  const other = leaseSkin(board, 'gf9');
  expect(second.baked).toBe(first.baked);
  expect(other.baked).not.toBe(first.baked);
  await vi.waitFor(() => expect(drawn.calls).toBe(2));
  expect(fetches).toHaveBeenCalledTimes(2);

  first.release();
  first.release();
  const third = leaseSkin(board, 'fancy');
  expect(third.baked).toBe(first.baked);
  /* A shared hold, as a blend takes on the look it fades from, keeps the texture past the hold it came from. */
  const shared = second.share();
  second.release();
  third.release();
  expect(drawn.signals[0].aborted).toBe(false);
  /* Once nobody holds a skin, its drawing stops. */
  shared.release();
  expect(drawn.signals[0].aborted).toBe(true);
  other.release();
  expect(drawn.signals[1].aborted).toBe(true);
});
