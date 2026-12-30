import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { Mesh } from 'three';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { expect, test } from 'vite-plus/test';

import { emptyLeader } from './emptyLeader';

test('the empty leader artwork fits the well and reads upright after the reveal', async () => {
  const root = mkdtempSync(join(tmpdir(), 'tts-leader-'));
  try {
    expect(await emptyLeader(root)).toBe(2);
    for (const [file, height] of [
      ['cheap-hero', 0.09],
      ['no-leader', 0.104],
    ] as const) {
      const obj = new OBJLoader().parse(readFileSync(join(root, file + '.obj'), 'utf8')).children[0] as Mesh;
      const pos = obj.geometry.getAttribute('position');
      const normal = obj.geometry.getAttribute('normal');
      const front = new Set<string>();
      const back = new Set<string>();
      let radius = 0;
      let error = 0;
      for (let i = 0; i < pos.count; i++) {
        const side = Math.sign(pos.getY(i));
        const x = pos.getX(i) * side;
        const z = pos.getZ(i);
        (side > 0 ? front : back).add([x, z].join(','));
        error = Math.max(error, Math.abs(pos.getY(i) - side * height), Math.abs(normal.getY(i) - side));
        radius = Math.max(radius, Math.hypot(x + 0.880996, z + 0.635294));
      }
      expect(front.size).toBeGreaterThan(100);
      expect(front).toEqual(back);
      expect(error).toBeLessThan(0.00001);
      if (file === 'cheap-hero') {
        expect(radius).toBeCloseTo((30.24 * 4.5) / 170, 5);
      } else {
        expect(radius).toBeLessThan(0.4);
      }
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
