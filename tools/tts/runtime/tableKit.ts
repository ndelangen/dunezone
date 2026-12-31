import { createDiscoveries } from './discoveries';
import { api, createFiles } from './files';
import { createFlat } from './flat';
import { createForces } from './forces';
import { createInlay } from './inlay';
import { createKit } from './kit';
import { createLayout } from './layout';
import { createLeaders } from './leaders';
import { createLettering } from './lettering';
import { createMedal } from './medal';
import { createPaymentLabel } from './paymentLabel';
import { createPieces } from './pieces';
import { createPlanets } from './planets';
import { createRack } from './rack';
import { createRing } from './ring';
import { createSeating } from './seating';
import { createSharedCase } from './sharedCase';
import { createSheets } from './sheets';
import { createShield } from './shield';
import { createSnaps } from './snaps';
import { createSpiceDelivery } from './spiceDelivery';
import { createSpiceSpot } from './spiceSpot';
import { createStorm } from './storm';
import { createTabletop } from './tabletop';
import { createTerrain } from './terrain';
import { createTurnOrder } from './turnOrder';
import { createVats } from './vats';

type Table = Parameters<typeof createTabletop>[0];
type Ring = Parameters<typeof createRing>[0];
type Options = {
  files: Parameters<typeof createFiles>[0];
  seats: Parameters<typeof createSeating>[0]['seats'];
  sizes: Table['sizes'] & Ring['sizes'];
  version: string;
  radius: number;
  top: number;
  frame: number;
  rim: Ring['tints'];
  well: Parameters<typeof createMedal>[0]['well'];
  pad: { decksRadius: number; revivalAngle: number } & Parameters<typeof createVats>[0]['pad'] &
    Omit<Parameters<typeof createDiscoveries>[0]['vats'], 'pose'>;
  planets: Parameters<typeof createPlanets>[0]['art'];
  fallback: Parameters<typeof createPlanets>[0]['fallback'];
  storm: Parameters<typeof createStorm>[0]['art'];
  footprints: Parameters<typeof createTerrain>[0]['footprints'];
  random: Parameters<typeof createPieces>[1];
} & Pick<Parameters<typeof createLettering>[0], 'letters' | 'unicode'>;

function createBoard(options: Options) {
  const { seats, sizes, version, radius, top, rim, well, pad, random } = options;
  const files = createFiles(options.files);
  const { url, matches } = files;
  const table = createTabletop({ seats, sizes, ringRadius: radius, version, url });
  const { onlyFor } = table;
  const pieces = createPieces(files, random);
  const { tint, model } = pieces;
  const ring = createRing({ table, sizes, radius, top, version, tints: rim, model, tint });
  const order = createTurnOrder(ring);
  const seating = createSeating({ table, seats, tint });
  const inlay = createInlay({ seats, table, pieces, version });
  const planets = createPlanets({
    depth: table.reserveDepth,
    art: options.planets,
    fallback: options.fallback,
    pieces,
    url,
  });
  const medal = createMedal({ pieces, url, rim, well });
  const vats = createVats({ pad, version, model, url, onlyFor, inlay });
  const discoveries = createDiscoveries({ pieces, medal, vats, matches, random });
  const rack = createRack(medal.crest);
  return { seats, files, table, pieces, ring, order, seating, inlay, planets, medal, vats, discoveries, rack };
}

/* Every object on this table reads the same live seat list, file map and sheet counter. */
export function createTableKit(options: Options) {
  const { top, frame, version, letters, unicode, footprints } = options;
  const base = createBoard(options);
  const { seats, files, table, pieces, ring, order, medal, vats } = base;
  const { resolve, url, matches } = files;
  const { onlyFor } = table;
  const { model, tint, board } = pieces;
  const sheets = createSheets({ seats, table, resolve });
  const shield = createShield({ api, seats, table, sheets, resolve });
  const terrain = createTerrain({ pieces, footprints });
  const lettering = createLettering({ letters, unicode, model, url, tint, board, onlyFor });
  const storm = createStorm({
    top,
    frame,
    version,
    art: options.storm,
    ring,
    distance: order.distance,
    url,
    lettering,
    pieces,
  });
  const forces = createForces({ table, seats, pieces });
  const flat = createFlat({ model, tint, action: lettering.action });
  const spots = createSpiceSpot({ table, medal, matches });
  const label = createPaymentLabel(seats);
  const delivery = createSpiceDelivery({ spots, label, table, deposit: pieces.deposit });
  const sharedCase = createSharedCase({
    vats,
    model: medal.case,
    nextDeckId: pieces.nextDeckId,
    reserveSheets: pieces.reserveSheets,
    onlyFor,
  });
  return {
    ...base,
    forces,
    flat,
    spots,
    label,
    delivery,
    sharedCase,
    sheets,
    shield,
    terrain,
    lettering,
    storm,
  };
}

type TableKit = ReturnType<typeof createTableKit>;
type Layout = Parameters<typeof createLayout>[0];
type Kit = Parameters<typeof createKit>[0];
export function createStations(
  { seats, table, pieces, medal, planets }: TableKit,
  plan: Parameters<typeof createLeaders>[0]['plan'],
  alliance: Kit['alliance'],
  payments: Kit['payments']
) {
  const leaders = createLeaders({ seats, table, pieces, plan, medal });
  const kit = createKit({ table, pieces, leaders, planets, medal, alliance, payments });
  return { leaders, kit };
}

export function createPlacement(
  { seats, table, pieces, ring, vats, terrain, shield, forces, sharedCase, discoveries, lettering, storm }: TableKit,
  { leaders, kit }: ReturnType<typeof createStations>,
  {
    alliance,
    decks,
    wheel,
    tanks,
  }: Pick<Layout, 'alliance' | 'decks' | 'wheel'> & {
    tanks: Layout['tanks'] & Pick<Parameters<typeof createSnaps>[0], 'identity'>;
  }
) {
  const layout = createLayout({
    seats,
    table,
    pieces,
    vats,
    alliance,
    decks,
    terrain,
    kit,
    shield,
    wheel,
    forces,
    tanks,
    sharedCase,
    discoveries,
    lettering,
    storm,
  });
  const snaps = createSnaps({ seats, snap: ring.snap, identity: tanks.identity, leaders });
  return { layout, snaps };
}
