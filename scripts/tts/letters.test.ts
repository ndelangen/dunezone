import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { Box3, Raycaster, Vector3 } from 'three';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { expect, test } from 'vite-plus/test';

import { copperplate } from './letters';

test('compact Copperplate outlines keep the printed margin and the open centre of O', async () => {
  const root = mkdtempSync(join(tmpdir(), 'tts-letters-'));
  try {
    await copperplate(root);
    const s = readFileSync(join(root, '83.obj'), 'utf8');
    expect(s.length).toBeLessThan(140_000);
    expect(s.match(/^f /gm)!.length).toBeLessThan(3000);

    const o = new OBJLoader().parse(readFileSync(join(root, '79.obj'), 'utf8'));
    const bounds = new Box3().setFromObject(o);
    expect(bounds.min.x).toBeCloseTo(-86.1, 2);
    expect(bounds.max.x).toBeCloseTo(0.6, 2);
    const at = (x: number) => new Raycaster(new Vector3(x, 2, 0), new Vector3(0, -1, 0)).intersectObject(o)[0];
    expect(at(-87)).toBeUndefined();
    expect(at(-84)?.uv?.x).toBe(0.75);
    expect(at(-74)?.uv?.x).toBe(0.25);
    expect(at(-64)?.uv?.x).toBe(0.75);
    expect(at(-42)).toBeUndefined();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
