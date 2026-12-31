import { expect, it } from 'vite-plus/test';

import { at, sampleEdge } from './curves';
import { arrakisBoard } from './geometry';

it('samples the same Arrakis boundaries as individual lookups, including both endpoints', () => {
  const board = arrakisBoard();
  for (const edge of board.edges) {
    const divisions = edge.kind === 'line' ? 1 : 128;
    const points = Array.from({ length: divisions + 1 }, (_, index) => at(board, edge, index / divisions));
    expect(sampleEdge(board, edge, divisions)).toEqual(points);
  }
});
