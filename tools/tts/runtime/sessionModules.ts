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
type AuctionOptions = Parameters<typeof createAuction>[0];
type OpeningOptions = Parameters<typeof createOpening>[0];
type Options = Parameters<typeof createTableStations>[1] &
  Pick<KitOptions, 'letters' | 'unicode'> & {
    tableFiles: KitOptions['files'];
    tableSizes: KitOptions['sizes'];
    sceneryVersion: string;
    ringRadius: number;
    rimTints: KitOptions['rim'];
    wellTints: KitOptions['well'];
    tanksPad: KitOptions['pad'];
    planetArt: KitOptions['planets'];
    defaultPlanetArt: KitOptions['fallback'];
    stormArt: KitOptions['storm'];
    strongholdFootprints: KitOptions['footprints'];
    bidLetters: AuctionOptions['letters'];
    bidPointer: AuctionOptions['pointer'];
    setupAxis: number;
    defaultCovers: readonly string[];
    guidePages: Parameters<typeof createRulebooks>[1]['guidePages'];
    math: { random: (this: void, low: number, high?: number) => number };
    boardFrameSize: number;
    lastTurn: number;
    battleSeconds: number;
    setupTargets: readonly string[];
    openingRules: OpeningOptions['rules'];
  };

type Hooks = {
  request: Parameters<typeof createPhase>[0]['request'];
  loadStep: OpeningOptions['loadStep'];
  beginPlay: OpeningOptions['phase']['beginPlay'];
};

export function createSessionModules(options: Options, session: { seats: PlayerSeatColor[] }, hooks: Hooks) {
  const { sceneryVersion, ringRadius, ringTop, rimTints, wellTints, bankX, bankZ, setupAxis } = options;
  // Look up each roll at the time of the draw. Lua distinguishes one argument from two.
  const random = (count: number) => options.math.random(count);
  const kit = createTableKit({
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
  const {
    seats,
    table,
    pieces,
    terrain,
    discoveries,
    order: turnOrder,
    files,
    storm,
    ring,
    sharedCase,
    lettering,
    seating,
    medal,
    flat,
  } = kit;
  const { model, tint } = pieces;
  const { url } = files;
  const { onlyFor, notify, participating, seatYaw } = table;
  const { snap, initial } = ring;
  const { occupant } = seating;
  const { crest } = medal;
  const stations = createTableStations(kit, options);
  const { payments, planPieces, equipment, alliance, wheel, tanks, plan, spice } = stations;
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
        // The plan returns a seat colour and its card index. Hand transfers only use the colour.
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
  const placement = createPlacement(kit, equipment, { alliance, decks, wheel, tanks });
  const { layout, snaps } = placement;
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
  const welcome = createWelcome(kit, options.defaultCovers);
  const draftLayout = createDraftLayout(tint);
  const draft = createDraft(kit, draftLayout, random);
  const rulebooks = createRulebooks(kit, { phase, guidePages: options.guidePages, welcome, draft: draftLayout });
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
