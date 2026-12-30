import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { GEAR_OUTLINE } from '../../src/shared/assets/tokenOutline';
import { texturedMesh } from './obj';

/** Cut the published square print on the same ten-tooth outline as Play. */
export function generateTech(objRoot: string) {
  const mesh = texturedMesh();
  const round = (n: number) => Number(n.toFixed(6));
  const vertex = (x: number, y: number, z: number, side: number) => {
    /**
     * TTS mirrors X on import.
     * Flipping the token reverses X once more.
     */
    const u = 0.5 - (side * x) / 2;
    const v = 0.5 + z / 2;
    return mesh.vertex({
      point: `v ${round(x)} ${y} ${round(z)}`,
      texture: side ? `vt ${round(u)} ${round(v)}` : 'vt 0.075 0.925',
    });
  };
  const ring = (radius: number, y: number, side: number) => {
    const first = mesh.nextVertex();
    for (const [right, down] of GEAR_OUTLINE) {
      vertex(-radius * right, y, -radius * down, side);
    }
    return (i: number) => first + (i % GEAR_OUTLINE.length);
  };

  /**
   * Leave the bottom flat.
   * Run the print over a narrow bevel at the top.
   */
  const bottom = ring(1, -0.05, -1);
  const foot = ring(1, -0.05, 0);
  const wall = ring(1, 0.036, 0);
  const edge = ring(1, 0.036, 1);
  const top = ring(0.986, 0.05, 1);
  const front = vertex(0, 0.05, 0, 1);
  const back = vertex(0, -0.05, 0, -1);
  for (let i = 0; i < GEAR_OUTLINE.length; i++) {
    const j = i + 1;
    mesh.face([back, bottom(i), bottom(j)]);
    mesh.face([foot(i), wall(i), wall(j)]);
    mesh.face([foot(i), wall(j), foot(j)]);
    mesh.face([edge(i), top(i), top(j)]);
    mesh.face([edge(i), top(j), edge(j)]);
    mesh.face([front, top(j), top(i)]);
  }

  const root = join(objRoot, 'cases');
  mkdirSync(root, { recursive: true });
  writeFileSync(join(root, 'tech.obj'), mesh.source());
  return 1;
}
