import { describe, expect, it } from 'vite-plus/test';

import {
  BOARD_ARTWORK_MAX_LENGTH,
  BOARD_ARTWORK_MAX_TOTAL,
  embedBoardArtwork,
  isBoardArtworkPath,
  storedArtworkBytes,
} from './artwork';

const svg = '<svg xmlns="http://www.w3.org/2000/svg"/>';
const board = (...paths: string[]) => ({
  properties: { a: { decals: paths.map((artwork) => ({ artwork })) }, b: { decals: [{ artwork: paths[0] ?? '' }] } },
});

describe('embedBoardArtwork', () => {
  it('reads each path once and keeps what reads as an SVG', async () => {
    const asked: string[] = [];
    const kept = await embedBoardArtwork(board('/vector/icon/city.svg', '/vector/troop/a.svg'), async (path) => {
      asked.push(path);
      return path === '/vector/icon/city.svg' ? `<?xml version="1.0"?>\n${svg}` : 'not found';
    });
    expect(asked).toEqual(['/vector/icon/city.svg', '/vector/troop/a.svg']);
    expect(kept).toEqual([{ path: '/vector/icon/city.svg', svg: `<?xml version="1.0"?>\n${svg}` }]);
  });

  it('never reads a path outside /vector/, and leaves out a failed or oversized read', async () => {
    const asked: string[] = [];
    const kept = await embedBoardArtwork(
      board('/vector/../secret.svg', 'https://elsewhere/x.svg', '/vector/big.svg', '/vector/broken.svg'),
      async (path) => {
        asked.push(path);
        if (path === '/vector/broken.svg') {
          throw new Error('offline');
        }
        return `<svg>${'x'.repeat(BOARD_ARTWORK_MAX_LENGTH)}</svg>`;
      }
    );
    expect(asked).toEqual(['/vector/big.svg', '/vector/broken.svg']);
    expect(kept).toEqual([]);
  });
});

describe('the artwork budget', () => {
  it('keeps artwork in board order until the next would pass the total, leaving the rest to the page', async () => {
    const big = `<svg>${'x'.repeat(BOARD_ARTWORK_MAX_LENGTH - 20)}</svg>`;
    const paths = Array.from({ length: 6 }, (_, index) => `/vector/decal/${index}.svg`);
    const kept = await embedBoardArtwork(board(...paths), async () => big);
    expect(kept.map((entry) => entry.path)).toEqual(
      paths.slice(0, Math.floor(BOARD_ARTWORK_MAX_TOTAL / storedArtworkBytes(big)))
    );
  });
});

describe('isBoardArtworkPath', () => {
  it('accepts bundled vector files only', () => {
    expect(isBoardArtworkPath('/vector/icon/city.svg')).toBe(true);
    expect(isBoardArtworkPath('/vector/icon/../../x.svg')).toBe(false);
    expect(isBoardArtworkPath('/published/x.svg')).toBe(false);
  });
});
