import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import sharp from 'sharp';

/* The round troop wells use the same colours as the empty card slots. */
const bed = [24, 27, 34];
const inlay = [128, 104, 77];
export const wellTints = {
  bed: '#' + Buffer.from(bed).toString('hex'),
  inlay: '#' + Buffer.from(inlay).toString('hex'),
  ink: '#8D795B',
};

/**
 * Each band samples one swatch.
 * The lot has a wider, lighter champagne rim.
 */
const finishes = [
  bed,
  [8, 9, 13] /* groove */,
  [53, 49, 45] /* inner bevel */,
  inlay,
  [66, 58, 49] /* shoulder */,
  [37, 39, 45] /* outer bevel */,
  [9, 10, 14] /* edge */,
];

/* Half-width and height in hundredths of an inch, from the bed outwards. */
const profile = [
  [97, 0.4],
  [99, 0.4],
  [101, 5.5],
  [104, 5.5],
  [106, 5.5],
  [109, 2.2],
  [112, 0],
] as const;

function outline(x: number) {
  const z = x + 43;
  const cut = x - 86;
  return [
    [-x, -z + cut],
    [-x + cut, -z],
    [x - cut, -z],
    [x, -z + cut],
    [x, z - cut],
    [x - cut, z],
    [-x + cut, z],
    [-x, z - cut],
  ];
}

/**
 * The count display shares the tray's outline but has no physical piece or drop target.
 * The divider sits above the History action.
 */
function counts() {
  const bands = profile.map(([x], i) => {
    const points = outline(x)
      .map((point) => point.join(','))
      .join(' ');
    return `<polygon points="${points}" fill="rgb(${finishes[i]!.join(',')})"/>`;
  });
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="672" height="930" viewBox="-112 -155 224 310">
    ${bands.toReversed().join('')}
    <path d="M-83 86H-8 M8 86H83" stroke="${wellTints.inlay}" stroke-width="1.5"/>
    <path d="M0 82L5 86L0 90L-5 86Z" fill="${wellTints.ink}"/>
  </svg>`);
}

function tray() {
  const vertices: string[] = [];
  const uv = finishes.map((_, i) => `vt ${(i + 0.5) / finishes.length} 0.5`);
  const faces: string[] = [];
  function ring(x: number, y: number) {
    const first = vertices.length + 1;
    for (const [a, b] of outline(x)) {
      vertices.push(`v ${a} ${y} ${b}`);
    }
    return first;
  }
  function face(a: number, b: number, c: number, texture: number) {
    faces.push(`f ${a}/${texture} ${b}/${texture} ${c}/${texture}`);
  }
  let inner = ring(...profile[0]);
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
  for (const [i, [x, y]] of profile.slice(1).entries()) {
    band(ring(x, y), i + 2);
  }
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
  await sharp(counts()).png().toFile(join(root, 'counts.png'));
  return 4;
}
