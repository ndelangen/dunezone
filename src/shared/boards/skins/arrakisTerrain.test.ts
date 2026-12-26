import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { expect, test } from 'vite-plus/test';

import { arrakisBoard } from '../geometry';
import { boardTerritories } from '../territories';
import { arrakisTerrain, recordedTerritory } from './arrakisTerrain';
import recorded from './arrakisTerrain.json';
import { skinFields } from './boardFields';
import { terrainTypeGrid } from './terrainGrid';

const board = arrakisBoard();
const fromBoard = boardTerritories(board).map((face) => recordedTerritory(board.properties[face.key].type, face.rings));

/* Run with RECORD_ARRAKIS_TERRAIN=1 after the bundled board changes, then format the recording. */
if (process.env.RECORD_ARRAKIS_TERRAIN) {
  writeFileSync(resolve(import.meta.dirname, 'arrakisTerrain.json'), `${JSON.stringify(fromBoard)}\n`);
}

test.skipIf(Boolean(process.env.RECORD_ARRAKIS_TERRAIN))('the recorded Arrakis terrain is the bundled board', () => {
  expect(recorded).toEqual(fromBoard);
});

/* The sizes a skin preview draws at; the recording's rounding must not move a single pixel of either. */
test.skipIf(Boolean(process.env.RECORD_ARRAKIS_TERRAIN)).each([256, 1024])(
  'the recording fills a %i pixel grid exactly as the board does',
  (size) => {
    expect(terrainTypeGrid(arrakisTerrain(), size)).toEqual(skinFields(board, size, 1).types);
  }
);
