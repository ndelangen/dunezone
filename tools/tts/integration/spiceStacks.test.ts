/* Ported from test-spice-stacks.py: the spice case shortcuts with finite and infinite bags. */
import { afterEach, beforeEach, describe, expect, test } from 'vite-plus/test';

import type { Data, FakeObject } from './fakeTable';
import { playState, tableObject } from './fixtures';
import { createTestSession } from './session';
import type { TestSession } from './session';

const spice = { front: '/published/token-discs/s/spice.jpg' };

let s: TestSession;
let color: PlayerColor;
let purse: FakeObject;
let bank: FakeObject;
let zone: FakeObject;
let spot: { x: number; z: number };
let notice: string | undefined;
let recipient: string | undefined;

beforeEach(() => {
  s = createTestSession(undefined, { host: false });
  s.start();
  const g = s.game;
  g.printToColor = (message: string, who: string) => {
    notice = message;
    recipient = who;
  };
  g.printToAll = (message: string) => {
    throw new Error(message);
  };
  notice = undefined;
  recipient = undefined;
});

afterEach(() => {
  s.uninstall();
});

const m = () => s.modules();
const session = () => s.session().session;
const play = () => session().state.play as Data;

/* A bag with a menu that refuses a duplicate entry, bound to the spice shortcuts. */
function bag(data: Data, p: { x: number; z: number }) {
  const o = s.spawnObjectData({ data }) as FakeObject;
  o.setPosition([p.x, 0.51 + data.Transform.scaleY / 2, p.z]);
  o.clearContextMenu = () => {
    o.menu = {};
  };
  o.addContextMenuItem = (name: string, callback: unknown) => {
    if (o.menu[name]) {
      throw new Error(`The menu already has ${name}.`);
    }
    o.menu[name] = callback;
  };
  m().Payments.bind(tableObject(o), playState(play()));
  return o;
}

function initSpice(count: number, seat: number, balance: number, old = false) {
  const { Seating, Tabletop, Payments, Decks, Pieces } = m();
  session().seats = Seating.resize(count);
  color = session().seats[seat - 1];
  s.game.Player[color].seated = true;
  session().state.play = playState({ count });
  Tabletop.privacy(session().seats);
  const definition = { cardbacks: {}, data: { troops: [], leaders: [], rules: { spiceCount: balance } } };
  Payments.place(
    (data: Data, x: number, z: number) => {
      purse = bag(data, Tabletop.station(count, seat, x, z));
    },
    seat,
    'Test faction',
    definition,
    spice,
    () => undefined
  );
  for (const o of s.objects()) {
    if (o.getGMNotes() === 'dz:private' && o.getData().FogColor === color) {
      zone = o;
      purse.zones[0] = o;
    }
  }
  spot = Tabletop.station(count, seat, 7.55, 3.48);
  Decks.plan([], [], spice, (_: unknown, data: Data, x: number, z: number) => {
    if (old) {
      data.Name = 'Custom_Model_Bag';
      Object.assign(data.Transform, { scaleX: 0.96, scaleY: 0.816, scaleZ: 0.96 });
      for (let i = 1; i < 4; i += 1) {
        data.ContainedObjects[i] = Pieces.spice(spice.front);
      }
      [x, z] = [19.92, 4.5];
    }
    bank = bag(data, { x, z });
  });
}

const reload = () => m().Payments.start(playState(play()));

function tracks(count: number) {
  const { Seating, Phase, Opening, Order } = m();
  session().seats = Seating.resize(count);
  const p = play();
  Object.assign(p, { count, phases: [], order: [], storm: 0 });
  p.map ??= (
    s.spawnObjectData({ data: { GMNotes: 'dz:map', Transform: { posX: 0, posY: 0.5, posZ: 0 } } }) as FakeObject
  ).getGUID();
  (session().seats as string[]).forEach((seatColor, i) => {
    p.order[i] = {
      seat: i + 1,
      name: seatColor,
      color: '#C27E25',
      token: `/published/faction-tokens/${i + 1}/token.jpg`,
    };
  });
  for (let i = 0; i < 11; i += 1) {
    p.phases[i] = { id: 'mentat-pause', label: 'Mentat pause', symbol: '/vector/icon/balance.svg' };
  }
  /* Keep the weather coin on the side while testing the widest play track. */
  p.phases[1].id = 'storm';
  p.phaseStep = 1;
  p.opening = { index: 1, ordered: true, steps: [] };
  Phase.start(playState(p));
  Opening.start(playState(p));
  s.flush();
  p.phaseStep = 0;
  Phase.refresh(playState(p));
  Order.phase(playState(p));
  s.flush();
}

function page(kind: 'setup' | 'play' | 'sudden', length: number, index: number) {
  const p = play();
  const steps = Array.from({ length }, () => ({
    id: 'battle',
    label: 'Battle',
    title: 'Place troops',
    kind: 'forces',
    symbol: '/vector/icon/combat_disc.svg',
  }));
  p.turns = undefined;
  p.opening = undefined;
  p.suddenDeath = undefined;
  if (kind === 'setup') {
    p.opening = { index, ordered: true, steps };
  } else {
    p.phases = steps;
    p.phaseStep = index - 1;
    if (kind === 'sudden') {
      p.suddenDeath = true;
      p.phaseStep = 30;
    }
  }
  m().Phase.start(playState(p));
  m().Payments.start(playState(p));
  s.flush();
}

function queueBank() {
  const p = play();
  p.queue = [bank.getData()];
  bank.destruct();
  page('setup', 4, 1);
  bank = s.spawnObjectData({ data: p.queue[0] }) as FakeObject;
  p.queue = undefined;
}

function completeTurns() {
  const p = play();
  p.turns.done = p.turns.sequence;
  m().Order.phase(playState(p));
  s.flush();
}

function closeTurns() {
  const p = play();
  p.phases[0].id = 'battle';
  m().Order.phase(playState(p));
  s.flush();
}

function spicePile(n: number) {
  const data = m().Pieces.spice(spice.front) as Data;
  data.Number = n;
  const pile = s.spawnObjectData({ data }) as FakeObject;
  pile.type = 'Tile';
  pile.getQuantity = () => data.Number;
  return pile;
}

function mixedPile() {
  return s.spawnObjectData({
    data: {
      Name: 'Stack',
      GMNotes: 'dz:spice',
      ContainedObjects: [m().Pieces.spice(spice.front), { Name: 'Custom_Tile', GMNotes: 'dz:troop:1:1' }],
    },
  }) as FakeObject;
}

function charity(n: number) {
  play().phases = [{ id: 'choam-charity' }];
  const crest = s.spawnObjectData({ data: { GMNotes: 'dz:faction:1' } });
  s.game.onObjectNumberTyped(crest, 'White', n);
  s.flush();
}

const typed = (o: FakeObject, who: PlayerColor, n: number) => s.game.onObjectNumberTyped(o, who, n) as boolean;
const take = (o: FakeObject, n: number, who: string) => o.menu[`Take ${n} spice`](who);
const copy = (value: unknown) => JSON.parse(JSON.stringify(value)) as unknown;
const flat = (o: FakeObject) => [o.getPosition().x, o.getPosition().z];

/* The spice tiles on the table: one straight stack, face up and unlocked. */
function stack(amount: number) {
  const tiles = s.objects().filter((o) => o.getGMNotes() === 'dz:spice');
  expect(tiles, notice).toHaveLength(amount);
  if (tiles.length > 0) {
    expect(new Set(tiles.map((o) => flat(o).join()))).toEqual(new Set([flat(tiles[0]).join()]));
    expect(new Set(tiles.map((o) => o.getPosition().y)).size).toBe(amount);
    for (const tile of tiles) {
      expect(tile.is_face_down || tile.getLock()).toBeFalsy();
      expect(tile.getScale().x).toBeCloseTo(0.4, 7);
    }
  }
  return tiles;
}

function expectBankDraw(tile: FakeObject) {
  const p = tile.getPosition();
  const b = bank.getPosition();
  expect(Math.hypot(p.x, p.z)).toBeGreaterThan(17.8 + 0.4);
  expect(Math.hypot(p.x - b.x, p.z - b.z)).toBeCloseTo(1.74, 7);
  expect(b.x * (p.x - b.x) + b.z * (p.z - b.z)).toBeCloseTo(0, 7);
}

test('an infinite bank and the native menu', () => {
  initSpice(6, 1, 3);
  for (const n of [15, 99, -1, 1.5]) {
    expect(typed(bank, 'White', n)).toBe(true);
  }
  stack(0);
  expect(recipient).toBe('White');
  for (const n of [1, 2, 5, 10, 14, 0]) {
    if (n === 0 || n === 14) {
      expect(typed(bank, 'White', n)).toBe(true);
    } else {
      take(bank, n, 'White');
    }
    const tiles = stack(n || 10);
    expectBankDraw(tiles[0]);
    for (const tile of tiles) {
      expect(s.game.tryObjectEnterContainer(bank, tile)).toBe(true);
      bank.putObject(tile);
    }
    reload();
  }
  expect(s.game.tryObjectEnterContainer(bank, purse)).toBe(false);
  expect(purse.getQuantity()).toBe(3);
  charity(2);
  expect(purse.getQuantity()).toBe(5);
});

function expectTurnCrestClearance(count: number, fixed: [FakeObject, number][]) {
  const crests = Array.from({ length: count }, (_, i) => s.find(`dz:order:${i + 1}`));
  const title = s.find('dz:phase:title').getPosition();
  expect([title.x, title.y, title.z]).toEqual([0, 0.56, 20.36]);
  for (const crest of crests) {
    /* The nearest edge should sit just beyond the heading, even when flipped. */
    const gap = crest.getPosition().z - title.z - crest.getScale().x;
    expect(gap).toBeCloseTo(0.28, 7);
  }
  const pieces: [FakeObject, number][] = [
    ...fixed,
    ...crests.map((crest): [FakeObject, number] => [crest, crest.getScale().x]),
  ];
  for (const [piece, radius] of pieces) {
    const p = piece.getPosition();
    expect(Math.hypot(p.x, p.z) - radius, piece.getGMNotes() as string).toBeGreaterThan(17.84);
  }
  pieces.forEach(([a, r], i) => {
    for (const [b, q] of pieces.slice(i + 1)) {
      const [p, o] = [a.getPosition(), b.getPosition()];
      expect(Math.hypot(p.x - o.x, p.z - o.z), `${a.getGMNotes()} and ${b.getGMNotes()}`).toBeGreaterThan(r + q);
    }
  });
  return title;
}

test('a long phase arc, a bank draw and the turns clear the board crests', () => {
  initSpice(2, 1, 3);
  for (let count = 2; count <= 16; count += 1) {
    tracks(count);
    take(bank, 1, 'White');
    const [tile] = stack(1);
    const info = s.find('dz:phase:info');
    const fixed: [FakeObject, number][] = [
      [bank, bank.getScale().x],
      [info, info.getScale().x],
      [tile, 0.4],
      [s.find('dz:setup:coin'), 0.75],
      ...Array.from({ length: 11 }, (_, i): [FakeObject, number] => [s.find(`dz:phase:${i + 1}`), 0.75]),
    ];
    expectTurnCrestClearance(count, fixed);
    completeTurns();
    const title = expectTurnCrestClearance(count, fixed);
    closeTurns();
    const heading = s.find('dz:phase:title').getPosition();
    expect(copy(heading)).toEqual(copy(title));
    expect(heading.z).toBeGreaterThan(s.find('dz:phase:6').getPosition().z + 0.75 + 0.5);
    bank.putObject(tile);
  }
});

test('the bank matches the phase medallions without resizing the purse', () => {
  initSpice(6, 1, 3);
  tracks(6);
  const phase = s.find('dz:phase:1').getBoundsNormalized().size;
  const scale = bank.getScale();
  expect(scale.x * 2).toBeCloseTo(phase.x, 7);
  expect(scale.z * 2).toBeCloseTo(phase.z, 7);
  expect(scale.y).toBeCloseTo(phase.y, 7);
  expect(bank.getPosition().y - scale.y / 2).toBeCloseTo(0.5, 7);
  expect(copy(purse.getScale())).toEqual({ x: 0.8, y: 0.1, z: 0.8 });
});

function expectBankOnArc(count: number) {
  const p = bank.getPosition();
  const options = s.find('dz:phase:info');
  const info = options.getPosition();
  expect(options.data.CustomMesh.MeshURL).toBe(bank.data.CustomMesh.MeshURL);
  expect(options.getScale()).toEqual(bank.getScale());
  expect(info.y).toBeCloseTo(p.y, 7);
  const first = s.find('dz:phase:1').getPosition();
  const last = s.find(`dz:phase:${count}`).getPosition();
  expect(p.x).toBeCloseTo(-last.x, 7);
  expect(p.z).toBeCloseTo(last.z, 7);
  const step = Math.min(6.05, 74 / (count + 3));
  const angle = Math.atan2(info.x, info.z);
  expect(angle - Math.atan2(p.x, p.z)).toBeCloseTo((step * Math.PI) / 180, 7);
  expect(Math.atan2(first.x, first.z) - angle).toBeCloseTo((step * Math.PI) / 180, 7);
  expect(Math.hypot(info.x, info.z)).toBeCloseTo(18.82, 7);
  expect(Math.hypot(p.x, p.z)).toBeCloseTo(18.82, 7);
  expect(p.y).toBeCloseTo(0.551, 7);
  expect(bank.getLock()).toBeTruthy();
}

describe('the bank follows setup, play and sudden death without replacing the bag', () => {
  let guid: string;
  beforeEach(() => {
    initSpice(6, 1, 3);
    tracks(6);
    guid = bank.getGUID();
    bank.setLock(false);
    bank.setPosition([19.92, 0.585, 4.5]);
  });

  test('through every page in turn', () => {
    const info = s.find('dz:phase:info');
    for (const [kind, length, index, visible] of [
      ['setup', 4, 1, 4],
      ['play', 14, 1, 11],
      ['play', 14, 12, 3],
      ['play', 12, 12, 1],
      ['sudden', 3, 1, 3],
      ['play', 10, 10, 10],
    ] as const) {
      page(kind, length, index);
      expectBankOnArc(visible);
      expect(s.find('dz:bank').getGUID()).toBe(guid);
      expect(s.objects().filter((piece) => piece.getGMNotes() === 'dz:phase:info')).toEqual([info]);
      take(bank, 1, 'White');
      const [tile] = stack(1);
      expectBankDraw(tile);
      const coin = s.find('dz:setup:coin').getPosition();
      const draw = tile.getPosition();
      expect(Math.hypot(draw.x - coin.x, draw.z - coin.z)).toBeGreaterThan(0.75 + 0.4);
      bank.putObject(tile);
    }
  });
});

test('a queued finite bank uses the setup arc before it spawns', () => {
  initSpice(6, 1, 3, true);
  tracks(6);
  bank.setLock(false);
  bank.setScale([0.96, 0.816, 0.96]);
  queueBank();
  expectBankOnArc(4);
  expect(copy(bank.getScale())).toEqual({ x: 0.75, y: 0.102, z: 0.75 });
  expect(bank.getQuantity()).toBe(4);
});

test('a reload without a track moves the original bank but keeps a player placement', () => {
  initSpice(6, 1, 3);
  const p = copy(bank.getPosition()) as { x: number; y: number; z: number };
  const artwork = bank.data.CustomMesh.DiffuseURL;
  const old = 18.5 / Math.hypot(p.x, p.z);
  bank.setScale([1, 0.15, 1]);
  bank.setPosition([p.x * old, 0.585, p.z * old]);
  reload();
  expect(copy(bank.getScale())).toEqual({ x: 0.75, y: 0.102, z: 0.75 });
  expect(bank.data.CustomMesh.DiffuseURL).toBe(artwork);
  for (const axis of ['x', 'y', 'z'] as const) {
    expect(bank.getPosition()[axis]).toBeCloseTo(p[axis], 7);
  }
  bank.setPosition([19.92, p.y, 4.5]);
  reload();
  expect(copy(bank.getPosition())).toEqual(p);
  bank.setPosition([-13, p.y, -16]);
  reload();
  expect(copy(bank.getPosition())).toEqual({ x: -13, y: p.y, z: -16 });
  take(bank, 2, 'White');
  stack(2);
});

test('a rotated private mat and a blocked stack', () => {
  initSpice(16, 16, 32);
  /* Red is not seated. */
  take(purse, 2, 'Red');
  expect(purse.getQuantity()).toBe(32);
  expect(typed(purse, color, 27)).toBe(true);
  expect(flat(stack(27)[0])).toEqual([spot.x, spot.z]);
  take(purse, 2, 'White');
  expect(purse.getQuantity()).toBe(5);
  expect(recipient).toBe(color);
  for (const tile of stack(27)) {
    purse.putObject(tile);
  }
  take(purse, 5, color);
  stack(5);
  expect(purse.getQuantity()).toBe(27);
});

test('an infinite bag consumes only spice and never tries to unpack a return', () => {
  initSpice(2, 1, 1);
  const pile = mixedPile();
  for (const container of [purse, bank]) {
    expect(s.game.tryObjectEnterContainer(container, pile)).toBe(false);
  }
  pile.data.ContainedObjects[1].GMNotes = 'dz:spice';
  expect(s.game.tryObjectEnterContainer(bank, pile)).toBe(true);
  bank.putObject(pile);
  s.game.onObjectEnterContainer(bank, pile);
  s.flush();
  expect(bank.deposits).toBe(1);
});

test('a drop on the bank consumes the whole pile without a container event', () => {
  initSpice(6, 1, 4);
  bank.putObject = () => {
    throw new Error('A native infinite bag takes only one tile.');
  };
  for (const n of [1, 7]) {
    const pile = spicePile(n);
    s.dropOn(pile, bank);
    expect(pile.isDestroyed()).toBe(true);
  }
  expect(purse.getQuantity()).toBe(4);
  take(bank, 2, 'White');
  for (const tile of stack(2)) {
    s.game.onObjectDrop('White', tile);
    expect(tile.isDestroyed()).toBe(false);
  }
  const mixed = mixedPile();
  s.dropOn(mixed, bank);
  expect(mixed.isDestroyed()).toBe(false);
  const held = spicePile(2);
  held.held_by_color = 'Red';
  s.dropOn(held, bank);
  expect(held.isDestroyed()).toBe(false);
});

test('a native stack returns one coin without a drop event', () => {
  initSpice(6, 1, 4);
  take(bank, 2, 'White');
  const drawn = stack(2);
  const p = bank.getPosition();
  const rest = spicePile(4);
  rest.setPosition([p.x, 1.3, p.z]);
  const above = spicePile(2);
  above.setName('Later');
  above.addTag('personal');
  above.setPosition([p.x, 4, p.z]);
  s.game.onObjectEnterContainer(bank, spicePile(1));
  s.flush();
  expect(rest.isDestroyed()).toBe(true);
  expect(above.isDestroyed()).toBe(false);
  expect(above.getName()).toBe('Later');
  expect(above.hasTag('personal')).toBe(true);
  expect(drawn.every((piece) => !piece.isDestroyed())).toBe(true);
});

test('an old bank takes the coin back into stock', () => {
  initSpice(2, 1, 3, true);
  expect(copy(bank.getScale())).toEqual({ x: 0.75, y: 0.102, z: 0.75 });
  expect(bank.getPosition().y).toBeCloseTo(0.561, 7);
  s.dropOn(spicePile(1), bank);
  expect(bank.getQuantity()).toBe(5);
});

test('no overdraw or withdrawal of foreign and unsplit pieces', () => {
  initSpice(3, 1, 12, true);
  const contents = purse.data.ContainedObjects as Data[];
  contents[1].Number = 3;
  contents[3].GMNotes = 'dz:leader:3';
  expect(typed(purse, 'White', 11)).toBe(true);
  expect(typed(bank, 'White', 5)).toBe(true);
  stack(0);
  expect(typed(purse, 'White', 0)).toBe(true);
  const left = purse.data.ContainedObjects as Data[];
  expect([left.length, left[0].Number, left[1].GMNotes]).toEqual([2, 3, 'dz:leader:3']);
  for (const tile of stack(10)) {
    bank.putObject(tile);
  }
  take(bank, 10, 'White');
  stack(10);
  expect(bank.getQuantity()).toBe(4);
});

test('a helper draws into the case hidden zone without learning its balance', () => {
  initSpice(3, 2, 7);
  s.game.Player.Orange.seated = true;
  typed(purse, 'Orange', 8);
  stack(0);
  expect(recipient).toBe('Red');
  typed(purse, 'Orange', 2);
  expect(purse.getQuantity()).toBe(5);
  for (const tile of stack(2)) {
    expect(tile.getPosition().x).toBeCloseTo(spot.x, 7);
    expect(tile.getPosition().z).toBeCloseTo(spot.z, 7);
  }
  expect(recipient).not.toBe('Orange');
});

test('the host can draw for an empty seat only under its own cover', () => {
  initSpice(2, 2, 3);
  s.game.Player.Red.seated = false;
  zone.data.FogColor = 'White';
  take(purse, 1, 'White');
  stack(0);
  zone.data.FogColor = 'Red';
  take(purse, 1, 'White');
  expect(purse.getQuantity()).toBe(2);
  const [tile] = stack(1);
  expect(tile.getPosition().x).toBeCloseTo(spot.x, 7);
  expect(tile.getPosition().z).toBeCloseTo(spot.z, 7);
});

test('the hidden zone covers even the largest private stack', () => {
  initSpice(2, 2, 99);
  const t = zone.data.Transform;
  purse.held_by_color = 'Red';
  typed(purse, 'Red', 1);
  purse.held_by_color = '';
  t.scaleY = 3;
  typed(purse, 'Red', 99);
  t.scaleY = 10.48;
  t.scaleX = 4;
  typed(purse, 'Red', 1);
  t.scaleX = 20.3;
  zone.data.FogColor = 'White';
  typed(purse, 'Red', 1);
  stack(0);
  zone.data.FogColor = 'Red';
  typed(purse, 'Red', 99);
  expect(purse.getQuantity()).toBe(0);
  expect(Math.max(...stack(99).map((o) => o.getPosition().y))).toBeLessThan(t.posY + t.scaleY / 2);
});
