import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { turn } from './cases';

/** Draft pieces scale in diameter. Their flat underside stays 0.125 inches below the origin. */
export function generateMedals(objRoot: string) {
  const directory = join(objRoot, 'medal');
  mkdirSync(directory, { recursive: true });

  /* The narrow groove holds the thread of gold on a selected faction. */
  const face = turn(
    [
      [0, -0.125],
      [0.943, -0.125],
      [0.989, -0.093],
      [1, -0.066],
      [1, 0.074],
      [0.987, 0.097],
      [0.948, 0.125],
      [0.927, 0.125],
      [0.913, 0.106],
      [0.899, 0.106],
      [0.885, 0.117],
      [0, 0.117],
    ],
    80
  );
  writeFileSync(join(directory, 'face.obj'), face);

  /* The cylinder covers the centre so picking works through the gaps in a crest. */
  const collider = turn(
    [
      [0, -0.125],
      [0.989, -0.125],
      [0.989, 0.125],
      [0, 0.125],
    ],
    24
  );
  writeFileSync(join(directory, 'collider.obj'), collider);
  return 2;
}
