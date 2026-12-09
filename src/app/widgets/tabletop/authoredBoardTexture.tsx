import { boardArtworkPaths, isBoardArtworkPath } from '@shared/boards/artwork';
import type { EmbeddedArtwork } from '@shared/boards/artwork';
import { CENTER, RADIUS } from '@shared/boards/geometry';
import type { Board } from '@shared/boards/schema';
import { boardTerritories } from '@shared/boards/territories';
import { renderToStaticMarkup } from 'react-dom/server';
import { SRGBColorSpace, Texture } from 'three';

import { BOARD_ARTWORK } from '@game/assets/board/artwork';
import { BoardArtwork } from '@game/assets/board/Board';

/* WebGPU clamps a sampler's anisotropy to what the device supports. */
const MAP_ANISOTROPY = 8;

function usableSvg(source: string): boolean {
  const parsed = new DOMParser().parseFromString(source, 'image/svg+xml');
  return parsed.documentElement.localName === 'svg' && !parsed.querySelector('parsererror');
}

/** The map as one SVG: territories, their artwork and the storm's sector lines (#2670). */
export function authoredBoardSvg(board: Board, artwork: Record<string, string>): string {
  return renderToStaticMarkup(
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="2048"
      height="2048"
      viewBox={`${CENTER[0] - RADIUS} ${CENTER[1] - RADIUS} ${RADIUS * 2} ${RADIUS * 2}`}
    >
      <BoardArtwork board={board} faces={boardTerritories(board)} artwork={artwork} sectorLines />
    </svg>
  );
}

/**
 * Inline images cannot depend on external SVG resources when the browser rasterizes their parent.
 * The artwork the game kept at creation comes first, then the bundled glyphs.
 * Only a game created before games kept their artwork fetches the rest.
 */
export async function authoredBoardTexture(
  board: Board,
  signal: AbortSignal,
  embedded: EmbeddedArtwork = []
): Promise<Texture> {
  const paths = boardArtworkPaths(board);
  const artwork: Record<string, string> = { ...BOARD_ARTWORK };
  for (const { path, svg } of embedded) {
    if (usableSvg(svg)) {
      artwork[path] = svg;
    }
  }
  await Promise.all(
    paths.map(async (path) => {
      if (artwork[path]) {
        return;
      }
      if (!isBoardArtworkPath(path)) {
        throw new Error('The board references unavailable artwork');
      }
      const response = await fetch(path, { signal });
      if (!response.ok) {
        throw new Error('The board artwork could not be loaded');
      }
      const source = await response.text();
      if (!usableSvg(source)) {
        throw new Error('The board artwork is not a usable SVG');
      }
      artwork[path] = source;
    })
  );
  signal.throwIfAborted();
  const svg = authoredBoardSvg(board, artwork);
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    signal.throwIfAborted();
    const texture = new Texture(image);
    texture.colorSpace = SRGBColorSpace;
    /* The table is mostly seen at an angle; without this, fine dashes such as the sector lines blur away or shimmer. */
    texture.anisotropy = MAP_ANISOTROPY;
    texture.needsUpdate = true;
    return texture;
  } finally {
    URL.revokeObjectURL(url);
  }
}
