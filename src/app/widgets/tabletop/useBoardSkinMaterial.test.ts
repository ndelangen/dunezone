import { arrakisBoard } from '@shared/boards/geometry';
import { BufferGeometry, Camera, Scene } from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import { afterEach, expect, test, vi } from 'vite-plus/test';

import { prepareLook } from './useBoardSkinMaterial';

const drawn = vi.hoisted(() => ({ signals: [] as AbortSignal[] }));
vi.mock('./drawSkinPixels', () => ({
  drawSkinPixels: (_outline: unknown, _skin: unknown, signal: AbortSignal) => {
    drawn.signals.push(signal);
    return new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
  },
}));

afterEach(() => {
  vi.unstubAllGlobals();
  drawn.signals = [];
});

test('a look replaced while its skin loads stops drawing that skin at once', async () => {
  vi.stubGlobal('fetch', async () => new Response(null, { status: 404 }));
  const renderer = { compileAsync: () => Promise.resolve() } as unknown as WebGPURenderer;
  const geometry = new BufferGeometry();
  const paint = { geometry, board: arrakisBoard(), map: null, vertexColors: false, polygonOffset: false };
  const controller = new AbortController();
  const prepared = prepareLook(
    { renderer, scene: new Scene(), camera: new Camera() },
    { skin: 'gf9', planet: true },
    paint,
    controller.signal
  );
  await vi.waitFor(() => expect(drawn.signals).toHaveLength(1));
  controller.abort();
  await expect(prepared).rejects.toBeDefined();
  expect(drawn.signals[0].aborted).toBe(true);
}, 30_000);
