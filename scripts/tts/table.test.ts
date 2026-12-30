import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import sharp from 'sharp';
import { Triangle, Vector3 } from 'three';
import { expect, test } from 'vite-plus/test';

import { generateTables, tableDimensions, tableObj } from './table';

function readTable(source: string) {
  const vertices: Vector3[] = [];
  const faces: Triangle[] = [];
  const swatches: number[] = [];
  const finishes: number[] = [];
  for (const line of source.split('\n')) {
    const [kind, ...values] = line.split(' ');
    if (kind === 'v') {
      vertices.push(new Vector3(...values.map(Number)));
    }
    if (kind === 'vt') {
      swatches.push(Number(values[0]));
    }
    if (kind === 'f') {
      finishes.push(Number(values[0]!.split('/')[1]));
      faces.push(new Triangle(...values.map((v) => vertices[Number.parseInt(v) - 1]!)));
    }
  }
  return { vertices, faces, swatches, finishes };
}

test('one opaque texture keeps the top charcoal and picks out the recessed bronze bead', async () => {
  const root = await mkdtemp(join(tmpdir(), 'tts-table-'));
  try {
    expect(await generateTables(root)).toBe(31);
    const { data, info } = await sharp(join(root, 'table', 'rail.png'))
      .raw()
      .toBuffer({ resolveWithObject: true });
    expect(info.channels).toBe(3);
    const { swatches, vertices } = readTable(await readFile(join(root, 'table', '6.obj'), 'utf8'));
    const colors = swatches.map((u) => {
      const start = Math.floor(info.width * u) * info.channels;
      return [...data.subarray(start, start + info.channels)];
    });
    expect(colors[0]).toEqual([16, 17, 21]);
    expect(colors[1]![0]).toBeLessThan(16);
    for (const [red, green, blue] of colors.slice(2)) {
      expect(red).toBeGreaterThan(green!);
      expect(green).toBeGreaterThan(blue!);
    }

    /**
     * At the end of the straight hand rail the bead rises out of its groove then dips back beneath the outer lip, entirely below the playing plane.
     */
    const edge = vertices.filter((v) => v.x === 8.7 && v.z <= -37.9 && v.y > 1.1).sort((a, b) => b.z - a.z);
    const dips = edge.filter((v, i) => i > 0 && i < edge.length - 1 && v.y < edge[i - 1]!.y && v.y < edge[i + 1]!.y);
    expect(dips).toHaveLength(2);
    expect(dips[0]!.z - dips[1]!.z).toBeLessThan(0.13);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

type Table = ReturnType<typeof readTable>;
type Dimensions = ReturnType<typeof tableDimensions>;

function checkFinishes({ faces, swatches, finishes }: Table, collider: boolean) {
  if (collider) {
    expect(faces.length).toBeLessThan(255);
    expect(swatches).toEqual([0.5]);
    expect(finishes.every((finish) => finish === 1)).toBe(true);
    return;
  }
  expect(new Set(finishes)).toEqual(new Set([1, 2, 3, 4]));
  for (const [i, face] of faces.entries()) {
    if (finishes[i] !== 1) {
      expect([face.a, face.b, face.c].every((vertex) => vertex.y < 1.25 && vertex.y > 1.13)).toBe(true);
    }
  }
}

function floorSupport(faces: Triangle[]) {
  /* Lua places the origin at -0.75. Everything playable rests at y = 0.5. */
  const floor = faces.filter((f) => f.a.y === 1.25 && f.b.y === 1.25 && f.c.y === 1.25);
  expect(floor.every((f) => f.getNormal(new Vector3()).y > 0)).toBe(true);
  return (angle: number, x: number, depth: number) => {
    const c = Math.cos(angle),
      s = Math.sin(angle);
    const p = new Vector3(c * x + s * depth, 1.25, s * x - c * depth);
    const nearest = new Vector3();
    return floor.some((f) => f.closestPointToPoint(p, nearest).distanceToSquared(p) < 1e-12);
  };
}

function checkHandRail(angle: number, dimensions: Dimensions, supported: ReturnType<typeof floorSupport>) {
  const { width, radius, privateRear, scale } = dimensions;
  for (const side of [-1, 1]) {
    /* Both long edges of the private space reach the start of the curved rail. */
    for (const offset of [-5.7, 0, 5.35]) {
      expect(supported(angle, side * (width - 0.1 * scale), radius + offset * scale)).toBe(true);
    }
    expect(supported(angle, side * 8 * scale, radius + (privateRear - 0.001) * scale)).toBe(true);
    expect(supported(angle, side * 8 * scale, radius - 9.3 * scale)).toBe(true);
  }
}

function checkFloor(faces: Triangle[], count: number, dimensions: Dimensions) {
  const supported = floorSupport(faces);
  for (let i = 0; i < 96; i++) {
    expect(supported((i * Math.PI) / 48, 0, dimensions.radius - 5.7 * dimensions.scale)).toBe(true);
  }
  for (let i = 0; i < count; i++) {
    checkHandRail((2 * Math.PI * i) / count, dimensions, supported);
  }
}

test.each(Array.from({ length: 15 }, (_, index) => index + 2))(
  'the %i-player table and collider support the board, hands and working areas',
  (count) => {
    const dimensions = tableDimensions(count);
    const { radius, scale, privateRear } = dimensions;
    expect(privateRear).toBeGreaterThan(6);
    if (count <= 8) {
      expect(privateRear).toBe(6.9);
    }
    const farCorner = Math.hypot(21.36 + 1.12, 3.34 + 1.55);
    expect(radius - 9.27 * scale).toBeGreaterThan(farCorner + 0.4);
    for (const collider of [false, true]) {
      const table = readTable(tableObj(count, collider));
      expect(table.vertices.length).toBeLessThan(25_000);
      expect(table.faces.every((f) => f.getArea() > 0)).toBe(true);
      checkFinishes(table, collider);
      checkFloor(table.faces, count, dimensions);
    }
  }
);
