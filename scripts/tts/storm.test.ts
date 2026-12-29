import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import sharp from 'sharp';
import { Mesh, Vector3 } from 'three';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { beforeAll, expect, test } from 'vite-plus/test';

import { STORM_SECTOR_ANGLE, STORM_SECTOR_FILL_OPACITY } from '../../src/shared/play/stormSector';
import { generateStorm, stormArt } from './storm';

let marker: Mesh, sector: Mesh, texture: Buffer;

beforeAll(async () => {
  const root = mkdtempSync(join(tmpdir(), 'storm-'));
  try {
    await generateStorm(root);
    const mesh = (name: string) => {
      const file = readFileSync(join(root, 'storm', name + '.obj'), 'utf8');
      const part = new OBJLoader().parse(file).children[0];
      if (!(part instanceof Mesh)) {
        throw new Error('Missing storm mesh');
      }
      return part;
    };
    marker = mesh('marker');
    sector = mesh('sector');
    texture = readFileSync(join(root, 'storm', 'marker.png'));
  } finally {
    rmSync(root, { force: true, recursive: true });
  }
});

test('one continuous fan spans exactly one sector and ends under the brass lip', () => {
  const pos = sector.geometry.getAttribute('position');
  expect(pos.count).toBe(3 * stormArt.segments);
  expect(stormArt.alpha).toBe(STORM_SECTOR_FILL_OPACITY);
  const chordMidpoint = stormArt.radius * Math.cos(STORM_SECTOR_ANGLE / (2 * stormArt.segments));
  expect(chordMidpoint).toBeGreaterThan(14.91);
  expect(stormArt.radius).toBeLessThan(15.04);
  for (let i = 0; i < pos.count; i++) {
    expect(sector.geometry.getAttribute('normal').getY(i)).toBeCloseTo(1);
    const x = -pos.getX(i) / 100;
    const z = pos.getZ(i) / 100;
    if (i % 3 === 0) {
      expect(Math.hypot(x, z)).toBe(0);
    } else {
      const edge = Math.floor(i / 3) + (i % 3 === 1 ? 1 : 0);
      expect(Math.atan2(-z, x)).toBeCloseTo((STORM_SECTOR_ANGLE * edge) / stormArt.segments, 6);
      expect(Math.hypot(x, z)).toBeCloseTo(stormArt.radius, 5);
    }
  }
});

test('the original storm print stays flat and its wind symbol matches the movable disc', async () => {
  const original = readFileSync(new URL('../../src/app/widgets/tabletop/assets/storm-marker.webp', import.meta.url));
  expect((await sharp(original).raw().toBuffer()).equals(await sharp(texture).raw().toBuffer())).toBe(true);
  const pos = marker.geometry.getAttribute('position');
  const uv = marker.geometry.getAttribute('uv');
  expect(pos.count).toBe(6);
  const corner = (i: number) => new Vector3(-pos.getX(i), pos.getY(i), pos.getZ(i)).multiplyScalar(0.01);
  const origin = corner(0);
  const across = corner(1).sub(origin);
  const up = corner(5).sub(origin);
  expect(across.dot(up)).toBeCloseTo(0, 5);
  expect(across.length() / up.length()).toBeCloseTo(1910 / 956, 5);
  for (let i = 0; i < pos.count; i++) {
    const expected = origin.clone().addScaledVector(across, uv.getX(i)).addScaledVector(up, uv.getY(i));
    expect(corner(i).distanceTo(expected)).toBeLessThan(0.00001);
    expect(marker.geometry.getAttribute('normal').getY(i)).toBeCloseTo(1);
  }
  const winds = origin.clone().addScaledVector(across, 0.845).addScaledVector(up, 0.279);
  expect(winds.dot(across.normalize())).toBeCloseTo(stormArt.tangent, 5);
  expect(winds.dot(up.normalize())).toBeCloseTo(stormArt.radial, 5);
});
