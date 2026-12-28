import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const top = 1.25;
type Point = { x: number; z: number; nx: number; nz: number };

// The save embeds these same measurements for the hand zones and player pieces.
export function tableDimensions(count: number) {
  const radius = 31 + (Math.max(0, count - 8) * 11) / 8;
  const scale = count <= 8 ? 1 : radius / (9.6 + 8.7 / Math.tan(Math.PI / count));
  return { radius, scale };
}

// Draw half a wing from the hand rail to the midpoint between two seats.
// The inner fillet touches both the straight side and the circular center.
function outline(count: number, collider: boolean) {
  const sector = Math.PI / count;
  const { radius, scale } = tableDimensions(count);
  const reach = radius + 6.9 * scale;
  const hub = radius - 4.55 * scale;
  const width = Math.min(10.25 * scale, hub * Math.sin(sector) - 0.85 * scale);
  const corner = 1.55 * scale;
  const fillet = Math.min(4.5 * scale, (0.9 * (hub * Math.sin(sector) - width)) / (1 - Math.sin(sector)));
  const joinAngle = Math.asin((width + fillet) / (hub + fillet));
  const depth = (hub + fillet) * Math.cos(joinAngle);
  const half: Point[] = [];
  function arc(x: number, d: number, r: number, start: number, end: number, steps: number) {
    for (let i = 0; i <= steps; i++) {
      const angle = start + ((end - start) * i) / steps;
      const nx = Math.sin(angle),
        nz = -Math.cos(angle);
      half.push({ x: x + r * nx, z: -d + r * nz, nx, nz });
    }
  }
  // The simplified collider has a flat deck and tapers underneath. Reserve one
  // triangle per edge on each side so even a sixteen-wing collider stays below 255.
  const budget = Math.floor((127 / count - 1) / 2);
  const elbow = Math.PI / 2;
  arc(width - corner, reach - corner, corner, 0, elbow, collider ? Math.min(3, Math.max(1, budget - 3)) : 8);
  if (collider && budget === 3) {
    half.push({ x: width, z: -depth, nx: 1, nz: 0 });
  } else {
    arc(width + fillet, depth, -fillet, elbow, joinAngle, collider ? 1 : 7);
  }
  const steps = Math.ceil((sector - joinAngle) / (collider ? 0.18 : 0.06));
  for (let i = 1; i < steps; i++) {
    const angle = joinAngle + ((sector - joinAngle) * i) / steps;
    half.push({ x: hub * Math.sin(angle), z: -hub * Math.cos(angle), nx: Math.sin(angle), nz: -Math.cos(angle) });
  }
  const wing = [
    ...half
      .slice()
      .reverse()
      .map(({ x, z, nx, nz }) => ({ x: -x, z, nx: -nx, nz })),
    ...half,
    { x: hub * Math.sin(sector), z: -hub * Math.cos(sector), nx: Math.sin(sector), nz: -Math.cos(sector) },
  ];
  return Array.from({ length: count }, (_, i) => {
    const c = Math.cos(2 * i * sector),
      s = Math.sin(2 * i * sector);
    return wing.map(({ x, z, nx, nz }) => ({
      x: c * x - s * z,
      z: s * x + c * z,
      nx: c * nx - s * nz,
      nz: s * nx + c * nz,
    }));
  }).flat();
}

// Round over the rail, then draw the underside back into shadow. Offsetting each
// point along its normal keeps the lip the same width around a concave corner.
const profile: [offset: number, height: number, angle: number][] = [
  [0, top, 0],
  [0.11, 1.228, 24],
  [0.2, 1.16, 48],
  [0.25, 1.07, 72],
  [0.265, 0.97, 90],
  [0.265, 0.52, 90],
  [0.21, 0.4, 130],
  [-0.08, 0.24, 132],
  [-0.14, 0.1, 90],
  [-0.14, -0.65, 90],
  [-0.24, -0.88, 125],
  [-0.7, -1.19, 158],
  [-0.94, -top, 180],
];

export function tableObj(count: number, collider = false) {
  const points = outline(count, collider);
  const vertices: string[] = [];
  const normals: string[] = [];
  const faces: string[] = [];
  const round = (n: number) => Number(n.toFixed(5));
  function vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number) {
    vertices.push(`v ${round(x)} ${y} ${round(z)}`);
    normals.push(`vn ${round(nx)} ${round(ny)} ${round(nz)}`);
    return vertices.length;
  }
  function face(a: number, b: number, c: number) {
    faces.push(`f ${a}/1/${a} ${b}/1/${b} ${c}/1/${c}`);
  }
  const center = vertex(0, top, 0, 0, 1, 0);
  const base = vertex(0, -top, 0, 0, -1, 0);
  let previous = 0;
  for (const [offset, height, angle] of collider ? profile.slice(0, 1) : profile) {
    const start = vertices.length + 1;
    const side = Math.sin((angle * Math.PI) / 180),
      up = Math.cos((angle * Math.PI) / 180);
    for (const { x, z, nx, nz } of points) {
      vertex(x + nx * offset, height, z + nz * offset, nx * side, up, nz * side);
    }
    for (let i = 0; i < points.length; i++) {
      const j = (i + 1) % points.length;
      if (!previous) {
        face(center, start + j, start + i);
      } else {
        face(previous + i, previous + j, start + j);
        face(previous + i, start + j, start + i);
      }
      if (collider || height === -top) {
        face(base, start + i, start + j);
      }
    }
    previous = start;
  }
  return [...vertices, 'vt 0.5 0.5', ...normals, ...faces, ''].join('\n');
}

export function generateTables(objRoot: string) {
  const root = join(objRoot, 'table');
  mkdirSync(root, { recursive: true });
  for (let count = 2; count <= 16; count++) {
    writeFileSync(join(root, `${count}.obj`), tableObj(count));
    writeFileSync(join(root, `${count}-collider.obj`), tableObj(count, true));
  }
  return 30;
}
