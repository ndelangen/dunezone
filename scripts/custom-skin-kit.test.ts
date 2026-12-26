import { readFile } from 'node:fs/promises';

import { describe, expect, it } from 'vitest';

import { KIT_PATH, recordingStamp } from './custom-skin-kit';

/* The kit's readme names the Arrakis recording it was drawn from; a new recording needs `bun run skin-kit`. */
describe('custom skin kit', () => {
  it('was made from the current Arrakis recording', async () => {
    const kit = await readFile(KIT_PATH);
    expect(kit.includes(`Made from Arrakis recording ${await recordingStamp()}.`)).toBe(true);
  });

  it('holds the readme, guide, outlines and one mask per terrain', async () => {
    const kit = (await readFile(KIT_PATH)).toString('latin1');
    for (const name of [
      'README.txt',
      'guide.png',
      'outlines.png',
      'masks/sand.png',
      'masks/rock.png',
      'masks/stronghold.png',
      'masks/polar.png',
    ]) {
      expect(kit).toContain(name);
    }
  });
});
