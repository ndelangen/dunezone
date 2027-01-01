import { createHash } from 'node:crypto';

import rasterLock from '../../media/raster.lock.json';
import { pointer, timerArcs } from '../../scripts/tts/bidDial';
import { bidType } from '../../scripts/tts/bidType';
import { guidePages } from '../../scripts/tts/guide-pages';
import { copperplate } from '../../scripts/tts/letters';
import { prepareTableAssets } from '../../scripts/tts/media';
import { rimHeight, rimTints, stationDistance } from '../../scripts/tts/rim';
import { stormArt } from '../../scripts/tts/storm';
import { wellTints } from '../../scripts/tts/wells';
import { tableDimensions } from '../../scripts/tts/table';
import { fallbackCoverPaths, tableFileManifest } from '../../scripts/tts/table-file-manifest';
import { tanksPad } from '../../scripts/tts/vats';
import { PLANET } from '../../src/shared/assetIds';
import { BOARD_FRAME_SIZE } from '../../src/shared/boards/markup';
import { DEFAULT_PHASE_PRIORITY, SETUP_PHASE_TARGETS } from '../../src/shared/factions/extraPhases';
import { resolveAsset } from '../../src/shared/media/resolveAsset';
import { BATTLE_COUNTDOWN_MS } from '../../src/shared/play/battle';
import { DEFAULT_LAST_TURN } from '../../src/shared/play/lastTurn';
import { TABLE_PHASES } from '../../src/shared/play/phases';
import { TRAITORS_PER_PLAYER } from '../../src/shared/play/setup';
import { spiceBankSlot, SPICE_SPAWN_MAX } from '../../src/shared/play/spiceBank';
import { TABLE_SEAT_COUNTS, TABLE_SECTOR_COUNT, tableSeatSectorIndices } from '../../src/shared/play/tableSettings';
import { TABLE_FILE_PREFIX } from '../../src/shared/tableFiles';
import { luaLicense, runtimeLua } from './compileLua';
import { seatColors as colors } from './seatColors';
import type { StarterSettings } from './starterSettings';
import { strongholdFootprints } from './strongholdFootprints';

/** The starter's only object: the host's hand. */
export const host = {
  Name: 'HandTrigger',
  FogColor: 'White',
  Locked: true,
  GMNotes: 'dz:hand',
  Transform: { posX: 0, posY: 5.25, posZ: -39.1, rotX: 0, rotY: 0, rotZ: 0, scaleX: 15, scaleY: 7, scaleZ: 1.8 },
};

const tableSizes = TABLE_SEAT_COUNTS.filter((count) => count <= colors.length).map((count) => ({
  ...tableDimensions(count),
  /* The first TTS chair faces Play's first station from the opposite side of the board. */
  seatSectors: tableSeatSectorIndices(count).map((sector) => (sector + TABLE_SECTOR_COUNT / 2) % TABLE_SECTOR_COUNT),
}));
/**
 * Node and Bun round trigonometric results differently.
 * Keep the download and CLI byte-identical.
 */
const tableJson = JSON.stringify(tableSizes, (_key, value: unknown) =>
  typeof value === 'number' ? Number(value.toFixed(12)) : value
);
/* Play measures the arc in board units, with the opposite table Z axis. */
const bank = spiceBankSlot();
const bankRadius = 19.13;
const bankScale = bankRadius / bank.arcRadius;
const planetArt = Object.fromEntries(
  PLANET.options.map((key) => {
    const { width, height } = rasterLock[key];
    return [key, { path: resolveAsset(key, 'large'), aspect: width / height }];
  })
);
const symbols = Object.fromEntries(
  [...SETUP_PHASE_TARGETS, ...TABLE_PHASES.filter((step) => step.id === 'storm')].map(({ id, symbol }) => [id, symbol])
);
if (!symbols.traitors || !symbols.forces || !symbols.storm) {
  throw new Error('The TTS starter needs the traitor, troop placement and storm icons.');
}
const openingRules = {
  traitorsPerPlayer: TRAITORS_PER_PLAYER,
  priority: DEFAULT_PHASE_PRIORITY,
  symbols: { traitors: symbols.traitors, forces: symbols.forces, storm: symbols.storm },
};
const settings = {
  defaultCovers: fallbackCoverPaths,
  planetArt,
  bidPointer: { ...pointer, timerArcs },
  rimTints,
  stormArt,
  wellTints,
  tanksPad,
  ringRadius: stationDistance / 100,
  ringTop: (50 + rimHeight) / 100,
  bankRadius,
  spiceSpawnMax: SPICE_SPAWN_MAX,
  setupAxis: 13.95,
  bankX: bank.position[0] * bankScale,
  bankZ: -bank.position[2] * bankScale,
  boardFrameSize: BOARD_FRAME_SIZE,
  crestTurnSeconds: 0.16,
  strongholdFootprints: strongholdFootprints(),
  bidLetters: await bidType(),
  letters: await copperplate(),
  guidePages: Object.fromEntries(guidePages.map(({ id }, index) => [id, index])),
  setupTargets: SETUP_PHASE_TARGETS.map(({ id }) => id),
  lastTurn: DEFAULT_LAST_TURN,
  battleSeconds: BATTLE_COUNTDOWN_MS / 1000,
  openingRules,
} satisfies StarterSettings;

/*
 * The save supplies data and native Lua utilities. The compiled entry owns all TTS handlers.
 * Compiling takes seconds, so it waits for a build: the integration tests import this file for its options only.
 */
const script = () => [
  luaLicense,
  'local runtime = (function(require, ...)\n' + runtimeLua() + '\nend)()',
  'local options = JSON.decode([====[' + JSON.stringify(settings) + ']====])',
  'options.tableFiles, options.sceneryVersion = tableFiles, sceneryVersion',
  'options.tableSizes = JSON.decode([====[' + tableJson + ']====])',
  'options.defaultPlanetArt = options.planetArt[' + JSON.stringify(PLANET.options[0]) + ']',
  'options.unicode, options.math = string.unicode, math',
  'local game = runtime.createSession(options)',
].join('\n');

const starter = {
  SaveName: 'Dune Zone',
  GameMode: 'Dune Zone',
  GameType: 'Game',
  Table: 'Table_None',
  Sky: 'Sky_Cathedral',
  /* The author's Dreamrules starfield at 5120 × 2560, under 1 MB on Steam Cloud. */
  SkyURL: 'https://steamusercontent-a.akamaihd.net/ugc/17310646755917708927/85F9DD3D9B9D3AFBBF8F9C63C117A475A68C54EF/',
  Lighting: {
    LightIntensity: 0.54,
    LightColor: { r: 1, g: 0.98, b: 0.94 },
    AmbientIntensity: 1.18,
    AmbientType: 1,
    AmbientSkyColor: { r: 0.5, g: 0.5, b: 0.5 },
    AmbientEquatorColor: { r: 0.5, g: 0.5, b: 0.5 },
    AmbientGroundColor: { r: 0.5, g: 0.5, b: 0.5 },
    ReflectionIntensity: 0,
  },
  Gravity: 0.5,
  PlayArea: 0.5,
  Hands: { Enable: true, DisableUnused: false, Hiding: 0 },
  ObjectStates: [host],
};

/** Only objects that use the scenery tag on reload contribute to its revision. */
export function sceneryVersion(files: Record<string, string>) {
  const scenery = Object.entries(files).filter(([source]) =>
    /^\/obj\/(?:(?:table|rim|storm|icon|generic|emblem)\/|vats\/pad\.obj$|wells\/tray\.png$|copperplate\/collider\.obj$)/.test(source)
  );
  return createHash('sha256').update(JSON.stringify(scenery)).digest('hex').slice(0, 20);
}

function tableFiles() {
  prepareTableAssets();
  const ttsTableFiles = tableFileManifest();
  const fileNames = Object.fromEntries(
    Object.entries(ttsTableFiles).map(([key, url]) => [key, url.slice(TABLE_FILE_PREFIX.length)])
  );
  return { ttsTableFiles, fileNames };
}

/**
 * The options the starter's Lua bootstrap passes to createSession, for integration tests that run
 * the TypeScript source. Each test supplies its own `unicode` and `math`, which the save takes from Lua.
 */
export function starterOptions() {
  const { ttsTableFiles, fileNames } = tableFiles();
  return {
    ...settings,
    tableFiles: fileNames,
    sceneryVersion: `?v=${sceneryVersion(ttsTableFiles)}`,
    tableSizes: JSON.parse(tableJson) as typeof tableSizes,
    defaultPlanetArt: planetArt[PLANET.options[0]],
  };
}

export function buildTtsStarter() {
  const { ttsTableFiles, fileNames } = tableFiles();
  const LuaScript = [
    'local tableFiles = JSON.decode([====[' + JSON.stringify(fileNames) + ']====])',
    `local sceneryVersion = "?v=${sceneryVersion(ttsTableFiles)}"`,
    script(),
  ].join('\n');
  return { ttsStarter: JSON.stringify({ ...starter, LuaScript }), ttsTableFiles };
}

if (import.meta.main) {
  process.stdout.write(buildTtsStarter().ttsStarter);
}
