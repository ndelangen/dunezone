import { arrakisBoard } from '@shared/boards/geometry';
import { SKIN_IMAGE_SIZE } from '@shared/boards/skins/skinBasics';
import { SRGBColorSpace } from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import { afterEach, expect, test, vi } from 'vite-plus/test';

import { leaseSkin, preloadSkins, skinImagePath } from './skinTextures';
import { compileTableMaterial } from './tableMaterialCompilation';

const drawn = vi.hoisted(() => ({ calls: 0, signals: [] as AbortSignal[], custom: [] as unknown[] }));
vi.mock('./drawSkinPixels', () => ({
  drawSkinPixels: (_outline: unknown, _skin: unknown, signal: AbortSignal) => {
    drawn.calls++;
    drawn.signals.push(signal);
    return new Promise(() => {});
  },
}));

vi.mock('./drawCustomSkinPixels', () => ({
  drawCustomSkinPixels: async (_outline: unknown, textures: unknown) => {
    drawn.custom.push(textures);
    return new Uint8Array(SKIN_IMAGE_SIZE * SKIN_IMAGE_SIZE * 4);
  },
}));

afterEach(() => {
  drawn.custom = [];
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

const texture = (name: string) => ({ url: `https://dune.zone/user-images/${name}.jpg` });
const CUSTOM = { sand: texture('sand'), rock: texture('rock'), stronghold: texture('stronghold') };

test('a custom skin image is named by the board outline and the skin look, apart from the built-in ones', () => {
  const board = arrakisBoard();
  const path = skinImagePath(board, CUSTOM);
  expect(path).toMatch(/^\/published\/custom-board-skins\/[0-9a-f]{64}\/skin\.jpg$/);
  /* Polar falls back to sand, so naming sand as polar is the same look. */
  expect(skinImagePath(board, { ...CUSTOM, polar: CUSTOM.sand })).toBe(path);
  expect(skinImagePath(board, { ...CUSTOM, rock: texture('other') })).not.toBe(path);
});

test('an unpublished custom skin is painted here from its images, as colours the paint reads as sRGB', async () => {
  const fetches = vi.fn(async (_path: string) => new Response(null, { status: 404 }));
  vi.stubGlobal('fetch', fetches);
  const board = arrakisBoard();
  const lease = leaseSkin(board, CUSTOM);
  expect(leaseSkin(structuredClone(board), { ...CUSTOM }).baked).toBe(lease.baked);
  const baked = await lease.baked;
  expect(fetches).toHaveBeenCalledExactlyOnceWith(skinImagePath(board, CUSTOM), expect.anything());
  expect(drawn.custom).toEqual([CUSTOM]);
  expect(baked.colour).toBe(true);
  expect(baked.texture.colorSpace).toBe(SRGBColorSpace);
  /* A built-in skin's image is numbers, not colours. */
  expect(leaseSkin(board, 'gf9').baked).not.toBe(lease.baked);
});

test('the skins a game offers are fetched ahead with the built-in ones, once each', () => {
  const fetches = vi.fn(async (_path: string) => new Response(null, { status: 404 }));
  vi.stubGlobal('fetch', fetches);
  /* A board of its own, so no earlier test has fetched its skins ahead. */
  const board = arrakisBoard();
  const key = Object.keys(board.properties)[0];
  board.properties[key] = { ...board.properties[key], type: 'polar' };
  preloadSkins(board, [CUSTOM]);
  preloadSkins(structuredClone(board), [CUSTOM]);
  expect(fetches.mock.calls.map(([path]) => path)).toEqual([
    skinImagePath(board, 'gf9'),
    skinImagePath(board, 'fancy'),
    skinImagePath(board, 'treachery'),
    skinImagePath(board, CUSTOM),
  ]);
});
