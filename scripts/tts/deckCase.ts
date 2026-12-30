import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/* Each strip takes a single swatch from the table's rail.png. */
const finishes = ['charcoal', 'groove', 'bronze', 'satin'] as const;
type Band = [inset: number, height: number, finish?: (typeof finishes)[number]];

/**
 * The lid sits inside the rim.
 * Continue down the shoulder, through the joint between the lid and the body, and around the foot to the felt.
 */
const shell: Band[] = [
  [0.19, 0.56],
  [0.17, 0.56, 'bronze'],
  [0.13, 0.56],
  [0.1, 0.6, 'groove'],
  [0.064, 0.6, 'satin'],
  [0.02, 0.566, 'bronze'],
  [0, 0.53],
  [0, 0.41],
  [0.03, 0.39, 'bronze'],
  [0.03, 0.365, 'groove'],
  [0, 0.345],
  [0, 0.095],
  [0, 0.065, 'bronze'],
  [0.065, 0],
];
const hull: Band[] = [
  [0.064, 0.6],
  [0, 0.53],
  [0, 0.065],
  [0.065, 0],
];

function model(profile: Band[]) {
  const vertices: string[] = [];
  const uv = finishes.map((_, i) => `vt ${(i + 0.5) / finishes.length} 0.5`);
  const faces: string[] = [];
  function face(a: number, b: number, c: number, texture = 1) {
    faces.push(`f ${a}/${texture} ${b}/${texture} ${c}/${texture}`);
  }
  function cap(first: number, lid: boolean) {
    for (let i = 1; i < 7; i++) {
      const a = first + i;
      if (lid) {
        face(first, a + 1, a);
      } else {
        face(first, a, a + 1);
      }
    }
  }
  function band(first: number, texture: number) {
    for (let i = 0; i < 8; i++) {
      const a = first + i;
      const b = first + ((i + 1) % 8);
      face(a - 8, b - 8, b, texture);
      face(a - 8, b, a, texture);
    }
  }
  for (const [index, [inset, y, finish = 'charcoal']] of profile.entries()) {
    const first = vertices.length + 1;
    const x = 1.08 - inset;
    const z = 1.4 - inset;
    /* Clip the corners to match the adjacent card wells. */
    const cut = 0.21 - inset * (2 - Math.SQRT2);
    for (const [a, b] of [
      [-x, cut - z],
      [cut - x, -z],
      [x - cut, -z],
      [x, cut - z],
      [x, z - cut],
      [x - cut, z],
      [cut - x, z],
      [-x, z - cut],
    ]) {
      vertices.push(`v ${a.toFixed(5)} ${y} ${b.toFixed(5)}`);
    }
    if (index === 0 || index === profile.length - 1) {
      cap(first, index === 0);
    }
    if (index > 0) {
      band(first, finishes.indexOf(finish) + 1);
    }
  }
  return [...vertices, ...uv, ...faces, ''].join('\n');
}

export function generateDeckCase(objRoot: string) {
  const root = join(objRoot, 'cases');
  mkdirSync(root, { recursive: true });
  writeFileSync(join(root, 'deck.obj'), model(shell));
  writeFileSync(join(root, 'deck-collider.obj'), model(hull));
  return 2;
}
