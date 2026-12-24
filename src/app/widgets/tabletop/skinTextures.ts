import { publicationFaceId, publishedPath } from '@shared/asset-publishing/publicationTargets';
import type { Board } from '@shared/boards/schema';
import { SKINS, SKIN_IMAGE_SIZE } from '@shared/boards/skins/skinBasics';
import type { Skin } from '@shared/boards/skins/skinBasics';
import { skinFingerprint, skinOutline } from '@shared/boards/skins/skinOutline';
import type { SkinOutline } from '@shared/boards/skins/skinOutline';
import { DataTexture, LinearFilter, RGBAFormat, Texture, UnsignedByteType } from 'three';

import { drawSkinPixels } from './drawSkinPixels';

/*
 * A board's skin is an image made once when the board is saved (see src/shared/boards/skins), so the table only downloads it.
 * The image is named by the board's skin fingerprint, so a game that kept an older copy of its board finds the image of that copy.
 * Where none has been published, as for a board saved moments ago or a story, the table draws it itself, in workers.
 */

/** A skin ready to paint with. */
type SkinTexture = Readonly<{ texture: Texture; dispose: () => void }>;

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

/** Where the published image of one of a board's skins is served. */
export function skinImagePath(board: Board, skin: Skin) {
  return publishedPath('board-skin', publicationFaceId(boardSkinSource(board).fingerprint, skin));
}

/**
 * Fetches a skin's published image and decodes it off the page's thread, byte for byte: no colour conversion, no premultiplied alpha.
 * Null when it has not been published.
 */
async function publishedSkin(board: Board, skin: Skin, signal: AbortSignal): Promise<SkinTexture | null> {
  const response = await fetch(skinImagePath(board, skin), { signal });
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
  const texture = new Texture(image);
  texture.flipY = false;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return {
    texture,
    dispose: () => {
      texture.dispose();
      image.close();
    },
  };
}

async function drawnSkin(board: Board, skin: Skin, signal: AbortSignal): Promise<SkinTexture> {
  const pixels = await drawSkinPixels(boardSkinSource(board).outline, skin, signal);
  const texture = new DataTexture(pixels, SKIN_IMAGE_SIZE, SKIN_IMAGE_SIZE, RGBAFormat, UnsignedByteType);
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return { texture, dispose: () => texture.dispose() };
}

async function loadSkin(board: Board, skin: Skin, signal: AbortSignal): Promise<SkinTexture> {
  const published = await publishedSkin(board, skin, signal).catch((error: unknown) => {
    if (signal.aborted) {
      throw error;
    }
    console.warn('The board skin image could not be loaded; drawing it here instead', error);
    return null;
  });
  return published ?? (await drawnSkin(board, skin, signal));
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
export function leaseSkin(board: Board, skin: Skin): SkinLease {
  const key = publicationFaceId(boardSkinSource(board).fingerprint, skin);
  let shared = sharedSkins.get(key);
  if (!shared) {
    const stop = new AbortController();
    shared = { baked: loadSkin(board, skin, stop.signal), holders: 0, stop };
    sharedSkins.set(key, shared);
  }
  return hold(key, shared);
}

const preloaded = new Set<string>();

/**
 * Asks the browser to fetch the board's skin images ahead, once per board outline and at low priority, so choosing a skin needs no download.
 * Only the bytes are fetched: decoding waits for the choice, so nothing big stays in memory.
 */
export function preloadSkins(board: Board) {
  const { fingerprint } = boardSkinSource(board);
  if (preloaded.has(fingerprint)) {
    return;
  }
  preloaded.add(fingerprint);
  for (const skin of SKINS) {
    void fetch(skinImagePath(board, skin), { priority: 'low' }).catch(() => {
      /* Only a head start: the choice loads it again. */
    });
  }
}
