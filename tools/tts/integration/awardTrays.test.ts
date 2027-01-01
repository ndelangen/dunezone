/* Ported from test-award-trays.py: the card trays through setup, reload and migration from earlier saves. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { createAuctionTable } from './auction';
import type { AuctionTable } from './auction';
import type { Data, FakeObject } from './fakeTable';
import { staticUrl } from './session';

let t: AuctionTable;

beforeEach(() => {
  t = createAuctionTable();
});

afterEach(() => {
  t.s.uninstall();
});

test('a reload removes legacy bidding objects and keeps the cards and count', () => {
  const tags = [
    'dz:bidder:coin',
    'dz:bidder:turn',
    'dz:bidder:high',
    'dz:bidder:hint',
    'dz:bay:auction',
    'dz:bay:count',
    'dz:preload:bay:auction',
    'dz:preload:bay:count',
  ];
  const oldControls = tags.map((tag) => t.s.spawnObjectData({ data: { Name: 'BlockSquare', GMNotes: tag } }));
  t.play.auction.count = 1;
  for (let i = 0; i < 2; i += 1) {
    t.reload();
    for (const object of oldControls) {
      expect(object.isDestroyed(), object.getGMNotes()).toBe(true);
    }
    expect(t.bidButton('Pass')).toBeDefined();
    expect(t.play.auction.count).toBe(1);
    expect(t.lot.getGUID()).toBe(t.play.auction.current);
    expect(t.play.bidder.lot).toBe(t.play.auction.current);
  }
});

test('tray emblems and card drops share the same wells', () => {
  t.lot.destruct();
  t.play.phases[0].id = 'storm';
  const card = t.card(0);
  const occupied: [number, number][] = [];
  const wells: [string, string, number, number][] = [
    ['treachery', 'projectile', -19.03, 3.34],
    ['spent', 'flip', -21.36, 3.34],
    ['waiting', 'bidding_standalone', -21.36, 0],
    ['current', 'hammer', -19.03, 0],
    ['reserve', 'hand-receiving', -21.36, -3.34],
    ['spice', 'spice-blow_standalone', 19.03, 6.68],
    ['peekA', 'eye', 19.03, 3.34],
    ['peekB', 'eye', 21.36, 3.34],
    ['first', 'spice', 19.03, 0],
    ['second', 'spice', 21.36, 0],
    ['storm', 'storrm_standalone', 19.03, -3.34],
    ['used', 'storrm_standalone', 21.36, -3.34],
  ];
  for (const [key, icon, x, z] of wells) {
    const well = t.s.find('dz:bay:tray:' + key);
    expect(well.getLock()).toBe(true);
    expect(well.interactable).toBe(false);
    const [tray, emblem] = well.data.ChildObjects as Data[];
    expect(emblem!.CustomMesh.MeshURL).toBe(staticUrl(`/obj/icon/${icon}.obj`));
    for (const piece of [tray!, emblem!]) {
      expect(piece.CustomMesh.ColliderURL).toBe(staticUrl('/obj/copperplate/collider.obj'));
    }
    const mesh = tray!.CustomMesh;
    expect(mesh.MeshURL).toBe(staticUrl('/obj/wells/tray.obj'));
    expect(mesh.DiffuseURL).toBe(staticUrl(`/obj/wells/${key === 'current' ? 'lot' : 'tray'}.png`));
    const origin = well.getPosition();
    const offset = tray!.Transform;
    expect(origin.x + offset.posX).toBeCloseTo(x, 7);
    expect(origin.y + offset.posY).toBeCloseTo(0.5, 7);
    expect(origin.z + offset.posZ).toBeCloseTo(z, 7);
    for (const [px, pz] of occupied) {
      expect(Math.abs(x - px) >= 2.24 || Math.abs(z - pz) >= 3.1, key).toBe(true);
    }
    occupied.push([x, z]);
    for (const down of [true, false]) {
      card.is_face_down = down;
      card.setPosition([x + 0.3, 0.58, z - 0.5]);
      t.decks.drop(card, t.play, 'White');
      expect(card.getPosition()).toEqual({ x, y: 0.58, z });
      expect(card.is_face_down).toBe(down);
    }
  }
});

/* Clears the bays and starts the opening with the slots parked out of sight. */
function preload() {
  for (const o of t.s.objects()) {
    if (o.getGMNotes().startsWith('dz:bay:')) {
      o.destruct();
    }
  }
  const spawn = t.g.spawnObjectData;
  t.g.spawnObjectData = (params: { data: Data }) => {
    if ((params.data.GMNotes ?? '').startsWith('dz:preload:bay:')) {
      const p = params.data.Transform;
      expect(p.posY < -4 && p.posX > 40 && p.posZ > 40 && params.data.Locked).toBeTruthy();
    }
    return spawn(params);
  };
  t.play.opening = { index: 1, steps: [{ kind: 'traitors' }, { kind: 'treachery' }, { kind: 'forces' }] };
  for (const [role, z] of [
    ['spice', 6.68],
    ['storm', -3.34],
  ] as const) {
    t.s.spawnObjectData({
      data: { Name: 'Deck', GMNotes: 'dz:supply:' + role, Transform: { posX: 19.03, posY: 1.15, posZ: z, rotZ: 180 } },
    });
  }
  t.decks.start(t.play);
  const parked: Record<string, FakeObject> = Object.fromEntries(
    t.s
      .objects()
      .filter((o) => o.getGMNotes().startsWith('dz:preload:bay:'))
      .map((o) => [o.getGMNotes().slice('dz:preload:bay:'.length), o])
  );
  expect(Object.keys(parked)).toHaveLength(12);
  return parked;
}

function hidden(piece: FakeObject) {
  return Object.values((piece.hidden ?? {}) as Record<string, string>);
}

function checkHiddenTrays(parked: Record<string, FakeObject>) {
  for (const [key, piece] of Object.entries(parked)) {
    expect(t.s.find('dz:preload:bay:' + key).getGUID()).toBe(piece.getGUID());
    expect(hidden(piece)).toEqual(expect.arrayContaining(['Grey', 'Red']));
    expect(piece.getLock() && !piece.interactable).toBe(true);
  }
}

function checkStockSlide() {
  const stock = ['spice', 'storm'].map((role) => t.s.find('dz:supply:' + role));
  for (const deck of stock) {
    expect(deck.getPosition().y < 0 && deck.getLock()).toBe(true);
    expect(Math.max(...Object.values(deck.getScale() as Record<string, number>))).toBeLessThanOrEqual(0.001);
  }
  t.s.flush(32);
  expect(stock.every((o) => o.getPosition().y > 1.15 && o.getLock())).toBe(true);
  expect(stock.every((o) => o.getScale().x === 1)).toBe(true);
  return stock;
}

function checkVisibleTrays(parked: Record<string, FakeObject>, stock: FakeObject[]) {
  for (const [key, piece] of Object.entries(parked)) {
    expect(t.s.find('dz:bay:' + key).getGUID()).toBe(piece.getGUID());
    expect([piece.getLock(), piece.interactable]).toEqual([true, false]);
    expect(hidden(piece)).toHaveLength(0);
  }
  expect(parked['tray:used']!.getPosition().x).toBe(21.36);
  for (const deck of stock) {
    expect(deck.getPosition().y).toBeCloseTo(1.15, 7);
    expect(deck.is_face_down && !deck.getLock()).toBe(true);
  }
}

test('the opening reuses hidden slots and waits for the last slide', () => {
  const parked = preload();
  t.reload();
  t.enableClock();
  let completions = 0;
  const advanceTo = (step: number) => {
    t.play.opening.index = step;
    t.decks.setup(t.play, false, () => {
      completions += 1;
    });
  };
  advanceTo(2);
  expect(completions).toBe(1);
  checkHiddenTrays(parked);
  const last = parked['tray:used']!;
  last.loading_custom = true;
  advanceTo(3);
  t.s.flush(90);
  expect(completions).toBe(1);
  expect(Object.values(parked).every((o) => o.getPosition().y < -4)).toBe(true);
  last.loading_custom = false;
  t.s.flush(14);
  expect(parked['tray:spice']!.getPosition().y).toBeGreaterThan(-1);
  expect(last.getPosition().y).toBeLessThan(-4);
  const stock = checkStockSlide();
  expect(last.getPosition().y).toBeGreaterThan(-1);
  expect(last.getPosition().x).toBeLessThan(21.36);
  expect(completions).toBe(1);
  t.s.flush();
  expect(completions).toBe(2);
  checkVisibleTrays(parked, stock);
  advanceTo(3);
  expect(completions).toBe(3);
});

test('missing tray art does not block setup', () => {
  const parked = preload();
  t.enableClock();
  parked['tray:used']!.loading_custom = true;
  t.play.opening.index = 3;
  let completions = 0;
  t.decks.setup(t.play, false, () => {
    completions += 1;
  });
  t.s.flush(61 * 60);
  expect(completions).toBe(1);
  expect(parked['tray:current']!.getPosition().x).toBe(-19.03);
  expect(parked['tray:current']!.getLock()).toBe(true);
});

test('reloading before a slide starts settles the existing slots', () => {
  const parked = preload();
  t.enableClock();
  t.play.opening.index = 3;
  t.decks.setup(t.play);
  t.s.flush(6);
  expect(parked['tray:current']!.getPosition().y).toBeLessThan(-4);
  t.reload();
  for (const [key, piece] of Object.entries(parked)) {
    expect(t.s.find('dz:bay:' + key).getGUID()).toBe(piece.getGUID());
    expect(piece.getPosition().y).toBeGreaterThanOrEqual(-0.5);
    expect([piece.getLock(), piece.interactable]).toEqual([true, false]);
    expect(hidden(piece)).toHaveLength(0);
  }
});

test('saved stations keep the lot when replacing old outlines', () => {
  const pieces = () =>
    t.s
      .objects()
      .filter((o) => o.getGMNotes().startsWith('dz:bay:'))
      .map((o) => o.getGUID() as string)
      .sort();
  const before = pieces();
  expect(before).toHaveLength(12);
  t.reload();
  expect(pieces()).toEqual(before);
  t.s.find('dz:bay:tray:current').destruct();
  t.s.spawnObjectData({ data: { Name: '3DText', GMNotes: 'dz:bay:current' } });
  t.s.spawnObjectData({ data: { Name: 'BlockSquare', GMNotes: 'dz:bay:lines' } });
  t.reload();
  expect(pieces()).toHaveLength(12);
  expect(before.filter((guid) => pieces().includes(guid))).toHaveLength(11);
  expect(t.s.find('dz:bay:tray:current').getLock()).toBe(true);
  expect(t.bidButton('Pass')).toBeDefined();
  expect(t.play.auction.current).toBe(t.lot.getGUID());
});

test('lettered trays and legacy labels move their piles once', () => {
  t.win('White');
  t.play.auction.payment = { lot: t.lot.getGUID(), step: 0 };
  const auction = t.s.spawnObjectData({ data: { Name: 'BlockSquare', GMNotes: 'dz:bay:auction' } });
  auction.setPosition([-17.52, 0.67, -4.5]);
  const count = t.s.spawnObjectData({ data: { Name: '3DText', GMNotes: 'dz:bay:count' } });
  count.setPosition([-17.52, 0.54, -5.55]);
  const extras = t.s.spawnObjectData({ data: { Name: 'Custom_Model_Bag', GMNotes: 'dz:case' } });
  extras.setPosition([-19.92, 0.91, -4.5]);
  const waitingPile = t.pair();
  const old: Record<string, { x: number; z: number; piece?: FakeObject; guid?: string; down?: boolean }> = {
    current: { x: -17.52, z: 0, piece: t.lot },
    waiting: { x: -19.92, z: 0, piece: waitingPile },
    treachery: { x: -17.52, z: 4.5 },
    spent: { x: -19.92, z: 4.5 },
    spice: { x: 17.52, z: 4.5 },
    first: { x: 17.52, z: 0 },
    second: { x: 17.52, z: -4.5 },
    storm: { x: 19.92, z: 0 },
    used: { x: 19.92, z: -4.5 },
  };
  waitingPile.data.ContainedObjects[0].GUID = 'top';
  for (const [key, slot] of Object.entries(old)) {
    const label = t.s.find('dz:bay:tray:' + key);
    if (key === 'current') {
      label.setGMNotes('dz:bay:current');
    }
    label.setPosition([slot.x, -0.59, slot.z - 1.95]);
    const piece = slot.piece ?? t.card(0);
    piece.setPosition([slot.x + 0.01, 1.18, slot.z]);
    piece.setRotation([0, 173, slot.piece ? 180 : 0]);
    slot.guid = piece.getGUID();
    slot.down = piece.is_face_down;
  }
  t.play.weather = { step: 0, second: true };
  for (let i = 0; i < 2; i += 1) {
    t.reload();
    for (const [key, slot] of Object.entries(old)) {
      const well = t.s.find('dz:bay:tray:' + key).getPosition();
      const piece = t.g.getObjectFromGUID(slot.guid);
      const p = piece.getPosition();
      expect([p.x, p.z, p.y], key).toEqual([well.x, well.z, 1.18]);
      expect(piece.getRotation().y).toBe(173);
      expect(piece.is_face_down).toBe(slot.down);
    }
    expect(waitingPile.data.ContainedObjects[0].GUID).toBe('top');
    expect(t.play.auction.current).toBe(t.lot.getGUID());
    expect(t.play.bidder.high).toBe(1);
    expect(t.play.bidder.amount).toBe(3);
    expect(t.play.bidder.turn).toBeFalsy();
    expect(t.play.weather.second).toBe(true);
    expect(t.play.auction.payment.winner).toBe(1);
    expect(t.play.auction.payment.amount).toBe(3);
    expect(auction.isDestroyed() && count.isDestroyed()).toBe(true);
    expect([extras.getPosition().x, extras.getPosition().z]).toEqual([-19.03, 6.68]);
  }
});

test('old coordinates without matching furniture do not move cards', () => {
  const spare = t.card(-17.52);
  spare.setPosition([-17.52, 0.66, 4.5]);
  const other = t.card(17.52);
  other.setPosition([17.52, 0.66, 4.7]);
  t.s.find('dz:bay:tray:spice').setPosition([17.52, -0.59, 4.5 - 1.95]);
  t.reload();
  expect([spare.getPosition().x, spare.getPosition().z]).toEqual([-17.52, 4.5]);
  expect([other.getPosition().x, other.getPosition().z]).toEqual([17.52, 4.7]);
});
