import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { Box3, Raycaster, Vector3 } from 'three';
import type { Mesh, Object3D } from 'three';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { beforeAll, expect, test } from 'vite-plus/test';

import { generateVats, tanksPad } from './vats';

let pad: Object3D, title: Object3D, tile: Object3D, collider: Object3D;
type Placement = { angle: number; radius: number };
type Case = Placement & { body: Object3D; collider: Object3D };
type Polar = [radius: number, angle: number];
type Corner = { radius: number; dir: 1 | -1 };
type Edge = { part: Object3D; axis: number; edge: number; sign: 1 | -1 };
const cases: Case[] = [];

beforeAll(async () => {
  const root = mkdtempSync(join(tmpdir(), 'tts-vats-'));
  try {
    await generateVats(root);
    function model(name: string, placement?: Placement, unit = 0.01) {
      const obj = new OBJLoader().parse(readFileSync(join(root, 'vats', name + '.obj'), 'utf8'));
      if (placement) {
        const { angle, radius } = placement;
        obj.rotation.y = -angle;
        obj.position.set(radius * Math.sin(angle), tanksPad.revivalHeight, -radius * Math.cos(angle));
      } else {
        obj.scale.setScalar(unit);
      }
      obj.updateMatrixWorld();
      return obj;
    }
    pad = model('pad', undefined, 0.1);
    title = model('name');
    const revival = { angle: -tanksPad.revivalAngle, radius: (tanksPad.inner + tanksPad.outer) / 2 };
    tile = model('revival', revival);
    collider = model('revival-collider', revival);
    for (let i = 0; i <= 3; i++) {
      const name = i === 0 ? 'decks' : 'draw';
      const angle = tanksPad.decksAngle + (i === 0 ? 0 : (i - 2) * tanksPad.drawStep);
      const radius = i === 0 ? tanksPad.decksRadius : tanksPad.drawRadius;
      const placement = { angle, radius };
      cases.push({
        ...placement,
        body: model(name, placement),
        collider: model(name + '-collider', placement),
      });
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

function ray([radius, angle]: Polar, offset = 0) {
  const x = radius * Math.sin(angle) + offset * Math.cos(angle);
  const z = -radius * Math.cos(angle) + offset * Math.sin(angle);
  return new Raycaster(new Vector3(x, 1, z), new Vector3(0, -1, 0));
}

function surface(point: Polar) {
  return ray(point).intersectObject(pad)[0];
}

/**
 * Measure perpendicular to the left end of the Tanks.
 * The tile is on the positive side of that line.
 * A shot through the seam must miss both.
 */
function across([radius, offset]: [radius: number, offset: number]) {
  return ray([radius, -tanksPad.halfAngle], -offset);
}

function checkBrassCorner({ radius, dir }: Corner, { edge, sign, axis, part }: Edge) {
  const corner = 0.25;
  const centre = Math.sqrt((radius - dir * corner) ** 2 - (edge + sign * corner) ** 2);
  for (let i = 0; i <= 12; i++) {
    const angle = ((i / 12) * Math.PI) / 2;
    for (const [inset, brass] of [
      [0.055, false],
      [0.064, true],
      [0.086, true],
      [0.095, false],
    ] as const) {
      const r = corner - inset;
      const distance = centre + dir * r * Math.sin(angle);
      const offset = edge + sign * (corner - r * Math.cos(angle));
      const hit = ray([distance, axis], offset).intersectObject(part)[0]!;
      if (brass) {
        expect(hit.uv!.x).toBeCloseTo(0.5);
        expect(hit.point.y).toBeCloseTo(0.032, 5);
      } else {
        expect(hit.uv!.x).not.toBeCloseTo(0.5);
      }
    }
  }
}

test('the Tanks, revival tile and adjoining cases share one corner radius and brass strip', () => {
  expect.hasAssertions();
  const { inner, outer, halfAngle } = tanksPad;
  const middle = (inner + outer) / 2;
  const seam = halfAngle + Math.asin(0.06 / middle);
  /* Sign points from the radial edge into the piece. */
  for (const [part, axis, sign, edge, low, high] of [
    [pad, -halfAngle, 1, 0, inner, outer],
    [tile, -halfAngle, -1, -0.12, inner, outer],
    [pad, halfAngle, -1, 0, inner, outer],
    [cases[0]!.body, seam, 1, 0.06, inner, middle - 0.06],
    [cases[1]!.body, seam, 1, 0.06, middle + 0.06, outer],
  ] as const) {
    const side = { part, axis, edge, sign };
    checkBrassCorner({ radius: low, dir: -1 }, side);
    checkBrassCorner({ radius: high, dir: 1 }, side);
  }
});

test('the tile has a flat pickup surface and a uniform gap clear of the sorting area', () => {
  const bounds = new Box3().setFromObject(collider);
  expect(bounds.min.y).toBeCloseTo(0, 5);
  expect(bounds.max.y).toBeCloseTo(0.032, 5);
  expect((collider.children[0] as Mesh).geometry.getAttribute('position').count / 3).toBeLessThan(255);
  for (const radius of [18.5, 19.65, 20.8]) {
    for (const gap of [0.001, 0.119]) {
      expect(across([radius, gap]).intersectObjects([pad, tile, collider])).toHaveLength(0);
    }
    expect(across([radius, -0.001]).intersectObject(pad)).toHaveLength(1);
    expect(across([radius, 0.121]).intersectObject(tile)).toHaveLength(1);
    expect(across([radius, 1.01]).intersectObject(collider)[0]?.point.y).toBeCloseTo(0.032);
  }
});

test('the rounded lip clears the crest ring and the nearest player station', () => {
  const { inner, outer, halfAngle } = tanksPad;
  for (const angle of [-0.5, 0, 0.5]) {
    expect(surface([17.8, angle])).toBeUndefined();
    expect(surface([21.73, angle])).toBeUndefined();
    for (const r of [inner + 0.074, outer - 0.074]) {
      const lip = surface([r, angle])!;
      expect(lip.uv!.x).toBeCloseTo(0.5);
      expect(lip.point.y).toBeGreaterThan(0.02);
    }
  }
  for (const sign of [-1, 1]) {
    expect(surface([19, sign * (halfAngle + 0.01)])).toBeUndefined();
    expect(surface([19, sign * (halfAngle - 0.01)])).toBeDefined();
    expect(surface([inner + 0.025, sign * (halfAngle - 0.002)])).toBeUndefined();
  }
});

function checkCaseRim({ body, angle }: Case, edges: number[]) {
  for (const edge of edges) {
    const [hit] = ray([edge, angle]).intersectObject(body);
    expect(hit!.uv!.x).toBeCloseTo(0.5);
    expect(hit!.point.y).toBeCloseTo(0.032, 5);
  }
}

function checkSeam(pieces: Object3D[], point: Polar) {
  for (const offset of [-0.055, 0, 0.055]) {
    expect(ray(point, offset).intersectObjects(pieces)).toHaveLength(0);
  }
}

function checkCasePickup(
  index: number,
  { radius, angle, body, collider: pickup }: Case,
  pieces: Object3D[],
  { seam, end }: { seam: number; end: number }
) {
  for (const r of [radius - 0.28, radius, radius + 0.28]) {
    expect(ray([r, angle]).intersectObject(pickup)[0]?.point.y).toBeCloseTo(0.032, 5);
    checkSeam(pieces, [r, seam]);
    const previous = index < 2 ? pad : cases[index - 1]!.body;
    expect(ray([r, seam], -0.066).intersectObject(previous)).toHaveLength(1);
    expect(ray([r, seam], 0.066).intersectObject(body)).toHaveLength(1);
    if (index === 0 || index === 3) {
      expect(ray([r, end], -0.066).intersectObject(body)).toHaveLength(1);
      expect(ray([r, end], -0.055).intersectObjects(pieces)).toHaveLength(0);
    }
  }
}

test('three token cases fit along the outside edge of the deck case', () => {
  const { inner, outer, halfAngle, drawStep } = tanksPad;
  const middle = (inner + outer) / 2;
  const pieces = [pad, ...cases.flatMap((entry) => [entry.body, entry.collider])];
  const start = halfAngle + Math.asin(0.06 / middle);
  const end = start + 3 * drawStep;
  expect(end - start).toBeLessThan(0.244); /* The former deck case alone spanned this angle. */
  for (const [index, entry] of cases.entries()) {
    const edges = index === 0 ? [inner + 0.075, middle - 0.135] : [middle + 0.135, outer - 0.075];
    checkCaseRim(entry, edges);
    const seam = start + Math.max(0, index - 1) * drawStep;
    checkCasePickup(index, entry, pieces, { seam, end });
  }
});

test('the gap between rows stays clear across all three token cases', () => {
  const middle = (tanksPad.inner + tanksPad.outer) / 2;
  const pieces = cases.flatMap((entry) => [entry.body, entry.collider]);
  for (const { angle, body } of cases.slice(1)) {
    for (const a of [angle - 0.015, angle, angle + 0.015]) {
      for (const offset of [-0.055, 0, 0.055]) {
        expect(ray([middle + offset, a]).intersectObjects(pieces)).toHaveLength(0);
      }
      expect(ray([middle - 0.066, a]).intersectObject(cases[0]!.body).length).toBeGreaterThan(0);
      expect(ray([middle + 0.066, a]).intersectObject(body).length).toBeGreaterThan(0);
    }
  }
});

test('the containers clear the crest collars, player stations and first storm well even with convex picking', () => {
  const lastEdge = tanksPad.decksAngle + 1.5 * tanksPad.drawStep;
  /* Nearest corner of the storm tray, measured from its inner and lower edges. */
  expect((19.03 - 1.12) * Math.cos(lastEdge) - (3.34 + 1.55) * Math.sin(lastEdge)).toBeGreaterThan(0.5);
  for (const { radius: r, body, collider: pickup } of cases) {
    const mesh = pickup.children[0] as Mesh;
    expect(mesh.geometry.getAttribute('position').count / 3).toBeLessThan(255);
    mesh.geometry.computeBoundingBox();
    /* The local Z maximum is the nearest point of the convex chord to the ring. */
    const clearance = r === tanksPad.decksRadius ? 16.5 + 1.46 : (tanksPad.inner + tanksPad.outer) / 2;
    expect(r - mesh.geometry.boundingBox!.max.z).toBeGreaterThan(clearance);
    for (const piece of [body, pickup]) {
      const bounds = new Box3().setFromObject(piece);
      expect(bounds.min.y).toBeCloseTo(0, 5);
      expect(bounds.max.y).toBeCloseTo(0.032, 5);
      expect(-bounds.max.z).toBeGreaterThan(3.34 + 1.55);
      const positions = (piece.children[0] as Mesh).geometry.getAttribute('position');
      let outer = 0;
      for (let i = 0; i < positions.count; i++) {
        outer = Math.max(outer, Math.hypot(positions.getX(i), r - positions.getZ(i)));
      }
      expect(outer).toBeLessThan(21.73);
    }
  }
});

test('each faction crest and its casualties sit on the same dark surface at every table size', () => {
  for (let count = 2; count <= 16; count++) {
    for (let seat = 0; seat < count; seat++) {
      const angle = tanksPad.halfAngle * ((2 * seat + 1) / count - 1);
      for (const r of [18.55, 19.65, 20.69]) {
        const bed = surface([r, angle])!;
        expect(bed.uv!.x).toBeCloseTo(0.5 / 7);
        expect(bed.point.y).toBeCloseTo(0.004, 4);
      }
    }
  }
});

test('the title clears the casualty rows and sits between the bed and the brass lip', () => {
  const { min, max } = new Box3().setFromObject(title);
  expect(min.y).toBeGreaterThan(surface([tanksPad.title, 0])!.point.y);
  expect(max.x - min.x).toBeGreaterThan(2);
  const positions = (title.children[0] as Mesh).geometry.getAttribute('position');
  let left = 0,
    right = 0;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i) / 100;
    const z = tanksPad.title - positions.getZ(i) / 100;
    const angle = Math.atan2(x, z);
    left = Math.min(left, angle);
    right = Math.max(right, angle);
    const r = Math.hypot(x, z);
    expect(r).toBeGreaterThan(20.719);
    expect(r).toBeLessThan(tanksPad.outer - 0.299);
  }
  expect(right).toBeCloseTo(-left, 6);
});
