import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { crc32 } from 'node:zlib';

import sharp from 'sharp';

import { arrakisTerrain } from '../src/shared/boards/skins/arrakisTerrain';
import { fbm, worleyEdge } from '../src/shared/boards/skins/noise';
import { SKIN_IMAGE_SIZE, TERRAIN_TYPES } from '../src/shared/boards/skins/skinBasics';
import { SKIN_KIT_EXAMPLE_SIZE, SKIN_KIT_URL, skinKitExampleUrl } from '../src/shared/boards/skins/skinKit';
import { territoryLabels } from '../src/shared/boards/skins/terrainGrid';

/*
 * The custom skin kit: a zip a skin's creator downloads from the skin editor to make the four textures a skin needs.
 * It holds one example texture per terrain, ready to use or paint over, a guide to where each terrain sits on Arrakis, and a readme.
 * Beside the zip go small copies of the four examples, which the editor shows above the fields they fill.
 * Run `bun run skin-kit` after the Arrakis recording changes; `custom-skin-kit.test.ts` fails until the zip is made again.
 */

/** Where `public` holds a file the site serves at `url`. */
export const publicPath = (url: string) => resolve(import.meta.dirname, '../public', `.${url}`);

export const KIT_PATH = publicPath(SKIN_KIT_URL);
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

/** The readme as the kit holds it, for a recording `stamp`. */
export function readme(stamp: string) {
  const size = SKIN_IMAGE_SIZE;
  return `Dune Zone custom skin kit
=========================

A custom skin is four pictures: one each for sand, rock, stronghold and polar. Polar is optional;
left empty, the polar sink uses the sand picture.

The examples folder has one of each. They already work as a skin: host them at https:// addresses
and paste each address into its field in the skin editor. Better, paint over them or replace them
with your own pictures of the same size.

What is in the kit
------------------
examples/sand.jpg        The open desert.
examples/rock.jpg        The rock ridges and plateaus.
examples/stronghold.jpg  The ground of the five strongholds.
examples/polar.jpg       The polar sink at the centre.
guide.png                Arrakis with each terrain in a flat colour and the territories outlined,
                         to show where each picture is seen. Put it over your picture at half opacity
                         while painting if you want features to land in particular places.

Size
----
Every picture is ${size} by ${size} pixels, the board's square. A picture covers the board once,
starting from the top-left corner, and each terrain only shows its own picture inside its own
territories, so the rest of each picture is never seen. A smaller picture repeats across the board.
A larger one is scaled down until its longer side is ${size} pixels when it is stored, so make
yours exactly ${size} by ${size}. The board's territory tint is still drawn on top.

Skins are shared by every board a ruleset offers them on. On a board with another shape, a picture
still covers that board once, but its features will not line up with that board's territories.

Made from Arrakis recording ${stamp}.
`;
}

/** A picture of `size` square drawn pixel by pixel from `colour(x, y)`, as RGB. */
function paint(size: number, colour: (x: number, y: number) => readonly [number, number, number]) {
  const pixels = Buffer.alloc(size * size * 3);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      pixels.set(
        colour(x, y).map((channel) => Math.max(0, Math.min(255, Math.round(channel)))),
        (y * size + x) * 3
      );
    }
  }
  return pixels;
}

const shade = ([r, g, b]: readonly [number, number, number], by: number) => [r * by, g * by, b * by] as const;

/** The example textures: plain procedural pictures that read as each terrain under the board's tint. */
const EXAMPLES: Record<(typeof TERRAIN_TYPES)[number], (x: number, y: number) => readonly [number, number, number]> = {
  /* Wind ripples bent by broad dunes over fine grain. */
  sand: (x, y) => {
    const dunes = fbm(x / 420, y / 420, 3);
    const ripples = Math.sin((y + dunes * 260 + fbm(x / 90, y / 90, 2) * 18) / 9);
    return shade([218, 172, 108], 0.93 + dunes * 0.1 + ripples * 0.035 + fbm(x / 3, y / 3, 1) * 0.04);
  },
  /* Layered sandstone, its strata bent and worn. */
  rock: (x, y) => {
    const warp = fbm(x / 380, y / 380, 3) * 140;
    const strata = Math.sin((y + warp) / 23) * 0.5 + Math.sin((y + warp * 1.6) / 7) * 0.25;
    return shade([128, 88, 62], 0.86 + strata * 0.12 + fbm(x / 120, y / 120, 3) * 0.14 + fbm(x / 4, y / 4, 1) * 0.05);
  },
  /* Fitted paving stones with worn faces. */
  stronghold: (x, y) => {
    const joint = Math.min(1, worleyEdge(x / 70, y / 70, 0.6) * 10);
    return shade([104, 112, 142], (0.62 + joint * 0.38) * (0.95 + fbm(x / 40, y / 40, 3) * 0.12));
  },
  /* Wind-packed ice with faint fractures. */
  polar: (x, y) => {
    const fracture = Math.min(1, worleyEdge(x / 220, y / 220, 1) * 14);
    return shade([226, 234, 242], (0.93 + fracture * 0.07) * (0.97 + fbm(x / 300, y / 300, 4) * 0.06));
  },
};

/** The kit's files, in the order the zip lists them, and the small copy of each example the site serves beside the zip. */
async function kitFiles(): Promise<{
  files: { name: string; data: Buffer }[];
  thumbnails: { path: string; data: Buffer }[];
}> {
  const size = SKIN_IMAGE_SIZE;
  const faces = arrakisTerrain();
  const labels = territoryLabels(faces, size);
  const guide = Buffer.alloc(size * size * 3);
  for (let pixel = 0; pixel < size * size; pixel++) {
    const label = labels[pixel];
    const x = pixel % size;
    const border =
      (x + 1 < size && labels[pixel + 1] !== label) || (pixel + size < size * size && labels[pixel + size] !== label);
    if (border) {
      guide.fill(OUTLINE, pixel * 3, pixel * 3 + 3);
    } else if (label) {
      guide.set(GUIDE_COLOURS[faces[label - 1].type], pixel * 3);
    } else {
      guide.fill(OFF_BOARD, pixel * 3, pixel * 3 + 3);
    }
  }
  const raw = { raw: { width: size, height: size, channels: 3 as const } };
  const examples = await Promise.all(
    TERRAIN_TYPES.map(async (terrain) => {
      const pixels = paint(size, EXAMPLES[terrain]);
      return {
        terrain,
        full: await sharp(pixels, raw).jpeg({ quality: 82, mozjpeg: true }).toBuffer(),
        small: await sharp(pixels, raw)
          .resize(SKIN_KIT_EXAMPLE_SIZE, SKIN_KIT_EXAMPLE_SIZE)
          .jpeg({ quality: 78, mozjpeg: true })
          .toBuffer(),
      };
    })
  );
  return {
    files: [
      { name: 'README.txt', data: Buffer.from(readme(await recordingStamp())) },
      ...examples.map(({ terrain, full }) => ({ name: `examples/${terrain}.jpg`, data: full })),
      { name: 'guide.png', data: await sharp(guide, raw).png({ compressionLevel: 9 }).toBuffer() },
    ],
    thumbnails: examples.map(({ terrain, small }) => ({ path: publicPath(skinKitExampleUrl(terrain)), data: small })),
  };
}

/** A zip of stored entries with a fixed date, so the same files make the same bytes. PNGs are already compressed. */
function zip(files: readonly { name: string; data: Buffer }[]) {
  /* Method 0 (stored) and time 00:00 are the zeroes `Buffer.alloc` leaves; the date is 2026-01-01. */
  const DOS_DATE = ((2026 - 1980) << 9) | (1 << 5) | 1;
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const { name, data } of files) {
    const nameBytes = Buffer.from(name, 'utf8');
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04_03_4b_50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x08_00, 6);
    local.writeUInt16LE(DOS_DATE, 12);
    local.writeUInt32LE(crc32(data), 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    locals.push(local, nameBytes, data);
    /* The central record repeats the local header's fields from version needed through name length. */
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02_01_4b_50, 0);
    central.writeUInt16LE(20, 4);
    local.copy(central, 6, 4, 30);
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
  const { files, thumbnails } = await kitFiles();
  for (const { path, data } of [{ path: KIT_PATH, data: zip(files) }, ...thumbnails]) {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, data);
    console.log(`Wrote ${path}`);
  }
}
