import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import sharp from 'sharp';

// The round troop wells use the same colours as the empty card slots.
const bed = [24, 27, 34];
const inlay = [128, 104, 77];
export const wellTints = {
  bed: '#' + Buffer.from(bed).toString('hex'),
  inlay: '#' + Buffer.from(inlay).toString('hex'),
  ink: '#8D795B',
};

// Each band samples one swatch. The lot has a wider, lighter champagne rim.
const finishes = [
  bed,
  [8, 9, 13], // groove
  [53, 49, 45], // inner bevel
  inlay,
  [66, 58, 49], // shoulder
  [37, 39, 45], // outer bevel
  [9, 10, 14], // edge
];

// Hundredths of an inch. The card covers the inlaid emblem in the centre.
function tray() {
  const vertices: string[] = [];
  const uv = finishes.map((_, i) => `vt ${(i + 0.5) / finishes.length} 0.5`);
  const faces: string[] = [];
  function ring(x: number, y: number) {
    const z = x + 43;
    const front = -z;
    const cut = x - 86;
    const first = vertices.length + 1;
    for (const [a, b] of [
      [-x, front + cut],
      [-x + cut, front],
      [x - cut, front],
      [x, front + cut],
      [x, z - cut],
      [x - cut, z],
      [-x + cut, z],
      [-x, z - cut],
    ]) {
      vertices.push(`v ${a} ${y} ${b}`);
    }
    return first;
  }
  function face(a: number, b: number, c: number, texture: number) {
    faces.push(`f ${a}/${texture} ${b}/${texture} ${c}/${texture}`);
  }
  let inner = ring(97, 0.4);
  for (let i = 1; i < 7; i++) {
    face(inner, inner + i + 1, inner + i, 1);
  }
  function band(outer: number, texture: number) {
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      face(inner + i, inner + j, outer + j, texture);
      face(inner + i, outer + j, outer + i, texture);
    }
    inner = outer;
  }
  band(ring(99, 0.4), 2);
  band(ring(101, 5.5), 3);
  band(ring(104, 5.5), 4);
  band(ring(106, 5.5), 5);
  band(ring(109, 2.2), 6);
  band(ring(112, 0), 7);
  return [...vertices, ...uv, ...faces, ''].join('\n');
}

export async function generateWells(objRoot: string) {
  const root = join(objRoot, 'wells');
  mkdirSync(root, { recursive: true });
  writeFileSync(join(root, 'tray.obj'), tray());
  const lot = finishes.slice();
  lot[3] = [255, 230, 171];
  lot[4] = [200, 158, 96];
  for (const [name, palette] of Object.entries({ tray: finishes, lot })) {
    await sharp(Buffer.from(palette.flat()), { raw: { width: palette.length, height: 1, channels: 3 } })
      .resize(16 * palette.length, 16, { kernel: 'nearest' })
      .png()
      .toFile(join(root, name + '.png'));
  }
  return 3;
}
