import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';

import sharp from 'sharp';

import { arrakisTerrain } from '../src/shared/boards/skins/arrakisTerrain';
import { SKIN_IMAGE_SIZE, TERRAIN_TYPES } from '../src/shared/boards/skins/skinBasics';
import { territoryLabels } from '../src/shared/boards/skins/terrainGrid';

/*
 * The custom skin kit: a zip a skin's creator downloads from the skin editor to paint textures that line up with Arrakis.
 * It holds a coloured guide, an outline layer and one mask per terrain, each the size a texture covers the board at once, and a readme.
 * Run `bun run skin-kit` after the Arrakis recording changes; `custom-skin-kit.test.ts` fails until the zip is made again.
 */

export const KIT_PATH = resolve(import.meta.dirname, '../public/downloads/custom-skin-kit.zip');
const RECORDING_PATH = resolve(import.meta.dirname, '../src/shared/boards/skins/arrakisTerrain.json');

/** The readme names the recording it was made from, so a stale kit is caught without decoding its pictures. */
export async function recordingStamp() {
  return createHash('sha256')
    .update(await readFile(RECORDING_PATH))
    .digest('hex')
    .slice(0, 16);
}

const GUIDE_COLOURS: Record<(typeof TERRAIN_TYPES)[number], readonly [number, number, number]> = {
  sand: [222, 178, 110],
  rock: [140, 98, 72],
  stronghold: [96, 110, 150],
  polar: [228, 236, 244],
};
const OFF_BOARD = 40;
const OUTLINE = 20;

function readme(stamp: string) {
  const size = SKIN_IMAGE_SIZE;
  return `Dune Zone custom skin kit (Arrakis)
===================================

A custom skin paints the board with four textures: sand, rock, stronghold and polar.
Each texture is one image, pasted into the skin editor as an https:// address.

Size and tiling
---------------
Every picture in this kit is ${size} by ${size} pixels: the board's square, top-left corner first.
A texture repeats from the board's top-left corner, so an image of exactly ${size} by ${size}
covers the board once, and its pixels land where the same pixels sit in these pictures.
A smaller image repeats across the board; a larger one is cut off at the right and bottom.

What is in the kit
------------------
guide.png          The board with each terrain in its own flat colour and the territories outlined:
                   sand ${GUIDE_COLOURS.sand.join(',')}, rock ${GUIDE_COLOURS.rock.join(',')}, stronghold ${GUIDE_COLOURS.stronghold.join(',')}, polar ${GUIDE_COLOURS.polar.join(',')}.
outlines.png       The territory borders alone, black on transparent, to keep as a top layer while painting.
masks/<terrain>.png  White where that terrain is, black everywhere else. Load one as a selection or
                   layer mask to paint only that terrain.

How to use it
-------------
1. Open guide.png in your image editor and add outlines.png as a layer above it.
2. Paint each terrain on its own layer, using its mask to keep inside the lines.
3. Export each layer as its own ${size} by ${size} image (JPEG or PNG), host it at an https:// address,
   and paste the address into that terrain's field in the skin editor.

A texture only needs to look right where its terrain is: everything outside the mask is never shown.
Leave polar empty to use the sand texture there. The board's territory tint is still drawn on top.

Skins are shared by every board a ruleset offers them on. On a board with another shape, a board-sized
picture still covers that board once, but its features will not line up with that board's territories.

Made from Arrakis recording ${stamp}.
`;
}

/** The kit's files, in the order the zip lists them. */
async function kitFiles(): Promise<{ name: string; data: Buffer }[]> {
  const size = SKIN_IMAGE_SIZE;
  const faces = arrakisTerrain();
  const labels = territoryLabels(faces, size);
  const guide = Buffer.alloc(size * size * 3);
  const outlines = Buffer.alloc(size * size * 4);
  const masks = Object.fromEntries(TERRAIN_TYPES.map((terrain) => [terrain, Buffer.alloc(size * size)]));
  for (let pixel = 0; pixel < size * size; pixel++) {
    const label = labels[pixel];
    const x = pixel % size;
    const border =
      (x + 1 < size && labels[pixel + 1] !== label) || (pixel + size < size * size && labels[pixel + size] !== label);
    if (label) {
      const terrain = faces[label - 1].type;
      masks[terrain][pixel] = 255;
      guide.set(GUIDE_COLOURS[terrain], pixel * 3);
    } else {
      guide.fill(OFF_BOARD, pixel * 3, pixel * 3 + 3);
    }
    if (border) {
      guide.fill(OUTLINE, pixel * 3, pixel * 3 + 3);
      outlines[pixel * 4 + 3] = 255;
    }
  }
  const png = (data: Buffer, channels: 1 | 3 | 4) =>
    sharp(data, { raw: { width: size, height: size, channels } })
      .png({ compressionLevel: 9 })
      .toBuffer();
  return [
    { name: 'README.txt', data: Buffer.from(readme(await recordingStamp())) },
    { name: 'guide.png', data: await png(guide, 3) },
    { name: 'outlines.png', data: await png(outlines, 4) },
    ...(await Promise.all(
      TERRAIN_TYPES.map(async (terrain) => ({ name: `masks/${terrain}.png`, data: await png(masks[terrain], 1) }))
    )),
  ];
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xed_b8_83_20 ^ (c >>> 1) : c >>> 1;
  }
  return c >>> 0;
});

function crc32(data: Buffer) {
  let c = 0xff_ff_ff_ff;
  for (const byte of data) {
    c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xff_ff_ff_ff) >>> 0;
}

/** A zip of stored entries with a fixed date, so the same files make the same bytes. PNGs are already compressed. */
function zip(files: readonly { name: string; data: Buffer }[]) {
  const DOS_TIME = 0;
  const DOS_DATE = ((2026 - 1980) << 9) | (1 << 5) | 1;
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const { name, data } of files) {
    const nameBytes = Buffer.from(name, 'utf8');
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04_03_4b_50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x08_00, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt16LE(DOS_TIME, 10);
    local.writeUInt16LE(DOS_DATE, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    locals.push(local, nameBytes, data);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02_01_4b_50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x08_00, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt16LE(DOS_TIME, 12);
    central.writeUInt16LE(DOS_DATE, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBytes.length, 28);
    central.writeUInt32LE(offset, 42);
    centrals.push(central, nameBytes);
    offset += 30 + nameBytes.length + data.length;
  }
  const centralSize = centrals.reduce((sum, part) => sum + part.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06_05_4b_50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, ...centrals, end]);
}

if (import.meta.main) {
  await mkdir(dirname(KIT_PATH), { recursive: true });
  await writeFile(KIT_PATH, zip(await kitFiles()));
  console.log(`Wrote ${KIT_PATH}`);
}
