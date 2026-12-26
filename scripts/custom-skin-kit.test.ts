import { readFile } from 'node:fs/promises';

import sharp from 'sharp';
import { describe, expect, it } from 'vite-plus/test';

import { TERRAIN_TYPES } from '../src/shared/boards/skins/skinBasics';
import { SKIN_KIT_EXAMPLE_SIZE, skinKitExampleUrl } from '../src/shared/boards/skins/skinKit';
import { KIT_PATH, publicPath, readme, recordingStamp } from './custom-skin-kit';

/** The kit's entries, read through its central directory the way an unzip tool finds them. */
async function kitEntries() {
  const kit = await readFile(KIT_PATH);
  const end = kit.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const count = kit.readUInt16LE(end + 10);
  const entries = new Map<string, Buffer>();
  let at = kit.readUInt32LE(end + 16);
  for (let i = 0; i < count; i++) {
    const method = kit.readUInt16LE(at + 10);
    const size = kit.readUInt32LE(at + 20);
    const nameLength = kit.readUInt16LE(at + 28);
    const local = kit.readUInt32LE(at + 42);
    const name = kit.toString('utf8', at + 46, at + 46 + nameLength);
    expect(method, `${name} is stored`).toBe(0);
    const dataStart = local + 30 + kit.readUInt16LE(local + 26) + kit.readUInt16LE(local + 28);
    entries.set(name, kit.subarray(dataStart, dataStart + size));
    at += 46 + nameLength;
  }
  return entries;
}

/* The kit's readme names the Arrakis recording it was drawn from; a new recording or readme needs `bun run skin-kit`. */
describe('custom skin kit', () => {
  it('was made from the current Arrakis recording and readme', async () => {
    const held = (await kitEntries()).get('README.txt')?.toString('utf8');
    expect(held).toBe(readme(await recordingStamp()));
  });

  it('holds the readme, one example texture per terrain and the guide', async () => {
    const entries = await kitEntries();
    expect([...entries.keys()]).toEqual([
      'README.txt',
      'examples/sand.jpg',
      'examples/rock.jpg',
      'examples/stronghold.jpg',
      'examples/polar.jpg',
      'guide.png',
    ]);
    for (const [name, data] of entries) {
      if (name.endsWith('.jpg')) {
        expect(data.readUInt16BE(0), name).toBe(0xff_d8);
      }
      if (name.endsWith('.png')) {
        expect(data.subarray(1, 4).toString('latin1'), name).toBe('PNG');
      }
    }
  });

  it('has a small copy of each example beside the zip, for the pages that show them', async () => {
    for (const terrain of TERRAIN_TYPES) {
      const { format, width, height } = await sharp(publicPath(skinKitExampleUrl(terrain))).metadata();
      expect({ format, width, height }, terrain).toEqual({
        format: 'jpeg',
        width: SKIN_KIT_EXAMPLE_SIZE,
        height: SKIN_KIT_EXAMPLE_SIZE,
      });
    }
  });
});
