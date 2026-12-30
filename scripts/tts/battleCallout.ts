import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const pixel = 0.024;
type Circle = [x: number, y: number, radius: number];
type Sweep = [start: number, end: number, steps: number];
type Button = { width: number; bottomLeft: number; bottomRight: number };
type Vector = [x: number, y: number, z: number];
type Triangle = [a: number, b: number, c: number];
type Solid = { height: number; token?: boolean };
type Ring = { first: number; previous: number; centre: number; ny: number };
type Point = { x: number; z: number; nx: number; nz: number };

/**
 * Draw in the website's coordinates.
 * TTS mirrors OBJ X, and page Y runs towards negative Z.
 */
function arc(points: Point[], [x, y, r]: Circle, [start, end, steps]: Sweep) {
  const outward = end > start ? 1 : -1;
  for (let i = 0; i <= steps; i++) {
    const angle = ((start + ((end - start) * i) / steps) * Math.PI) / 180;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    points.push({ x: -(x + r * c) * pixel, z: -(y + r * s) * pixel, nx: -c * outward, nz: -s * outward });
  }
}

/**
 * CalloutSurface centres the 188 × 38 action row under a 500 × 224 capsule with a one-pixel overlap.
 * Its two 12px shoulders curve inwards.
 */
function panel() {
  const points: Point[] = [];
  arc(points, [138, 0, 112], [-90, 90, 48]);
  arc(points, [106, 124, 12], [-90, -180, 8]);
  arc(points, [70, 125, 24], [0, 90, 12]);
  arc(points, [-70, 125, 24], [90, 180, 12]);
  arc(points, [-106, 124, 12], [0, -90, 8]);
  arc(points, [-138, 0, 112], [90, 270, 48]);
  return points;
}

/* BattleControls.module.css rounds only the outer lower corners of the split row. */
function action({ width, bottomLeft, bottomRight }: Button) {
  const points: Point[] = [];
  const half = width / 2;
  arc(points, [half - 4, -12, 4], [-90, 0, 4]);
  arc(points, [half - bottomRight, 16 - bottomRight, bottomRight], [0, 90, bottomRight === 4 ? 4 : 8]);
  arc(points, [bottomLeft - half, 16 - bottomLeft, bottomLeft], [90, 180, bottomLeft === 4 ? 4 : 8]);
  arc(points, [4 - half, -12, 4], [180, 270, 4]);
  return points;
}

function disc(part: 'collider' | 'token') {
  const points: Point[] = [];
  const steps = part === 'collider' ? 28 : 96;
  arc(points, [0, 0, 90], [0, 360, steps]);
  points.pop();
  return points;
}

/**
 * Both halves run from the origin to +Z.
 * Positive OBJ X lands on the left in TTS.
 */
function pointer(x: 1 | -1) {
  const [a, b] = x === 1 ? [2, 3] : [3, 2];
  return `v 0 0 0
v 0 0 1
v ${x} 0 0
vt 0.5 0.5
vn 0 1 0
vn 0 -1 0
f 1/1/1 ${a}/1/1 ${b}/1/1
f 1/1/2 ${b}/1/2 ${a}/1/2
`;
}

function projection() {
  const steps = 80;
  const base = 0.78;
  const top = 0.42;
  const slope = base - top;
  const length = Math.hypot(1, slope);
  const vertices: string[] = [];
  const normals: string[] = [];
  const faces: string[] = [];
  const edges = Array.from({ length: steps }, (_, i) => ({
    base: `${2 * i + 1}/1/${i + 1}`,
    top: `${2 * i + 2}/1/${i + 1}`,
  }));
  for (let i = 0; i < steps; i++) {
    const angle = (2 * Math.PI * i) / steps;
    const x = Math.cos(angle);
    const z = Math.sin(angle);
    vertices.push(`v ${base * x} 0 ${base * z}`, `v ${top * x} 1 ${top * z}`);
    normals.push(`vn ${x / length} ${slope / length} ${z / length}`);
    const here = edges[i]!;
    const next = edges[(i + 1) % steps]!;
    faces.push(`f ${here.base} ${here.top} ${next.top}`, `f ${here.base} ${next.top} ${next.base}`);
  }
  return [...vertices, 'vt 0.5 0.5', ...normals, ...faces, ''].join('\n');
}

const pointCollider = `v -0.005 -0.005 -0.005
v 0.005 -0.005 -0.005
v 0.005 0.005 -0.005
v -0.005 0.005 -0.005
v -0.005 -0.005 0.005
v 0.005 -0.005 0.005
v 0.005 0.005 0.005
v -0.005 0.005 0.005
f 1 4 3
f 1 3 2
f 5 6 7
f 5 7 8
f 1 2 6
f 1 6 5
f 4 8 7
f 4 7 3
f 1 5 8
f 1 8 4
f 2 3 7
f 2 7 6
`;

function solid(points: Point[], { height, token = false }: Solid) {
  const vertices: string[] = [];
  const normals: string[] = [];
  const uv: string[] = [];
  const faces: string[] = [];
  const round = (n: number) => Number(n.toFixed(6));
  function vertex([x, y, z]: Vector, [nx, ny, nz]: Vector) {
    vertices.push(`v ${round(x)} ${round(y)} ${round(z)}`);
    normals.push(`vn ${round(nx)} ${ny} ${round(nz)}`);
    /* Keep token art upright on either face when a player flips their disc. */
    const u = 0.5 - (Math.sign(y) * x) / (180 * pixel);
    const v = 0.5 + z / (180 * pixel);
    uv.push(token ? `vt ${round(u)} ${round(v)}` : 'vt 0.5 0.5');
    return vertices.length;
  }
  const ref = (i: number) => `${i}/${i}/${i}`;
  function face([a, b, c]: Triangle) {
    faces.push(`f ${ref(a)} ${ref(b)} ${ref(c)}`);
  }
  function joinRings({ first, previous, centre, ny }: Ring) {
    for (let i = 0; i < points.length; i++) {
      const j = (i + 1) % points.length;
      if (ny > 0) {
        face([centre, first + j, first + i]);
      }
      if (ny < 0) {
        face([centre, first + i, first + j]);
      }
      if (previous) {
        face([previous + i, previous + j, first + j]);
        face([previous + i, first + j, first + i]);
      }
    }
  }

  const top = height / 2;
  const bevel = height * 0.24;
  /**
   * The normals turn through the bevel.
   * Leave both broad faces flat for Lua tinting.
   */
  const profile = [
    [top, bevel, 1],
    [top - bevel, 0, 0],
    [bevel - top, 0, 0],
    [-top, bevel, -1],
  ] as const;
  let previous = 0;
  for (const [y, inset, ny] of profile) {
    const first = vertices.length + 1;
    for (const { x, z, nx, nz } of points) {
      vertex([x - inset * nx, y, z - inset * nz], ny ? [0, ny, 0] : [nx, 0, nz]);
    }
    const centre = ny ? vertex([0, y, 0], [0, ny, 0]) : 0;
    joinRings({ first, previous, centre, ny });
    previous = first;
  }
  return [...vertices, ...uv, ...normals, ...faces, ''].join('\n');
}

export function generateBattleCallout(objRoot: string) {
  const root = join(objRoot, 'battle');
  mkdirSync(root, { recursive: true });
  const actionTile = (button: Button) => solid(action(button), { height: 0.08 });
  const models = {
    panel: solid(panel(), { height: 0.04 }),
    projection: projection(),
    'pointer-left': pointer(1),
    'pointer-right': pointer(-1),
    'point-collider': pointCollider,
    claim: solid(disc('token'), { height: 0.08, token: true }),
    'claim-collider': solid(disc('collider'), { height: 0.08 }),
    cancel: actionTile({ width: 176, bottomLeft: 18, bottomRight: 18 }),
    left: actionTile({ width: 86, bottomLeft: 18, bottomRight: 4 }),
    right: actionTile({ width: 86, bottomLeft: 4, bottomRight: 18 }),
    choice: actionTile({ width: 106, bottomLeft: 4, bottomRight: 4 }),
  };
  for (const [name, data] of Object.entries(models)) {
    writeFileSync(join(root, name + '.obj'), data);
  }
  return Object.keys(models).length;
}
