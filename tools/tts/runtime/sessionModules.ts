import type { StarterSettings } from '../starterSettings';
import { createAuction } from './auction';
import { createBattle } from './battle';
import { createBeacon } from './beacon';
import { createCrestMenu } from './crestMenu';
import { createDecks } from './decks';
import { createDraft } from './draft';
import { createDraftLayout } from './draftLayout';
import { createExtras } from './extras';
import { api } from './files';
import { createFirstStorm } from './firstStorm';
import { createMoveClock } from './moveClock';
import { createOpening } from './opening';
import { createOpeningCards } from './openingCards';
import { createOpeningRail } from './openingRail';
import { createOrder } from './order';
import type { Row } from './orderRows';
import { createPhase } from './phase';
import type { PhasePlay } from './phaseTrack';
import { createPrediction } from './prediction';
import * as prompt from './prompt';
import { createResult } from './result';
import { createReturns } from './returns';
import { createRevival } from './revival';
import { createRulebooks } from './rulebooks';
import { createSetupProgress } from './setupProgress';
import { createSwapping } from './swapping';
import { createPlacement, createTableKit } from './tableKit';
import { createTableStations } from './tableStations';
import { createWeather } from './weather';
import { createWelcome } from './welcome';

type KitOptions = Parameters<typeof createTableKit>[0];
type OpeningOptions = Parameters<typeof createOpening>[0];
type Options = StarterSettings & {
  tableFiles: KitOptions['files'];
  tableSizes: KitOptions['sizes'];
  sceneryVersion: string;
  defaultPlanetArt: KitOptions['fallback'];
  unicode: KitOptions['unicode'];
  math: { random: (this: void, low: number, high?: number) => number };
};

type Hooks = {
  request: Parameters<typeof createPhase>[0]['request'];
  loadStep: OpeningOptions['loadStep'];
  beginPlay: OpeningOptions['phase']['beginPlay'];
};

type Kit = ReturnType<typeof createTableKit>;
type Stations = ReturnType<typeof createTableStations>;
type Placement = ReturnType<typeof createPlacement>;

function sessionKit(
  options: Options,
  session: { seats: PlayerSeatColor[] },
  random: (this: void, count: number) => number
) {
  const { sceneryVersion, ringRadius, ringTop, rimTints, wellTints } = options;
  return createTableKit({
    seats: () => session.seats,
    files: options.tableFiles,
    sizes: options.tableSizes,
    version: sceneryVersion,
    radius: ringRadius,
    top: ringTop,
    rim: rimTints,
    well: wellTints,
    pad: options.tanksPad,
    planets: options.planetArt,
    fallback: options.defaultPlanetArt,
    storm: options.stormArt,
    footprints: options.strongholdFootprints,
    letters: options.letters,
    unicode: options.unicode,
    random,
    frame: options.boardFrameSize,
  });
}

function sessionDecks(options: Options, kit: Kit, stations: Stations) {
  const { rimTints, wellTints, bankX, bankZ } = options;
  const { seats, table, pieces, terrain, discoveries, order: turnOrder, files, storm, ring, sharedCase } = kit;
  const { model, tint } = pieces;
  const { url } = files;
  const { onlyFor, notify, participating, seatYaw } = table;
  const { snap, initial } = ring;
  const { payments, planPieces } = stations;
  const weather = createWeather({ pieces, terrain, discoveries, isSpice: payments.isSpice });
  const setupProgress = createSetupProgress();
  const bids = createAuction({
    seats,
    participating,
    api,
    pieces,
    turnOrder,
    letters: options.bidLetters,
    url,
    auction: payments.auction,
    pointer: options.bidPointer,
    seatTint: rimTints.seat,
    model,
    tint,
    notify,
    ring: storm.ring,
    snap,
    initial,
    seatYaw,
  });
  const extras = createExtras(sharedCase, pieces);
  const decks = createDecks({
    seats,
    bids,
    ring,
    table,
    weather,
    planPieces: {
      list: planPieces.list,
      pick: planPieces.pick,
      canPick: planPieces.canPick,
      owner: (play, piece) => {
        /*
         * The plan returns a seat colour and its card index.
         * Hand transfers only use the colour.
         */
        const [owner] = planPieces.owner(play, piece);
        return owner as PlayerSeatColor | undefined;
      },
    },
    case: sharedCase.case,
    bankData: payments.bankData,
    bankX,
    bankZ,
    ink: wellTints.ink,
    model,
    tint,
    url,
    onlyFor,
  });
  return { weather, setupProgress, bids, extras, decks };
}

function sessionPhases(options: Options, kit: Kit, stations: Stations, placement: Placement, hooks: Hooks) {
  const { ringRadius, ringTop, setupAxis } = options;
  const { seats, table, pieces, terrain, order: turnOrder, ring, lettering, seating, medal } = kit;
  const { tint } = pieces;
  const { onlyFor } = table;
  const { snap } = ring;
  const { occupant } = seating;
  const { crest } = medal;
  const { payments, wheel, tanks, plan, spice } = stations;
  const { layout } = placement;
  const moveClock = createMoveClock({
    seats,
    radius: ringRadius,
    top: ringTop,
    snap,
    rotation: ring.rotation,
    short: lettering.short,
    tint,
    table,
  });
  const order = Object.assign(
    createOrder({
      seats,
      table,
      ring,
      clock: moveClock,
      turnOrder,
      tile: pieces.tile,
      tint,
      guide: terrain.guide,
      atHome: tanks.atHome,
      revealing: layout.revealing,
    }),
    { revivalPending: (play: PhasePlay): Row[] => revival.pending(play) }
  );
  const crestMenu = createCrestMenu(kit, tanks);
  const result = createResult({ axis: setupAxis, pieces, order, ring, table });

  const phase = Object.assign(
    createPhase({
      flat: kit.flat,
      rim: options.rimTints,
      pieces,
      table,
      order,
      clock: moveClock,
      arrange: turnOrder.phases,
      bankSpot: payments.bankSpot,
      occupant,
      seats,
      lastTurn: options.lastTurn,
      request: hooks.request,
    }),
    { beginPlay: hooks.beginPlay }
  );
  const revival = createRevival(kit, order, tanks, phase);
  const beacon = createBeacon({ pieces, onlyFor, phase });
  const battle = createBattle({
    seats,
    table,
    pieces,
    terrain,
    occupant,
    crest,
    plan,
    wheel,
    payments,
    spice,
    beacon,
    seconds: options.battleSeconds,
  });
  return { moveClock, order, crestMenu, result, phase, revival, beacon, battle };
}

function sessionOpening(
  options: Options,
  kit: Kit,
  { layout, snaps }: Placement,
  { extras, setupProgress, decks }: ReturnType<typeof sessionDecks>,
  { order, phase }: ReturnType<typeof sessionPhases>,
  hooks: Hooks
) {
  const { sceneryVersion, ringRadius, setupAxis } = options;
  const { seats, table, pieces, terrain, storm, ring, sharedCase, lettering, seating, medal, flat } = kit;
  const { tint } = pieces;
  const { snap, initial } = ring;
  const { occupant } = seating;
  const { crest } = medal;
  const prediction = createPrediction(kit, options.setupTargets);
  const firstStorm = createFirstStorm({
    seats,
    initial,
    occupant,
    table,
    storm,
    random: (low, high) => options.math.random(low, high),
  });
  const returns = createReturns({ seats, radius: ringRadius, snap, isSkill: extras.isSkill });
  const openingCards = createOpeningCards({
    seats,
    station: table.station,
    api,
    pieces,
    shared: sharedCase,
    extras,
    returns,
  });
  const openingRail = createOpeningRail({ seats, letters: lettering, table, tint, crest, cards: openingCards, flat });
  const opening = createOpening({
    seats,
    axis: setupAxis,
    version: sceneryVersion,
    rules: options.openingRules,
    table,
    pieces,
    cards: openingCards,
    rail: openingRail,
    flat,
    order,
    progress: setupProgress,
    phase,
    decks,
    extras,
    firstStorm,
    storm,
    prediction,
    layout,
    snaps,
    terrain,
    loadStep: hooks.loadStep,
  });
  return { prediction, firstStorm, returns, openingCards, openingRail, opening };
}

export function createSessionModules(options: Options, session: { seats: PlayerSeatColor[] }, hooks: Hooks) {
  /*
   * Look up each roll at the time of the draw.
   * Lua distinguishes one argument from two.
   */
  const random = (count: number) => options.math.random(count);
  const kit = sessionKit(options, session, random);
  const { tint } = kit.pieces;
  const stations = createTableStations(kit, options);
  const { equipment, alliance, wheel, tanks } = stations;
  const deckModules = sessionDecks(options, kit, stations);
  const { weather, setupProgress, bids, extras, decks } = deckModules;
  const placement = createPlacement(kit, equipment, { alliance, decks, wheel, tanks });
  const phaseModules = sessionPhases(options, kit, stations, placement, hooks);
  const { moveClock, order, crestMenu, result, phase, revival, beacon, battle } = phaseModules;
  const { prediction, firstStorm, returns, openingCards, openingRail, opening } = sessionOpening(
    options,
    kit,
    placement,
    deckModules,
    phaseModules,
    hooks
  );
  const welcome = createWelcome(kit, options.defaultCovers);
  const draftLayout = createDraftLayout(tint);
  const draft = createDraft(kit, draftLayout, random);
  const rulebooks = createRulebooks(kit, { phase, guidePages: options.guidePages, welcome });
  const swapping = createSwapping(kit, setupProgress);
  return {
    kit,
    stations,
    placement,
    bids,
    weather,
    prompt,
    setupProgress,
    extras,
    decks,
    moveClock,
    order,
    crestMenu,
    result,
    phase,
    revival,
    beacon,
    battle,
    prediction,
    firstStorm,
    returns,
    openingCards,
    openingRail,
    opening,
    welcome,
    draftLayout,
    draft,
    rulebooks,
    swapping,
  };
}

export type SessionModules = ReturnType<typeof createSessionModules>;
