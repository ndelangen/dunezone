import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import sharp from 'sharp';
import { Triangle, Vector3 } from 'three';
import type { Mesh } from 'three';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { beforeAll, describe, expect, test } from 'vite-plus/test';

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

function checkRailColors(colors: number[][]) {
  expect(colors[0]).toEqual([16, 17, 21]);
  expect(colors[1]![0]).toBeLessThan(16);
  for (const [red, green, blue] of colors.slice(2)) {
    expect(red).toBeGreaterThan(green!);
    expect(green).toBeGreaterThan(blue!);
  }
}

function checkRecessedBead(vertices: Vector3[]) {
  /* Follow the bead to the end of the straight hand rail. It should dip twice beneath the lip. */
  const edge = vertices.filter((v) => v.x === 8.7 && v.z <= -37.9 && v.y > 1.1).sort((a, b) => b.z - a.z);
  const dips = edge.slice(1, -1).filter((v, i) => v.y < Math.min(edge[i]!.y, edge[i + 2]!.y));
  expect(dips).toHaveLength(2);
  expect(dips[0]!.z - dips[1]!.z).toBeLessThan(0.13);
}

test('the 16-seat table shares normals while the top and underside face opposite ways', () => {
  const source = tableObj(16);
  const positions = source.match(/^v /gm)!;
  const normals = source.match(/^vn .+$/gm)!;
  expect(new Set(normals).size).toBe(normals.length);
  expect(normals.length).toBeLessThan(positions.length / 2);

  const table = new OBJLoader().parse(source).children[0] as Mesh;
  const normal = table.geometry.getAttribute('normal');
  const vertex = table.geometry.getAttribute('position');
  expect(normal.count).toBe(vertex.count);
  const alignment = new Set<number>();
  for (let i = 0; i < vertex.count; i++) {
    const y = vertex.getY(i);
    if (Math.abs(y) === 1.25) {
      alignment.add(normal.getY(i) * Math.sign(y));
    }
  }
  expect([...alignment]).toEqual([1]);
});

describe('table textures', () => {
  let root: string;
  let generated: number;
  beforeAll(async () => {
    root = await mkdtemp(join(tmpdir(), 'tts-table-'));
    generated = await generateTables(root);
    return () => rm(root, { recursive: true, force: true });
  });

  test('the build count includes the textures alongside the models and colliders', async () => {
    expect(await readdir(join(root, 'table'))).toHaveLength(generated);
  });

  test('one opaque texture keeps the top charcoal and picks out the recessed bronze bead', async () => {
    const { data, info } = await sharp(join(root, 'table', 'rail.png'))
      .raw()
      .toBuffer({ resolveWithObject: true });
    expect(info.channels).toBe(3);
    const { swatches, vertices } = readTable(await readFile(join(root, 'table', '6.obj'), 'utf8'));
    const colors = swatches.map((u) => {
      const start = Math.floor(info.width * u) * info.channels;
      return [...data.subarray(start, start + info.channels)];
    });
    checkRailColors(colors);
    checkRecessedBead(vertices);
  });

  test('the map mask covers the corners and leaves the board visible up to its circular rim', async () => {
    const { data, info } = await sharp(join(root, 'table', 'map-mask.png'))
      .raw()
      .toBuffer({ resolveWithObject: true });
    expect(info.width).toBe(info.height);
    expect(info.channels).toBe(4);
    const center = info.width / 2;
    const pixel = (x: number, y: number) => {
      const start = (info.width * y + x) * info.channels;
      return [...data.subarray(start, start + info.channels)];
    };
    for (const sign of [-1, 1]) {
      const inner = center + sign * Math.round(center * 0.69);
      const outer = center + sign * Math.round(center * 0.72);
      expect(pixel(inner, inner)[3]).toBe(0);
      expect(pixel(outer, outer)).toEqual([255, 255, 255, 255]);
    }
    expect(pixel(center, center)[3]).toBe(0);
    expect(pixel(0, center)[3]).toBe(255);
    const rim = Math.floor(info.width * 0.003);
    expect(pixel(rim, center)[3]).toBeGreaterThan(0);
    expect(pixel(rim, center)[3]).toBeLessThan(255);
  });
});

type Table = ReturnType<typeof readTable>;
type Dimensions = ReturnType<typeof tableDimensions>;

function checkCollider({ faces, swatches, finishes }: Table) {
  expect(faces.length).toBeLessThan(255);
  expect(swatches).toEqual([0.5]);
  expect(finishes.every((finish) => finish === 1)).toBe(true);
}

function checkTrim({ faces, finishes }: Table) {
  expect(new Set(finishes)).toEqual(new Set([1, 2, 3, 4]));
  const trim = faces.filter((_, i) => finishes[i] !== 1);
  for (const face of trim) {
    expect(Math.max(face.a.y, face.b.y, face.c.y)).toBeLessThan(1.25);
    expect(Math.min(face.a.y, face.b.y, face.c.y)).toBeGreaterThan(1.13);
  }
}

function floorSupport(faces: Triangle[]) {
  /* Lua places the origin at -0.75. Everything playable rests at y = 0.5. */
  const floor = faces.filter((face) => [face.a, face.b, face.c].every((vertex) => vertex.y === 1.25));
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

function checkSupport(table: Table, count: number, dimensions: Dimensions) {
  expect(table.vertices.length).toBeLessThan(25_000);
  expect(table.faces.every((f) => f.getArea() > 0)).toBe(true);
  checkFloor(table.faces, count, dimensions);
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
    const visible = readTable(tableObj(count, false));
    const collider = readTable(tableObj(count, true));
    checkTrim(visible);
    checkCollider(collider);
    checkSupport(visible, count, dimensions);
    checkSupport(collider, count, dimensions);
  }
);
