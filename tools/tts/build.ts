import { readFileSync } from 'node:fs';

import { guidePages } from '../../scripts/tts/guide-pages';
import { copperplate } from '../../scripts/tts/letters';
import { digestOf, OBJ_INPUTS } from '../../scripts/tts/media';
import { gameAssetColors } from '../../src/shared/play/assetColors';
import { SPICE_STRENGTH_TIERS, KISS_FREE_TROOPS, KISS_DIAL_CAP } from '../../src/shared/play/battleDialing';

/* A save contains one Global chunk. Its modules share no globals with imported objects. */
function source(name: string) {
  return readFileSync(new URL(name + '.lua', import.meta.url), 'utf8');
}

const colors = [
  'White',
  'Red',
  'Orange',
  'Green',
  'Blue',
  'Purple',
  'Yellow',
  'Teal',
  'Brown',
  'Pink',
  'Navy',
  'Pine',
  'Mint',
  'Tan',
  'Sky',
  'Plum',
];
const host = {
  Name: 'HandTrigger',
  FogColor: 'White',
  Locked: true,
  GMNotes: 'dz:hand',
  Transform: { posX: 0, posY: 5.25, posZ: -36, rotX: 0, rotY: 0, rotZ: 0, scaleX: 15, scaleY: 7, scaleZ: 1 },
};

const dialRules = { tiers: SPICE_STRENGTH_TIERS, kissFree: KISS_FREE_TROOPS, kissCap: KISS_DIAL_CAP };
// The wheel uses the generated texture. Its source revision also exists in a clean checkout.
const mediaVersion = digestOf([
  ...OBJ_INPUTS.filter((path) => path !== 'public/image/texture/004.jpg'),
  'src/shared/media/map.generated.ts',
  'workers/publisher/tts-shield.ts',
]).slice(0, 20);
const script = [
  `local mediaVersion = "?v=${mediaVersion}"`,
  'local api = "https://dune.zone/api/tts/v1/"',
  'local available = {' + colors.map((color) => JSON.stringify(color)).join(',') + '}',
  'local seats = {}',
  'local gameColors = JSON.decode([====[' + JSON.stringify(gameAssetColors) + ']====])',
  'local letters = JSON.decode([====[' + JSON.stringify(await copperplate()) + ']====])',
  'local dialRules = JSON.decode([====[' + JSON.stringify(dialRules) + ']====])',
  'local guidePages = JSON.decode([====[' +
    JSON.stringify(Object.fromEntries(guidePages.map(({ id }, index) => [id, index]))) +
    ']====])',
  'local sheetId = 100',
  'local function nextDeckId() sheetId = sheetId + 1 return sheetId end',
  ...[
    'Tabletop',
    'Pieces',
    'Sheets',
    'Shield',
    'Payments',
    'Alliance',
    'Kit',
    'Dialing',
    'Forces',
    'Readout',
    'Wheel',
    'Tanks',
    'Terrain',
    'Weather',
    'Lettering',
    'Storm',
    'Bidder',
    'Decks',
    'Layout',
    'Order',
    'Result',
    'Phase',
    'Prediction',
    'Opening',
    'Welcome',
    'Rulebooks',
    'Draft',
    'Swapping',
  ].map(
    (name) =>
      'local ' + name + ' = (function()\n' + source(name === 'Tabletop' ? 'table' : name.toLowerCase()) + '\nend)()'
  ),
  source('global'),
].join('\n');

process.stdout.write(
  JSON.stringify({
    SaveName: 'Dune Zone',
    GameMode: 'Dune Zone',
    GameType: 'Game',
    Table: 'Table_None',
    Sky: 'Sky_Museum',
    Gravity: 0.5,
    PlayArea: 0.5,
    Hands: { Enable: true, DisableUnused: false, Hiding: 0 },
    LuaScript: script,
    ObjectStates: [host],
  })
);
