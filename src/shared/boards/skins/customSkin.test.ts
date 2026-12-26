import { describe, expect, test } from 'vite-plus/test';

import type { BoardSkinTexture } from '../skinTexture';
import { bakeCustomSkinPixels } from './bakeCustomSkinPixels';
import type { DecodedTexture } from './bakeCustomSkinPixels';
import { CustomSkinAsset, customSkinLookHash } from './customSkin';
import { SKIN_IMAGE_SIZE, TERRAIN_TYPES } from './skinBasics';

/* A texture whose every pixel names itself: red is the column, green the row, blue the terrain it stands for. */
function texture(width: number, height: number, tag: number): DecodedTexture {
  const pixels = new Uint8Array(width * height * 4);
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      pixels.set([column, row, tag, 255], (row * width + column) * 4);
    }
  }
  return { width, height, pixels };
}

const SAND = texture(3, 2, 10);
const ROCK = texture(5, 7, 20);
const STRONGHOLD = texture(2, 2, 30);
const POLAR = texture(4, 4, 40);

function fields(size: number, type: number) {
  return { size, types: new Int8Array(size * size).fill(type) };
}

const pixelAt = (out: Uint8Array, size: number, column: number, row: number) =>
  Array.from(out.subarray((row * size + column) * 4, (row * size + column) * 4 + 4));

describe('bakeCustomSkinPixels', () => {
  test('tiles each texture from the board square top-left corner, one texture pixel to one board pixel', () => {
    const size = SKIN_IMAGE_SIZE;
    const out = bakeCustomSkinPixels(fields(size, TERRAIN_TYPES.indexOf('sand')), {
      sand: SAND,
      rock: ROCK,
      stronghold: STRONGHOLD,
    });
    expect(pixelAt(out, size, 0, 0)).toEqual([0, 0, 10, 255]);
    expect(pixelAt(out, size, 2, 1)).toEqual([2, 1, 10, 255]);
    /* The next tile starts where the texture ends, in both directions. */
    expect(pixelAt(out, size, 3, 0)).toEqual([0, 0, 10, 255]);
    expect(pixelAt(out, size, 4, 3)).toEqual([1, 1, 10, 255]);
    expect(pixelAt(out, size, size - 1, size - 1)).toEqual([(size - 1) % 3, (size - 1) % 2, 10, 255]);
  });

  test('paints each terrain with its own texture and leaves pixels outside every territory transparent', () => {
    const size = SKIN_IMAGE_SIZE;
    const grid = fields(size, -1);
    grid.types[0] = TERRAIN_TYPES.indexOf('rock');
    grid.types[1] = TERRAIN_TYPES.indexOf('stronghold');
    const out = bakeCustomSkinPixels(grid, { sand: SAND, rock: ROCK, stronghold: STRONGHOLD });
    expect(pixelAt(out, size, 0, 0)).toEqual([0, 0, 20, 255]);
    expect(pixelAt(out, size, 1, 0)).toEqual([1, 0, 30, 255]);
    expect(pixelAt(out, size, 2, 0)).toEqual([0, 0, 0, 0]);
  });

  test('paints polar with sand when the skin has no polar texture, and with its own when it does', () => {
    const size = SKIN_IMAGE_SIZE;
    const polar = fields(size, TERRAIN_TYPES.indexOf('polar'));
    const without = bakeCustomSkinPixels(polar, { sand: SAND, rock: ROCK, stronghold: STRONGHOLD });
    expect(pixelAt(without, size, 5, 3)).toEqual([2, 1, 10, 255]);
    const own = bakeCustomSkinPixels(polar, { sand: SAND, rock: ROCK, stronghold: STRONGHOLD, polar: POLAR });
    expect(pixelAt(own, size, 5, 3)).toEqual([1, 3, 40, 255]);
  });

  test('a smaller field samples the same board layout at its pixel centres', () => {
    const size = SKIN_IMAGE_SIZE / 2;
    const out = bakeCustomSkinPixels(fields(size, TERRAIN_TYPES.indexOf('rock')), {
      sand: SAND,
      rock: ROCK,
      stronghold: STRONGHOLD,
    });
    /* Field pixel (c, r) covers board pixels 2c and 2c + 1, and reads the second. */
    expect(pixelAt(out, size, 0, 0)).toEqual([1, 1, 20, 255]);
    expect(pixelAt(out, size, 2, 3)).toEqual([0, 0, 20, 255]);
  });
});

const stored = (hash: string, source = 'https://images.example/texture.png'): BoardSkinTexture => ({
  url: `https://dune.zone/user-images/${hash.repeat(64)}.jpg`,
  source_url: source,
  width: 512,
  height: 512,
});

describe('customSkinLookHash', () => {
  const textures = { sand: stored('a'), rock: stored('b'), stronghold: stored('c') };

  test('names the images only, so the pasted addresses do not move it', () => {
    const repasted = { ...textures, sand: stored('a', 'https://elsewhere.example/sand.png') };
    expect(customSkinLookHash(repasted)).toBe(customSkinLookHash(textures));
  });

  test('a polar texture equal to the sand one looks the same as none, and a changed image looks different', () => {
    expect(customSkinLookHash({ ...textures, polar: stored('a') })).toBe(customSkinLookHash(textures));
    expect(customSkinLookHash({ ...textures, polar: stored('d') })).not.toBe(customSkinLookHash(textures));
    expect(customSkinLookHash({ ...textures, rock: stored('e') })).not.toBe(customSkinLookHash(textures));
  });
});

describe('CustomSkinAsset', () => {
  const skin = { name: 'Dusk', textures: { sand: stored('a'), rock: stored('b'), stronghold: stored('c') } };

  test('takes a skin whose textures are stored on our delivery origin, with polar optional', () => {
    expect(CustomSkinAsset.parse(skin)).toEqual(skin);
    expect(
      CustomSkinAsset.parse({ ...skin, textures: { ...skin.textures, polar: stored('d') } }).textures.polar
    ).toEqual(stored('d'));
  });

  test('refuses a texture served from anywhere else, or one carrying anything beside its path', () => {
    const elsewhere = { ...stored('a'), url: `https://images.example/user-images/${'a'.repeat(64)}.jpg` };
    expect(CustomSkinAsset.safeParse({ ...skin, textures: { ...skin.textures, sand: elsewhere } }).success).toBe(false);
    const queried = { ...stored('a'), url: `${stored('a').url}?v=1` };
    expect(CustomSkinAsset.safeParse({ ...skin, textures: { ...skin.textures, rock: queried } }).success).toBe(false);
    expect(CustomSkinAsset.safeParse({ ...skin, textures: { sand: stored('a'), rock: stored('b') } }).success).toBe(
      false
    );
  });
});
