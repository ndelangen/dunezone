import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import sharp from 'sharp';
import { Mesh, Vector3 } from 'three';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { assert, beforeAll, expect, test } from 'vite-plus/test';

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
    assert.equal(texture.info.height, 64);
    assert.isAbove(texture.data.length, 0);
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

function dialVertices(part: string) {
  const geometry = meshes.get(part)!.geometry;
  const positions = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  return Array.from({ length: positions.count }, (_, i) => {
    const x = positions.getX(i);
    const z = positions.getZ(i);
    return {
      radius: Math.hypot(x, z),
      height: positions.getY(i),
      angle: (Math.atan2(x, z) * 180) / Math.PI,
      color: metalAt(uv.getX(i)),
    };
  });
}

function bounds(part: string) {
  const vertices = dialVertices(part);
  const radii = vertices.map((v) => v.radius);
  const heights = vertices.map((v) => v.height);
  const lowerLip = vertices.filter((v) => Math.abs(v.radius - 407) < 0.001 && v.height < -10);
  const band = lowerLip.filter((v) => v.color === 0xd6_b2_74);
  const shoulder = vertices.filter((v) => v.radius < 400);
  return {
    band: new Set(band.map((v) => v.height)),
    inner: Math.min(...radii),
    outer: Math.max(...radii),
    shoulder: Math.min(...shoulder.map((v) => v.height)),
    bottom: Math.min(...heights),
    top: Math.max(...heights),
  };
}

test('both hands tuck under the bezel and carry the lower brass band through the joint', () => {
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
  const vertices = dialVertices(part);
  const half = degrees / 2;
  expect(Math.max(...vertices.map((vertex) => Math.abs(vertex.angle)))).toBeLessThanOrEqual(half + 0.00001);
  const top = vertices.filter((vertex) => vertex.height === 16.5);
  const topColors = new Set(top.map((vertex) => vertex.color));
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
  for (const end of [-half, half]) {
    const verticesAtEnd = vertices.filter((vertex) => Math.abs(vertex.angle - end) < 0.00001);
    const points = verticesAtEnd.map(({ radius, height }) => radius.toFixed(2) + ',' + height.toFixed(2));
    expect(new Set(points)).toEqual(cap);
  }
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

type Attribute = ReturnType<Mesh['geometry']['getAttribute']>;

function checkTriangleSample(uv: Attribute, start: number) {
  const u = uv.getX(start);
  for (const i of [start, start + 1, start + 2]) {
    if (uv.getX(i) !== u || uv.getY(i) !== 0.5) {
      throw new Error('Mixed metal samples at vertex ' + i);
    }
  }
  return u;
}

test.each(parts)('%s uses one centred metal swatch on each triangle', (part) => {
  const geometry = meshes.get(part)!.geometry;
  const uv = geometry.getAttribute('uv');
  expect(uv.count).toBe(geometry.getAttribute('position').count);
  const samples = new Set<number>();
  for (let i = 0; i < uv.count; i += 3) {
    samples.add(checkTriangleSample(uv, i));
  }
  for (const u of samples) {
    expect(u).toBeGreaterThan(0);
    expect(u).toBeLessThan(1);
    expect(Math.abs(((u * paletteWidth) % 64) - 32)).toBeLessThanOrEqual(0.001);
  }
});

function signedVolume([a, b, c]: [Vector3, Vector3, Vector3], start: number) {
  const normal = b.clone().sub(a).cross(c.clone().sub(a));
  if (!(normal.lengthSq() > 0)) {
    throw new Error('Degenerate dial triangle at vertex ' + start);
  }
  return a.dot(normal) / 6;
}

function reversedEdge(edge: string) {
  return edge.split('>').reverse().join('>');
}

test.each(parts)('%s has a closed surface with outward winding', (part) => {
  const positions = meshes.get(part)!.geometry.getAttribute('position');
  const edges = new Set<string>();
  let volume = 0;
  for (let i = 0; i < positions.count; i += 3) {
    const triangle: [Vector3, Vector3, Vector3] = [
      new Vector3().fromBufferAttribute(positions, i),
      new Vector3().fromBufferAttribute(positions, i + 1),
      new Vector3().fromBufferAttribute(positions, i + 2),
    ];
    volume += signedVolume(triangle, i);
    recordTriangleEdges(edges, triangle);
  }
  expect(volume).toBeGreaterThan(0);
  expect([...edges].filter((edge) => !edges.has(reversedEdge(edge)))).toEqual([]);
});
