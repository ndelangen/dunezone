import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import sharp from 'sharp';

import { objAttribute } from './obj';

const top = 1.25;
const handRail = 6.9;
const cornerRadius = 1.55;
type Point = { x: number; z: number; nx: number; nz: number };
type Vector = [x: number, y: number, z: number];

/* The save embeds these same measurements for the hand zones and player pieces. */
export function tableDimensions(count: number) {
  /**
   * The far corner of a card well is 23.01 inches from the centre.
   * Allow 9.27 inches for the public row and keep its captions clear of that corner.
   */
  const radius = Math.max(32.75, 31 + ((count - 8) * 11) / 8);
  const scale = count <= 8 ? 1 : radius / (9.6 + 8.7 / Math.tan(Math.PI / count));
  const hub = radius - 4.55 * scale;
  const width = Math.min(10.25 * scale, hub * Math.sin(Math.PI / count) - 0.85 * scale);
  /**
   * The hidden area is a rectangle.
   * Its rear corners must sit on the collider even when a narrow wing uses one chord for its whole fillet.
   */
  const privateRear = handRail - Math.max(0, 8 + cornerRadius - width / scale);
  return { radius, scale, width, privateRear };
}

/**
 * Draw half a wing from the hand rail to the midpoint between two seats.
 * The inner fillet touches both the straight side and the circular center.
 */
function outline(count: number, collider: boolean) {
  const sector = Math.PI / count;
  const { radius, scale, width } = tableDimensions(count);
  const reach = radius + handRail * scale;
  const hub = radius - 4.55 * scale;
  const corner = cornerRadius * scale;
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
  /**
   * The simplified collider has a flat deck and tapers underneath.
   * Reserve one triangle per edge on each side so even a sixteen-wing collider stays below 255.
   */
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

/**
 * The opaque texture carries the old charcoal tint.
 * TTS still controls how much of the sky shows through the table with the model's alpha.
 */
const palette = {
  charcoal: [16, 17, 21],
  groove: [7, 8, 11],
  bronze: [139, 102, 66],
  satin: [164, 122, 80],
};
const finishes = Object.keys(palette);

/**
 * Each strip takes the finish at its lower edge.
 * The bronze bead sits inside the bevel, below the playing surface.
 * Following the outline normals keeps the inlay the same width around the concave corners between seats.
 */
const profile: [offset: number, height: number, angle: number, finish?: keyof typeof palette][] = [
  [0, top, 0],
  [0.055, 1.244, 18],
  [0.077, 1.191, 55, 'groove'],
  [0.092, 1.187, -17, 'groove'],
  [0.112, 1.206, -18, 'bronze'],
  [0.136, 1.204, 22, 'satin'],
  [0.162, 1.184, 48, 'bronze'],
  [0.179, 1.139, 65, 'bronze'],
  [0.193, 1.134, -12, 'groove'],
  [0.211, 1.145, 13, 'groove'],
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

type Band = { previous: number; start: number; texture: number; bottom: boolean };
type TableFaces = {
  count: number;
  center: number;
  base: number;
  faces: string[];
  normals: ReturnType<typeof objAttribute>;
};

function joinRings({ count, center, base, faces, normals }: TableFaces, { previous, start, texture, bottom }: Band) {
  function face([a, b, c]: [number, number, number], swatch = 1) {
    const ref = (i: number) => `${i}/${swatch}/${normals.forVertex(i)}`;
    faces.push(`f ${ref(a)} ${ref(b)} ${ref(c)}`);
  }
  for (let i = 0; i < count; i++) {
    const j = (i + 1) % count;
    if (!previous) {
      face([center, start + j, start + i]);
    } else {
      face([previous + i, previous + j, start + j], texture);
      face([previous + i, start + j, start + i], texture);
    }
    if (bottom) {
      face([base, start + i, start + j]);
    }
  }
}

export function tableObj(count: number, collider = false) {
  const points = outline(count, collider);
  const uv = collider ? ['vt 0.5 0.5'] : finishes.map((_, i) => `vt ${(i + 0.5) / finishes.length} 0.5`);
  const vertices: string[] = [];
  const normals = objAttribute();
  const faces: string[] = [];
  const round = (n: number) => Number(n.toFixed(5));
  function vertex([x, y, z]: Vector, [nx, ny, nz]: Vector) {
    vertices.push(`v ${round(x)} ${y} ${round(z)}`);
    normals.add(`vn ${round(nx)} ${round(ny)} ${round(nz)}`);
    return vertices.length;
  }
  const center = vertex([0, top, 0], [0, 1, 0]);
  const base = vertex([0, -top, 0], [0, -1, 0]);
  const table = { count: points.length, center, base, faces, normals };
  let previous = 0;
  for (const [offset, height, angle, finish = 'charcoal'] of collider ? profile.slice(0, 1) : profile) {
    const texture = finishes.indexOf(finish) + 1;
    const start = vertices.length + 1;
    const side = Math.sin((angle * Math.PI) / 180),
      up = Math.cos((angle * Math.PI) / 180);
    for (const { x, z, nx, nz } of points) {
      vertex([x + nx * offset, height, z + nz * offset], [nx * side, up, nz * side]);
    }
    joinRings(table, { previous, start, texture, bottom: collider || height === -top });
    previous = start;
  }
  return [...vertices, ...uv, ...normals.lines(), ...faces, ''].join('\n');
}

/**
 * TTS tints the white corners to match the dialog.
 * Cover the thin border outside the printed map.
 */
async function mapMask(root: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="768" height="768" viewBox="0 0 1000 1000">
    <path fill="white" fill-rule="evenodd" d="M0 0H1000V1000H0Z M3 500a497 497 0 1 1 994 0a497 497 0 1 1 -994 0Z"/>
  </svg>`;
  /* The starter and publisher need identical PNG bytes on macOS and Linux. */
  await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(join(root, 'map-mask.png'));
}

export async function generateTables(objRoot: string) {
  const root = join(objRoot, 'table');
  mkdirSync(root, { recursive: true });
  await mapMask(root);
  /* Sample the middle of each 16-pixel swatch to keep the fine bands distinct. */
  await sharp(Buffer.from(Object.values(palette).flat()), { raw: { width: finishes.length, height: 1, channels: 3 } })
    .resize(16 * finishes.length, 16, { kernel: 'nearest' })
    .png()
    .toFile(join(root, 'rail.png'));
  for (let count = 2; count <= 16; count++) {
    writeFileSync(join(root, `${count}.obj`), tableObj(count));
    writeFileSync(join(root, `${count}-collider.obj`), tableObj(count, true));
  }
  return 32;
}
