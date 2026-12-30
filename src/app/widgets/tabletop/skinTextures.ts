import { publicationFaceId, publishedPath } from '@shared/asset-publishing/publicationTargets';
import type { Board } from '@shared/boards/schema';
import { customSkinImageId, customSkinLookHash } from '@shared/boards/skins/customSkin';
import type { CustomSkinLook } from '@shared/boards/skins/customSkin';
import { SKINS, SKIN_IMAGE_SIZE } from '@shared/boards/skins/skinBasics';
import type { Skin } from '@shared/boards/skins/skinBasics';
import { skinFingerprint, skinOutline } from '@shared/boards/skins/skinOutline';
import type { SkinOutline } from '@shared/boards/skins/skinOutline';
import { DataTexture, LinearFilter, RGBAFormat, SRGBColorSpace, Texture, UnsignedByteType } from 'three';

import { drawCustomSkinPixels } from './drawCustomSkinPixels';
import { drawSkinPixels } from './drawSkinPixels';
import { tableImageFiles } from './tableImageFiles';

/*
 * A board's skin is an image made once when the board is saved (see src/shared/boards/skins), so the table only downloads it.
 * The image is named by the board's skin fingerprint, so a game that kept an older copy of its board finds the image of that copy.
 * A custom skin's image is made per board a ruleset pairs it with, and named by that fingerprint with the skin's look (customSkinImageId).
 * Where none has been published, as for a board saved moments ago or a story, the table draws it itself, in workers.
 */

/**
 * A skin ready to paint with.
 * `colour` says the image holds the board's colours themselves, as a custom skin's does;
 * a built-in skin's holds shading and relief over the board's own colours.
 */
type SkinTexture = Readonly<{ texture: Texture; colour: boolean; dispose: () => void }>;

/** A hold on a shared skin texture: it lives until its last holder lets go. `share` takes another hold on the same texture. */
export type SkinLease = Readonly<{ baked: Promise<SkinTexture>; release: () => void; share: () => SkinLease }>;

const fingerprints = new WeakMap<Board, Readonly<{ outline: SkinOutline; fingerprint: string }>>();

function boardSkinSource(board: Board) {
  let known = fingerprints.get(board);
  if (!known) {
    const outline = skinOutline(board);
    known = { outline, fingerprint: skinFingerprint(outline) };
    fingerprints.set(board, known);
  }
  return known;
}

/** One skin on one board: the id its image is published under, where that is served, and how to draw it here instead. */
type SkinSource = Readonly<{
  id: string;
  path: string;
  colour: boolean;
  draw: (signal: AbortSignal) => Promise<Uint8Array>;
}>;

/** A built-in skin by its name, or a custom one by the addresses of its images. */
function skinSource(board: Board, skin: Skin | CustomSkinLook): SkinSource {
  const { outline, fingerprint } = boardSkinSource(board);
  if (typeof skin === 'string') {
    const id = publicationFaceId(fingerprint, skin);
    return {
      id,
      path: publishedPath('board-skin', id),
      colour: false,
      draw: (signal) => drawSkinPixels(outline, skin, signal),
    };
  }
  const id = customSkinImageId(fingerprint, customSkinLookHash(skin));
  return {
    id,
    path: publishedPath('board-custom-skin', id),
    colour: true,
    draw: (signal) => drawCustomSkinPixels(outline, skin, signal),
  };
}

/** Where the published image of one of a board's skins is served. */
export function skinImagePath(board: Board, skin: Skin | CustomSkinLook) {
  return skinSource(board, skin).path;
}

/** A skin's bytes as the paint reads them: colours are stored as sRGB, shading and relief as plain numbers. */
function readAs<T extends Texture>(texture: T, colour: boolean): T {
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.generateMipmaps = false;
  if (colour) {
    texture.colorSpace = SRGBColorSpace;
  }
  texture.needsUpdate = true;
  return texture;
}

/**
 * Fetches a skin's published image and decodes it off the page's thread, byte for byte: no colour conversion, no premultiplied alpha.
 * Null when it has not been published.
 */
async function publishedSkin({ path, colour }: SkinSource, signal: AbortSignal): Promise<SkinTexture | null> {
  const file = await tableImageFiles.resolve(path);
  signal.throwIfAborted();
  let response = await fetch(file, { signal });
  if (!response.ok && file !== path) {
    tableImageFiles.failed({ source: path, file });
    response = await fetch(path, { signal });
  }
  if (!response.ok) {
    return null;
  }
  const image = await createImageBitmap(await response.blob(), {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
    imageOrientation: 'none',
  });
  if (image.width !== SKIN_IMAGE_SIZE || image.height !== SKIN_IMAGE_SIZE) {
    image.close();
    throw new Error(`The skin image is ${image.width}x${image.height}, not ${SKIN_IMAGE_SIZE}`);
  }
  /* Row 0 is the board's far side, which the paint reads at v = 0, as it reads a drawn skin's first row. */
  const texture = readAs(new Texture(image), colour);
  texture.flipY = false;
  return {
    texture,
    colour,
    dispose: () => {
      texture.dispose();
      image.close();
    },
  };
}

async function drawnSkin({ draw, colour }: SkinSource, signal: AbortSignal): Promise<SkinTexture> {
  const pixels = await draw(signal);
  const texture = readAs(
    new DataTexture(pixels, SKIN_IMAGE_SIZE, SKIN_IMAGE_SIZE, RGBAFormat, UnsignedByteType),
    colour
  );
  return { texture, colour, dispose: () => texture.dispose() };
}

async function loadSkin(source: SkinSource, signal: AbortSignal): Promise<SkinTexture> {
  const published = await publishedSkin(source, signal).catch((error: unknown) => {
    if (signal.aborted) {
      throw error;
    }
    console.warn('The board skin image could not be loaded; drawing it here instead', error);
    return null;
  });
  return published ?? (await drawnSkin(source, signal));
}

type SharedSkin = { baked: Promise<SkinTexture>; holders: number; stop: AbortController };

const sharedSkins = new Map<string, SharedSkin>();

function hold(key: string, held: SharedSkin): SkinLease {
  held.holders++;
  let released = false;
  return {
    baked: held.baked,
    share: () => hold(key, held),
    release: () => {
      if (released) {
        return;
      }
      released = true;
      held.holders--;
      if (held.holders === 0) {
        sharedSkins.delete(key);
        held.stop.abort();
        held.baked.then(
          (baked) => baked.dispose(),
          () => {
            /* Stopped before it finished; nothing was made. */
          }
        );
      }
    },
  };
}

/** Holds a board's skin texture, loading it unless another holder already has; release it once no longer drawn. */
export function leaseSkin(board: Board, skin: Skin | CustomSkinLook): SkinLease {
  const source = skinSource(board, skin);
  let shared = sharedSkins.get(source.id);
  if (!shared) {
    const stop = new AbortController();
    shared = { baked: loadSkin(source, stop.signal), holders: 0, stop };
    sharedSkins.set(source.id, shared);
  }
  return hold(source.id, shared);
}

const preloaded = new Set<string>();

/**
 * Asks the browser to fetch the board's skin images ahead, the built-in ones and the custom ones its game offers, once each and at low priority, so choosing a skin needs no download.
 * Only the bytes are fetched: decoding waits for the choice, so nothing big stays in memory.
 */
export function preloadSkins(board: Board, custom: readonly CustomSkinLook[] = []) {
  for (const skin of [...SKINS, ...custom]) {
    const { id, path } = skinSource(board, skin);
    if (preloaded.has(id)) {
      continue;
    }
    preloaded.add(id);
    void tableImageFiles
      .resolve(path)
      .then((file) => fetch(file, { priority: 'low' }))
      .catch(() => {
        /* Only a head start: the choice loads it again. */
      });
  }
}
