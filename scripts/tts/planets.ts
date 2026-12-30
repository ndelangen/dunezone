import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { turn } from './cases';

const steps = 40;

function domeRow(row: number) {
  const lines: string[] = [];
  const z = (2 * row) / steps - 1;
  for (let col = 0; col <= steps; col++) {
    const x = (2 * col) / steps - 1;
    const y = Math.min(1, Math.max(0, (1 - x * x - z * z) / 0.7));
    /* TTS reflects OBJ X when it imports a model. */
    lines.push(`v ${50 * x} ${(50 * y).toFixed(4)} ${50 * z}`, `vt ${1 - col / steps} ${row / steps}`);
  }
  return lines;
}

function joinRows(row: number) {
  const lines: string[] = [];
  const vertex = (i: number) => `${i}/${i}`;
  for (let col = 0; col < steps; col++) {
    const a = row * (steps + 1) + col + 1;
    const b = a + steps + 1;
    lines.push(`f ${vertex(a)} ${vertex(b)} ${vertex(b + 1)}`, `f ${vertex(a)} ${vertex(b + 1)} ${vertex(a + 1)}`);
  }
  return lines;
}

/**
 * Project the original illustration onto a shallow dome.
 * Keep the whole transparent canvas for rings, ships and other non-spherical worlds.
 */
export function generatePlanets(objRoot: string) {
  const directory = join(objRoot, 'planet');
  mkdirSync(directory, { recursive: true });
  const lines: string[] = [];
  for (let row = 0; row <= steps; row++) {
    lines.push(...domeRow(row));
  }
  for (let row = 0; row < steps; row++) {
    lines.push(...joinRows(row));
  }
  writeFileSync(join(directory, 'world.obj'), lines.join('\n') + '\n');
  /* A single flat top keeps stacks vertical, even on a world with rings. */
  writeFileSync(
    join(directory, 'support.obj'),
    turn(
      [
        [0, -4],
        [46, -4],
        [46, 50],
        [0, 50],
      ],
      32
    )
  );
  return 2;
}
