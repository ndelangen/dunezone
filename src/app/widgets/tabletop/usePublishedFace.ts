import { ImageFilesContext } from '@ui/content/imageFiles';
import { useCallback, useContext, useSyncExternalStore } from 'react';
import { SRGBColorSpace } from 'three';
import type { Texture } from 'three';

import { loadFaceTexture } from './cardFaceTexture';
import { sharedPublishedFaces } from './publishedFaceRetry';

/* Keep textures available for flips on this table without carrying them over to the next game. */
const standalone = {};
const textures = new WeakMap<object, ReturnType<typeof sharedPublishedFaces<Texture>>>();

function forTable(table: object) {
  let faces = textures.get(table);
  if (!faces) {
    faces = sharedPublishedFaces<Texture>({
      load: loadFaceTexture,
      prepare: (value) => {
        value.colorSpace = SRGBColorSpace;
        value.anisotropy = 8;
      },
      release: (value) => value.dispose(),
    });
    textures.set(table, faces);
  }
  return faces;
}

/*
 * Holds one published image and returns it once loaded. The shared store is the only source of truth, read through
 * useSyncExternalStore, so a face never draws a texture released while it showed another image, and a retried load
 * that lands later always re-renders it.
 */
export function usePublishedFace(href: string | undefined): Texture | undefined {
  const table = useContext(ImageFilesContext) ?? standalone;
  const subscribe = useCallback(
    (onChange: () => void) => (href ? forTable(table)(href, onChange) : () => undefined),
    [href, table]
  );
  const snapshot = useCallback(() => (href ? textures.get(table)?.peek(href) : undefined), [href, table]);
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}
