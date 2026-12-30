import { Earcut } from 'three/src/extras/Earcut.js';

import { RADIUS } from '../../src/shared/boards/boardFrame';
import { BOARD_FRAME_SIZE } from '../../src/shared/boards/markup';
import type { Point } from '../../src/shared/boards/schema';

const diameter = 30;
const halfHeight = 0.05;
type Rings = readonly (readonly Point[])[];

/** Place the model at yaw zero with White facing positive Z. The JPEG fills a 30 inch square. */
export function terrainPlacement(rings: Rings) {
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity;
  for (const [x, y] of rings[0]) {
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  return {
    x: diameter * ((left + right) / (2 * BOARD_FRAME_SIZE) - 0.5),
    z: diameter * (0.5 - (top + bottom) / (2 * BOARD_FRAME_SIZE)),
  };
}

/* A board face has a closed outer ring followed by zero or more closed holes. */
function triangulate(rings: Rings) {
  const points: Point[] = [];
  const holes: number[] = [];
  for (const ring of rings) {
    if (points.length) {
      holes.push(points.length);
    }
    points.push(...ring.slice(0, -1));
  }
  const triangles = Earcut.triangulate(points.flat(), holes);
  if (!triangles.length) {
    throw new Error('The territory has no area.');
  }

  return { points, triangles };
}

export function terrainObj(rings: Rings, skin = false): string {
  const { points, triangles } = triangulate(rings);
  const center = terrainPlacement(rings);
  const count = points.length;
  /* The OBJ importer mirrors X. Changing the texture leaves every vertex in place. */
  const vertices = points.map(([x, y]) => ({
    x: center.x - diameter * (x / BOARD_FRAME_SIZE - 0.5),
    z: diameter * (0.5 - y / BOARD_FRAME_SIZE) - center.z,
  }));
  /* Custom skins crop the narrow margin outside the rim. The top scanline is at V=1. */
  const width = skin ? 2 * RADIUS : BOARD_FRAME_SIZE;
  const margin = (BOARD_FRAME_SIZE - width) / 2;
  const uv = points.map(([x, y]) => {
    const u = (x - margin) / width;
    const v = 1 - (y - margin) / width;
    return `vt ${u.toFixed(8)} ${v.toFixed(8)}`;
  });
  /* TTS recalculates normals. Separate indices keep the walls from shading the flat caps. */
  const caps = [halfHeight, -halfHeight].flatMap((height) =>
    vertices.map(({ x, z }) => `v ${x.toFixed(7)} ${height} ${z.toFixed(7)}`)
  );
  const wallStart = caps.length;
  const lines = [...caps, ...caps, ...uv, ...uv, ...uv, ...uv];
  lines.push('vn 0 1 0', 'vn 0 -1 0');

  /* Only edges used once need walls. This also follows holes and any collinear points Earcut skips. */
  const boundary = new Map<string, [number, number]>();
  const edge = (a: number, b: number) => {
    if (!boundary.delete(`${b}/${a}`)) {
      boundary.set(`${a}/${b}`, [a, b]);
    }
  };
  const faces: string[] = [];
  const face = (first: number, second: number, third: number, normal: number) => {
    const corner = (i: number) => `${i + 1}/${i + 1}/${normal}`;
    faces.push(`f ${corner(first)} ${corner(second)} ${corner(third)}`);
  };
  for (let i = 0; i < triangles.length; i += 3) {
    const a = triangles[i],
      b = triangles[i + 1],
      c = triangles[i + 2];
    face(a, c, b, 1);
    face(a + count, b + count, c + count, 2);
    edge(a, b);
    edge(b, c);
    edge(c, a);
  }

  let normal = 2;
  for (const [a, b] of boundary.values()) {
    const dx = vertices[b].x - vertices[a].x,
      dz = vertices[b].z - vertices[a].z;
    const length = Math.hypot(dx, dz);
    lines.push(`vn ${(dz / length).toFixed(7)} 0 ${(-dx / length).toFixed(7)}`);
    normal++;
    face(wallStart + a, wallStart + b, wallStart + b + count, normal);
    face(wallStart + a, wallStart + b + count, wallStart + a + count, normal);
  }
  return lines.join('\n') + '\n' + faces.join('\n') + '\n';
}
