import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import sharp from 'sharp';
import { Mesh, Vector3 } from 'three';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { beforeAll, expect, test } from 'vite-plus/test';

import { generateBidDial, pointer, timerArcs } from './bidDial';
import { stationDistance } from './rim';

const timerParts = timerArcs.map((degrees, i) => ({ part: 'timer' + (i + 1), degrees }));
const parts = ['case', 'hand', 'high', 'warning', ...timerParts.map(({ part }) => part)];
const meshes = new Map<string, Mesh>();
let paletteWidth: number;
let palette: Buffer;

function metalAt(u: number) {
  return palette.readUIntBE(3 * Math.floor(u * paletteWidth), 3);
}

beforeAll(async () => {
  const root = mkdtempSync(join(tmpdir(), 'tts-bid-dial-'));
  try {
    await generateBidDial(root);
    const dir = join(root, 'bidder');
    const texture = await sharp(join(dir, 'metal.png')).raw().toBuffer({ resolveWithObject: true });
    paletteWidth = texture.info.width;
    palette = texture.data;
    if (texture.info.height !== 64 || texture.data.length === 0) {
      throw new Error('Missing metal swatches');
    }
    for (const part of parts) {
      const source = readFileSync(join(dir, part + '.obj'), 'utf8');
      const [model] = new OBJLoader().parse(source).children;
      if (!(model instanceof Mesh)) {
        throw new Error('Missing dial mesh ' + part);
      }
      meshes.set(part, model);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('both hands tuck under the bezel and carry the lower brass band through the joint', () => {
  function bounds(part: string) {
    const geometry = meshes.get(part)!.geometry;
    const positions = geometry.getAttribute('position');
    const uv = geometry.getAttribute('uv');
    const band = new Set<number>();
    const radii = [];
    const heights = [];
    const shoulder = [];
    for (let i = 0; i < positions.count; i++) {
      radii.push(Math.hypot(positions.getX(i), positions.getZ(i)));
      heights.push(positions.getY(i));
      const lowerLip = Math.abs(radii[i]! - 407) < 0.001 && heights[i]! < -10;
      if (lowerLip && metalAt(uv.getX(i)) === 0xd6_b2_74) {
        band.add(heights[i]!);
      }
      if (radii[i]! < 400) {
        shoulder.push(positions.getY(i));
      }
    }
    return {
      band,
      inner: Math.min(...radii),
      outer: Math.max(...radii),
      shoulder: Math.min(...shoulder),
      bottom: Math.min(...heights),
      top: Math.max(...heights),
    };
  }
  const body = bounds('case');
  expect(body).toMatchObject({ bottom: -32, top: 11 });
  expect(body.outer).toBeCloseTo(407);
  expect(body.band).toEqual(new Set([-19, -22]));
  const clock = bounds('hand');
  const leader = bounds('high');
  for (const hand of [clock, leader]) {
    expect(hand.inner).toBeCloseTo(398);
    expect(hand.inner).toBeLessThan(body.outer);
    expect(hand.shoulder).toBeCloseTo(-100 * pointer.depth);
    expect(hand.shoulder).toBeGreaterThan(body.bottom);
    expect(hand.band).toEqual(body.band);
    expect(hand.top).toBeLessThan(2);
  }
  expect(clock.top).toBeLessThan(leader.top - 1.2);
  const gap = stationDistance - 130 - clock.outer;
  expect(gap).toBeCloseTo((stationDistance - 130 - body.outer) * 0.1);
  expect(clock.bottom).toBeLessThan(clock.shoulder - 170);
  expect(318 + clock.bottom).toBeGreaterThan(89);
  expect(leader.outer).toBeCloseTo(858);
});

test('the red warning covers the upper lip, bevel and vertical side of the case', () => {
  const mesh = meshes.get('warning')!.geometry;
  const position = mesh.getAttribute('position');
  const uv = mesh.getAttribute('uv');
  const profile = new Map<number, Set<number>>();
  const colors = new Set<number>();
  for (let i = 0; i < position.count; i++) {
    const radius = Number(Math.hypot(position.getX(i), position.getZ(i)).toFixed(1));
    const height = Number(position.getY(i).toFixed(1));
    if (!profile.has(height)) {
      profile.set(height, new Set());
    }
    profile.get(height)!.add(radius);
    colors.add(metalAt(uv.getX(i)));
  }
  expect(profile.get(11.6)).toEqual(new Set([396, 397, 400.2]));
  expect(profile.get(5.2)).toEqual(new Set([407.6]));
  expect(profile.get(0)).toEqual(new Set([406.5, 407.6]));
  expect(Math.min(...profile.keys())).toBe(0);
  expect(colors).toEqual(new Set([0xff_34_2b, 0xff_84_63]));
});

test.each(timerParts)('$part ends at half of its $degrees degree span on either side of +Z', ({ part, degrees }) => {
  const mesh = meshes.get(part)!.geometry;
  const position = mesh.getAttribute('position');
  const uv = mesh.getAttribute('uv');
  const ends = [new Set<string>(), new Set<string>()] as const;
  const topColors = new Set<number>();
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const angle = (Math.atan2(x, z) * 180) / Math.PI;
    const y = position.getY(i);
    if (Math.abs(angle) > degrees / 2 + 0.00001) {
      throw new Error('Timer segment extends past its end cap');
    }
    if (Math.abs(Math.abs(angle) - degrees / 2) < 0.00001) {
      ends[angle < 0 ? 0 : 1].add(Math.hypot(x, z).toFixed(2) + ',' + y.toFixed(2));
    }
    if (y === 16.5) {
      topColors.add(metalAt(uv.getX(i)));
    }
  }
  const cap = new Set([
    '358.00,9.55',
    '358.00,14.50',
    '359.50,16.50',
    '361.00,16.50',
    '371.00,16.50',
    '373.00,14.50',
    '373.00,9.55',
    '365.50,13.00',
  ]);
  expect(ends[0]).toEqual(cap);
  expect(ends[1]).toEqual(cap);
  expect(topColors.has(0xff_ce_69)).toBe(true);
  expect(topColors.has(0xff_e5_a1)).toBe(true);
});

function recordTriangleEdges(edges: Set<string>, [a, b, c]: [Vector3, Vector3, Vector3]) {
  for (const [from, to] of [
    [a, b],
    [b, c],
    [c, a],
  ] as const) {
    const edge = from.toArray().join(',') + '>' + to.toArray().join(',');
    if (edges.has(edge)) {
      throw new Error('Repeated directed edge ' + edge);
    }
    edges.add(edge);
  }
}

function checkMetal(uv: ReturnType<Mesh['geometry']['getAttribute']>, i: number) {
  const u = uv.getX(i);
  if (!(u > 0 && u < 1 && uv.getY(i) === 0.5)) {
    throw new Error('Invalid metal UV at vertex ' + i);
  }
  if (Math.abs(((u * paletteWidth) % 64) - 32) > 0.001) {
    throw new Error('Off-centre metal sample');
  }
  for (const j of [i + 1, i + 2]) {
    if (uv.getX(j) !== u || uv.getY(j) !== 0.5) {
      throw new Error('Mixed metals at vertex ' + i);
    }
  }
}

test.each(parts)('%s has a closed surface with outward winding and valid metal samples', (part) => {
  const geometry = meshes.get(part)!.geometry;
  const positions = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  const edges = new Set<string>();
  let volume = 0;
  for (let i = 0; i < positions.count; i += 3) {
    const a = new Vector3().fromBufferAttribute(positions, i);
    const b = new Vector3().fromBufferAttribute(positions, i + 1);
    const c = new Vector3().fromBufferAttribute(positions, i + 2);
    const normal = b.clone().sub(a).cross(c.clone().sub(a));
    if (!(normal.lengthSq() > 0)) {
      throw new Error('Degenerate dial triangle at vertex ' + i);
    }
    volume += a.dot(normal) / 6;
    recordTriangleEdges(edges, [a, b, c]);
    checkMetal(uv, i);
  }
  expect(volume).toBeGreaterThan(0);
  for (const edge of edges) {
    if (!edges.has(edge.split('>').reverse().join('>'))) {
      throw new Error('Open edge ' + edge);
    }
  }
});
