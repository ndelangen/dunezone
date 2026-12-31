import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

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
import { strongholdFootprints } from './strongholdFootprints';

/* A save contains one Global chunk. Its modules share no globals with imported objects. */
function source(name: string) {
  return readFileSync(new URL(name + '.lua', import.meta.url), 'utf8');
}

const host = {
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
const openingRules = {
  traitorsPerPlayer: TRAITORS_PER_PLAYER,
  priority: DEFAULT_PHASE_PRIORITY,
  symbols: Object.fromEntries(
    [...SETUP_PHASE_TARGETS, ...TABLE_PHASES.filter((step) => step.id === 'storm')].map(({ id, symbol }) => [id, symbol])
  ),
};
const script = [
  'local defaultCovers = JSON.decode([====[' + JSON.stringify(fallbackCoverPaths) + ']====])',
  'local planetArt = JSON.decode([====[' + JSON.stringify(planetArt) + ']====])',
  'local defaultPlanetArt = planetArt[' + JSON.stringify(PLANET.options[0]) + ']',
  'local bidPointer = JSON.decode([====[' + JSON.stringify({ ...pointer, timerArcs }) + ']====])',
  'local rimTints = JSON.decode([====[' + JSON.stringify(rimTints) + ']====])',
  'local stormArt = JSON.decode([====[' + JSON.stringify(stormArt) + ']====])',
  'local wellTints = JSON.decode([====[' + JSON.stringify(wellTints) + ']====])',
  'local tanksPad = JSON.decode([====[' + JSON.stringify(tanksPad) + ']====])',
  `local ringRadius, ringTop = ${stationDistance / 100}, ${(50 + rimHeight) / 100}`,
  `local bankRadius, spiceSpawnMax = ${bankRadius}, ${SPICE_SPAWN_MAX}`,
  'local setupAxis = 13.95',
  `local bankX, bankZ = ${bank.position[0]*bankScale}, ${-bank.position[2]*bankScale}`,
  luaLicense,
  /* The bundle resolves imports internally. Leave its fallback require unset. */
  'local runtime = (function(require, ...)\n' + runtimeLua() + '\nend)()',
  'local api, available = runtime.api, runtime.seatColors',
  'local seats = {}',
  'local tableSizes = JSON.decode([====[' + tableJson + ']====])',
  'local crestTurnSeconds = 0.16',
  'local strongholdFootprints = JSON.decode([====[' + JSON.stringify(strongholdFootprints()) + ']====])',
  'local bidLetters = JSON.decode([====[' + JSON.stringify(await bidType()) + ']====])',
  'local letters = JSON.decode([====[' + JSON.stringify(await copperplate()) + ']====])',
  'local dialRules = runtime.dialRules',
  'local guidePages = JSON.decode([====[' +
    JSON.stringify(Object.fromEntries(guidePages.map(({ id }, index) => [id, index]))) +
    ']====])',
  'local Motion = runtime.motion',
  'local kit = runtime.createTableKit({seats=function() return seats end, files=tableFiles, sizes=tableSizes, ' +
    'version=sceneryVersion, radius=ringRadius, top=ringTop, rim=rimTints, well=wellTints, pad=tanksPad, ' +
    'planets=planetArt, fallback=defaultPlanetArt, storm=stormArt, footprints=strongholdFootprints, ' +
    `letters=letters, unicode=string.unicode, random=function(n) return math.random(n) end, frame=${BOARD_FRAME_SIZE}})`,
  'local Files, Tabletop, Pieces, Ring, TurnOrder = kit.files, kit.table, kit.pieces, kit.ring, kit.order',
  'local Seating, Inlay, Planets, Medal, Vats = kit.seating, kit.inlay, kit.planets, kit.medal, kit.vats',
  'local Discoveries, Sheets, Shield = kit.discoveries, kit.sheets, kit.shield',
  'local Terrain, Lettering, Storm = kit.terrain, kit.lettering, kit.storm',
  'local SpiceSpot, SpiceDelivery = kit.spots, kit.delivery',
  'local Dialing = runtime.dialing',
  'local Forces, Flat, SharedCase = kit.forces, kit.flat, kit.sharedCase',
  'local stationModules = runtime.createTableStations(kit, {bankX=bankX, bankZ=bankZ, bankRadius=bankRadius, ' +
    'spiceSpawnMax=spiceSpawnMax, ringTop=ringTop, crestTurnSeconds=crestTurnSeconds})',
  'local Payments, Alliance, Readout, Plan = stationModules.payments, stationModules.alliance, stationModules.readout, stationModules.plan',
  'local equipment = stationModules.equipment',
  'local Leaders, Kit = equipment.leaders, equipment.kit',
  'local RevealSpace, RevealFan, PlanPieces = stationModules.space, stationModules.fan, stationModules.planPieces',
  'local BattleSpice, Wheel, Tanks = stationModules.spice, stationModules.wheel, stationModules.tanks',
  'local Weather = runtime.createWeather({pieces=Pieces, terrain=Terrain, discoveries=Discoveries, isSpice=Payments.isSpice})',
  'local Prompt = runtime.prompt',
  'local SetupProgress = runtime.createSetupProgress()',
  'local bids = runtime.createAuction({seats=kit.seats, participating=Tabletop.participating, ' +
    'api=api, pieces=Pieces, turnOrder=TurnOrder, letters=bidLetters, url=Files.url, auction=Payments.auction, ' +
    'pointer=bidPointer, seatTint=rimTints.seat, model=Pieces.model, tint=Pieces.tint, notify=Tabletop.notify, ' +
    'ring=Storm.ring, snap=Ring.snap, initial=Ring.initial, seatYaw=Tabletop.seatYaw})',
  'local BidJournal, BidCounts, Bidder, BidNeedle = bids.journal, bids.counts, bids.bidder, bids.needle',
  'local BidPowers, BidModerator, BidBoard = bids.powers, bids.moderator, bids.board',
  'local Extras = runtime.createExtras(SharedCase, Pieces)',
  'local Decks = runtime.createDecks({seats=kit.seats, bids=bids, ring=Ring, table=Tabletop, '+
    'weather=Weather, planPieces=PlanPieces, case=SharedCase.case, bankData=Payments.bankData, bankX=bankX, bankZ=bankZ, '+
    'ink=wellTints.ink, model=Pieces.model, tint=Pieces.tint, url=Files.url, onlyFor=Tabletop.onlyFor})',
  'local placement = runtime.createPlacement(kit, equipment, {alliance=Alliance, decks=Decks, wheel=Wheel, tanks=Tanks})',
  'local Layout, Snaps = placement.layout, placement.snaps',
  'local MoveClock = runtime.createMoveClock({seats=kit.seats, radius=ringRadius, top=ringTop, ' +
    'snap=Ring.snap, rotation=Ring.rotation, short=Lettering.short, tint=Pieces.tint, table=Tabletop})',
  'local Order = runtime.createOrder({seats=kit.seats, table=Tabletop, ring=Ring, clock=MoveClock, ' +
    'turnOrder=TurnOrder, tile=Pieces.tile, tint=Pieces.tint, guide=Terrain.guide, atHome=Tanks.atHome, revealing=Layout.revealing})',
  'local CrestMenu = runtime.createCrestMenu(kit, Tanks)',
  'local Result = runtime.createResult({axis=setupAxis, pieces=Pieces, order=Order, ring=Ring, table=Tabletop})',
  'local Phase',
  'Phase = runtime.createPhase({pieces=Pieces, table=Tabletop, order=Order, clock=MoveClock, arrange=TurnOrder.phases, ' +
    'bankSpot=Payments.bankSpot, occupant=Seating.occupant, seats=kit.seats, ' +
    `lastTurn=${DEFAULT_LAST_TURN}, request=function(...) Phase.request(...) end})`,
  'local Revival = runtime.createRevival(kit, Order, Tanks, Phase)',
  'local Beacon = runtime.createBeacon({pieces=Pieces, onlyFor=Tabletop.onlyFor, phase=Phase})',
  'local Battle = runtime.createBattle({seats=kit.seats, table=Tabletop, pieces=Pieces, terrain=Terrain, ' +
    'occupant=Seating.occupant, crest=Medal.crest, plan=Plan, wheel=Wheel, payments=Payments, spice=BattleSpice, ' +
    `beacon=Beacon, seconds=${BATTLE_COUNTDOWN_MS / 1000}})`,
  'local BattleRail, Strike = Battle.rail, Battle.rail.strike',
  'local Prediction = runtime.createPrediction(kit, JSON.decode([====[' +
    JSON.stringify(SETUP_PHASE_TARGETS.map(({ id }) => id)) + ']====]))',
  'local PredictionView = Prediction.view',
  'local FirstStorm = runtime.createFirstStorm({seats=kit.seats, initial=Ring.initial, ' +
    'occupant=Seating.occupant, table=Tabletop, storm=Storm, random=function(low,high) return math.random(low,high) end})',
  'local Returns = runtime.createReturns({seats=kit.seats, radius=ringRadius, ' +
    'snap=Ring.snap, isSkill=Extras.isSkill})',
  'local OpeningCards = runtime.createOpeningCards({seats=kit.seats, station=Tabletop.station, ' +
    'api=api, pieces=Pieces, shared=SharedCase, extras=Extras, returns=Returns})',
  'local OpeningRail = runtime.createOpeningRail({seats=kit.seats, letters=Lettering, table=Tabletop, ' +
    'tint=Pieces.tint, crest=Medal.crest, cards=OpeningCards, flat=Flat})',
  'local Opening',
  'Opening = runtime.createOpening({seats=kit.seats, axis=setupAxis, version=sceneryVersion, ' +
    'rules=JSON.decode([====[' + JSON.stringify(openingRules) + ']====]), table=Tabletop, pieces=Pieces, cards=OpeningCards, ' +
    'rail=OpeningRail, flat=Flat, order=Order, progress=SetupProgress, phase=Phase, decks=Decks, extras=Extras, ' +
    'firstStorm=FirstStorm, storm=Storm, prediction=Prediction, layout=Layout, snaps=Snaps, terrain=Terrain, ' +
    'loadStep=function(play, done) Opening.loadStep(play, done) end})',
  'local Welcome = runtime.createWelcome(kit, defaultCovers)',
  'local DraftLayout = runtime.createDraftLayout(Pieces.tint)',
  'local Draft = runtime.createDraft(kit, DraftLayout, function(n) return math.random(n) end)',
  'local Rulebooks = runtime.createRulebooks(kit, {phase=Phase, guidePages=guidePages, welcome=Welcome, draft=DraftLayout})',
  'local Swapping = runtime.createSwapping(kit, SetupProgress)',
  source('global'),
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

export function buildTtsStarter() {
  prepareTableAssets();
  const ttsTableFiles = tableFileManifest();
  const fileNames = Object.fromEntries(
    Object.entries(ttsTableFiles).map(([key, url]) => [key, url.slice(TABLE_FILE_PREFIX.length)])
  );
  const LuaScript = [
    'local tableFiles = JSON.decode([====[' + JSON.stringify(fileNames) + ']====])',
    `local sceneryVersion = "?v=${sceneryVersion(ttsTableFiles)}"`,
    script,
  ].join('\n');
  return { ttsStarter: JSON.stringify({ ...starter, LuaScript }), ttsTableFiles };
}

if (import.meta.main) {
  process.stdout.write(buildTtsStarter().ttsStarter);
}
