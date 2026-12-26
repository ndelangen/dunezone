import { useEffect, useRef } from 'react';

import styles from './SkinBoardPreview.module.css';
import type { SkinPreviewTextures } from './skinPreviewPixels';

/* The drawing brings Arrakis's outlines with it, so it loads once a preview is on screen rather than with every page that can show a face. */
const loadDrawing = () => import('./skinPreviewPixels');

/* Pixels along each side of the drawing: the large preview at half the published image's size, a tile's face far smaller. */
const DETAIL_SIZE = { large: 1024, small: 256 };

/**
 * A custom board skin on the Arrakis board, seen from above.
 * Callers own which image paints each terrain;
 * this owns the drawing, which tiles every image from the board's top-left corner exactly as the published skin does, and paints a terrain without an image a flat grey.
 * It fills the width it is given and is always square.
 */
export function SkinBoardPreview({
  name,
  textures,
  detail = 'large',
}: {
  /** The skin's name, for the picture's accessible name. */
  name: string;
  textures: SkinPreviewTextures;
  /** `small` draws fewer pixels, for a face shown at tile size. */
  detail?: keyof typeof DETAIL_SIZE;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const size = DETAIL_SIZE[detail];
  const { sand, rock, stronghold, polar } = textures;

  useEffect(() => {
    let current = true;
    void loadDrawing()
      .then(({ skinPreviewPixels }) => skinPreviewPixels(size, { sand, rock, stronghold, polar }))
      .then((pixels) => {
        const context = canvas.current?.getContext('2d');
        if (current && context) {
          context.putImageData(new ImageData(new Uint8ClampedArray(pixels), size, size), 0, 0);
        }
      });
    return () => {
      current = false;
    };
  }, [size, sand, rock, stronghold, polar]);

  return (
    <canvas
      ref={canvas}
      className={styles.board}
      width={size}
      height={size}
      role="img"
      aria-label={`${name} on the Arrakis board`}
    />
  );
}
