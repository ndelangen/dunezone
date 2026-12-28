import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import sharp from 'sharp';
import { Box3, Raycaster, Vector3 } from 'three';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { expect, test } from 'vite-plus/test';

import { generateWells } from './wells';

test('a card lies in the recess with its face clear of the bed and its title clear of the lip', async () => {
  const root = mkdtempSync(join(tmpdir(), 'tts-wells-'));
  try {
    await generateWells(root);
    const tray = new OBJLoader().parse(readFileSync(join(root, 'wells/tray.obj'), 'utf8'));
    tray.scale.setScalar(0.01);
    const bounds = new Box3().setFromObject(tray);
    expect(17.52 + bounds.min.x).toBeGreaterThan(15.65); // storm rail
    expect(bounds.max.x - bounds.min.x).toBeLessThan(2.4);
    expect(bounds.max.z - bounds.min.z).toBeLessThan(4.5);
    const hit = (x: number, z: number) => {
      const ray = new Raycaster(new Vector3(x, 1, z), new Vector3(0, -1, 0));
      return ray.intersectObject(tray)[0]!;
    };
    const bed = hit(0, 0).point.y;
    expect(bed).toBeGreaterThan(0);
    expect(bed).toBeLessThan(0.0272);
    for (const x of [-0.9, 0.9]) {
      for (const z of [-1.26, 1.26]) {
        expect(hit(x, z).point.y).toBeCloseTo(bed);
      }
    }
    expect(hit(1.02, 0).point.y).toBeGreaterThan(bed);
    const plate = hit(0, -1.95).point.y;
    expect(plate).toBeGreaterThan(bed);
    expect(plate).toBeLessThan(0.03);
    // Both textures leave the recess dark. Only the lot lights the second band.
    const swatch = async (name: string) => {
      const { data, info } = await sharp(join(root, 'wells', name + '.png'))
        .raw()
        .toBuffer({ resolveWithObject: true });
      return (x: number) => data[Math.floor(hit(x, 0).uv!.x * info.width) * info.channels]!;
    };
    const regular = await swatch('tray');
    const lot = await swatch('lot');
    expect(lot(0)).toEqual(regular(0));
    expect(lot(1.02)).toBeGreaterThan(regular(1.02));
    expect(lot(1.05)).toBeGreaterThan(regular(1.05));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
