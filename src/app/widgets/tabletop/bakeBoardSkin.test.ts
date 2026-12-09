import { BufferGeometry } from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import { expect, test, vi } from 'vite-plus/test';

import { leaseBake } from './bakeBoardSkin';
import { compileTableMaterial, TABLE_COMPILE_WAIT_MS } from './tableMaterialCompilation';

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

test('a compile that never settles stops holding the queue after a while, so later materials still compile', async () => {
  vi.useFakeTimers();
  try {
    const stuck = {} as WebGPURenderer;
    const next = vi.fn(async () => {});
    const first = compileTableMaterial(stuck, () => new Promise(() => {}));
    const second = compileTableMaterial(stuck, next);
    await vi.advanceTimersByTimeAsync(TABLE_COMPILE_WAIT_MS - 1);
    expect(next).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await first;
    await second;
    expect(next).toHaveBeenCalledOnce();
  } finally {
    vi.useRealTimers();
  }
});

test('meshes asking for the same bake share it until the last lets go', () => {
  const geometry = new BufferGeometry();
  const source = { skin: 'fancy', geometry, board: null, map: null } as const;
  const first = leaseBake(renderer, source);
  const second = leaseBake(renderer, source);
  const other = leaseBake(renderer, { ...source, skin: 'gf9' });
  /* No frames run here, so every bake stops early; only who shares what matters. */
  for (const lease of [first, second, other]) {
    lease.baked.catch(() => {});
  }
  expect(second.baked).toBe(first.baked);
  expect(other.baked).not.toBe(first.baked);
  first.release();
  first.release();
  const third = leaseBake(renderer, source);
  third.baked.catch(() => {});
  expect(third.baked).toBe(first.baked);
  second.release();
  third.release();
  const fresh = leaseBake(renderer, source);
  fresh.baked.catch(() => {});
  expect(fresh.baked).not.toBe(first.baked);
  fresh.release();
  other.release();
});
