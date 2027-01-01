/* Ported from test-weather.py: the spice and storm cards in the physical trays. */
import { afterEach, beforeEach, describe, expect, test } from 'vite-plus/test';

import type { Blow } from '../runtime/weatherPlacement';
import type { Data, FakeObject } from './fakeTable';
import { playState } from './fixtures';
import { createTestSession } from './session';
import type { TestSession } from './session';

const SPICE = 'dz:supply:spice';
const HILL_BLOW = `${SPICE}|{"effect":{"amount":1,"territories":["hill"]}}`;

let s: TestSession;
let play: Data;
let moved: number;
let notice: string | undefined;
let bank: FakeObject;

function fresh() {
  s?.uninstall();
  s = createTestSession(undefined, { host: false });
  s.start();
  s.game.printToAll = (text: string) => {
    notice = text;
  };
  const { seats } = s.session().session;
  seats.push('White', 'Red');
  play = { phases: [{ id: 'spice-blow' }, { id: 'storm' }], roster: seats };
  decks().start(playState(play));
  s.flush();
  moved = 0;
  notice = undefined;
}

beforeEach(fresh);

afterEach(() => {
  s.uninstall();
});

const decks = () => s.modules().Decks;
const turnCoin = () => decks().weatherTurn(play);
const dropCoin = (x: number, z: number) => decks().weatherDrop(play, { x, z }) as boolean;
const weather = () => play.weather as Data;

function phase(step: number) {
  play.phaseStep = step;
  /* The title is the first of the values Decks.weather returns. */
  const [title] = decks().weather(play);
  return title;
}

/* A save and reload, as JSON.decode(JSON.encode(play)) did. */
function roundTrip() {
  play = JSON.parse(JSON.stringify(play));
}

function flip() {
  notice = undefined;
  decks().weatherFlip(play, undefined, (_: unknown, n: number) => {
    moved += n;
    return true;
  });
  s.flush();
}

const location = (slot: string) => s.find(`dz:bay:tray:${slot}`).getPosition();

function card(slot: string, note = SPICE, { down = true, count = 1 } = {}) {
  const p = location(slot);
  const data: Data = {
    Name: 'CardCustom',
    GMNotes: note,
    Transform: { posX: p.x, posY: 1, posZ: p.z, rotZ: down ? 180 : 0 },
  };
  if (count > 1) {
    data.Name = 'Deck';
    data.ContainedObjects = Array.from({ length: count }, () => ({ Name: 'CardCustom', GMNotes: note }));
  }
  return s.spawnObjectData({ data }) as FakeObject;
}

function expectCard(piece: FakeObject, slot: string, { down = true } = {}) {
  const actual = piece.getPosition();
  const expected = location(slot);
  expect([actual.x, actual.z], notice).toEqual([expected.x, expected.z]);
  expect(piece.is_face_down).toBe(down);
}

function spiceNote(effect: Data, single: boolean) {
  const deck = {
    asset: { type: 'deck', name: 'Spice' },
    front: '',
    back: '/published/decks/spice/back.jpg',
    members: [
      {
        count: 1,
        front: '/published/cards/blow/card.jpg',
        asset: {
          name: 'Blow',
          type: 'card-spice',
          data: { spiceBlow: effect as Blow, physicalSize: 1 },
        },
      },
    ],
  };
  const supply = single ? { ...deck.members[0]!, back: deck.back } : deck;
  const data = s.modules().Pieces.asset(supply);
  decks().annotate(data, supply, 'spiceExtras');
  return data.GMNotes as string;
}

function board() {
  play.boardId = 'arrakis';
  play.labels = [
    { key: 'hill', name: 'Hill', x: 0.5, y: 0.5 },
    { key: 'valley', name: 'Valley', x: 0.75, y: 0.5 },
  ];
  const detail = {
    width: 0.01,
    decals: [],
    boundaries: [
      [
        [-3, -3],
        [3, -3],
        [3, 3],
        [-3, 3],
        [-3, -3],
      ],
    ],
  };
  play.details = [detail, detail];
  s.spawnObjectData({ data: { GMNotes: 'dz:terrain:1', Locked: true, Transform: { posX: 0, posY: 0.5, posZ: 0 } } });
  s.spawnObjectData({ data: { GMNotes: 'dz:terrain:2', Locked: true, Transform: { posX: 7.5, posY: 0.5, posZ: 0 } } });
  bank = s.spawnObjectData({
    data: { GMNotes: 'dz:bank', Locked: true, ContainedObjects: [{ Name: 'Custom_Tile', GMNotes: 'dz:spice' }] },
  }) as FakeObject;
}

function blow(tokens: Data[], { mine = false, board: boardId = 'arrakis', single = false } = {}) {
  const effect = {
    amount: mine ? 4 : 1,
    territories: ['hill'],
    spots: [[244, 244]],
    boardId,
    tokens,
    replaceSpice: mine,
  };
  return card('spice', spiceNote(effect, single));
}

function discoveryStock(...keys: string[]) {
  const members = keys.map((key, i) => ({
    count: 1,
    asset: { type: 'token-disc', name: 'Secret', data: { physicalSize: 2, backKey: key } },
    front: `/published/discs/secret${i}/token.jpg`,
    back: `/published/discs/${i}.back/token.jpg`,
  }));
  const supply = { asset: { type: 'bundle', name: 'Discovery' }, front: '', members };
  const shared: GObjectData[] = [];
  const plan: GObjectData[] = [];
  const { Discoveries, Pieces } = s.modules();
  Discoveries.collect(shared, Pieces.asset(supply), supply, 'discovery');
  play.discoveryCases = Discoveries.plan(plan, shared);
  for (const data of plan) {
    s.spawnObjectData({ data });
  }
}

const discovery = (key: string) => ({ kind: 'discovery', key, id: 'back', territory: 'valley', spot: [366, 244] });
const xz = (o: FakeObject) => [o.getPosition().x, o.getPosition().z];

test('only the selected eye reveals and neither refills', () => {
  const draw = card('spice', SPICE, { count: 4 });
  const [a, b] = [card('peekA'), card('peekB')];
  turnCoin();
  flip();
  expectCard(b, 'second', { down: false });
  expectCard(a, 'peekA');
  expect(weather().second).toBeTruthy();
  turnCoin();
  flip();
  expectCard(a, 'first', { down: false });
  expectCard(b, 'second', { down: false });
  expect(draw.getQuantity()).toBe(4);
  expectCard(draw, 'spice');
});

test('the other eye does not block an ordinary draw', () => {
  const draw = card('spice');
  const b = card('peekB', 'dz:supply:storm', { down: false });
  b.held_by_color = 'White';
  const other = card('peekB');
  flip();
  expectCard(draw, 'first', { down: false });
  expectCard(b, 'peekB', { down: false });
  expectCard(other, 'peekB');
});

test.each(['held', 'locked', 'moving', 'face up', 'wrong deck', 'stack', 'conflict'])(
  'an invalid eye (%s) never falls through to the deck',
  (issue) => {
    const draw = card('spice');
    const piece = card('peekA', issue === 'wrong deck' ? 'dz:supply:storm' : SPICE, {
      down: issue !== 'face up',
      count: issue === 'stack' ? 2 : 1,
    });
    piece.held_by_color = issue === 'held' ? 'White' : '';
    piece.resting = issue !== 'moving';
    piece.setLock(issue === 'locked');
    const extra = issue === 'conflict' ? card('peekA') : undefined;
    flip();
    expect(notice).toBeTruthy();
    expectCard(draw, 'spice');
    expectCard(piece, 'peekA', { down: issue !== 'face up' });
    if (extra) {
      expectCard(extra, 'peekA');
    }
  }
);

test('the discard must accept the card', () => {
  const staged = card('peekB');
  const target = card('second', SPICE, { down: false });
  turnCoin();
  target.held_by_color = 'Red';
  flip();
  expectCard(staged, 'peekB');
  target.held_by_color = '';
  const conflict = card('second', SPICE, { down: false });
  flip();
  expectCard(staged, 'peekB');
  conflict.destruct();
  flip();
  expectCard(staged, 'second', { down: false });
  expect(weather().size).toBe(2);
});

test('an occupied eye prevents recycling an empty deck', () => {
  const discard = card('first', SPICE, { down: false });
  const staged = card('peekB');
  for (let i = 0; i < 2; i += 1) {
    flip();
    expect(weather().recycle).toBeFalsy();
    expectCard(discard, 'first', { down: false });
    expectCard(staged, 'peekB');
  }
  turnCoin();
  flip();
  expectCard(staged, 'second', { down: false });
});

test('either eye cancels pending recycling without revealing', () => {
  const discard = card('first', SPICE, { down: false });
  for (const slot of ['peekA', 'peekB']) {
    flip();
    expect(weather().recycle).toBeTruthy();
    const staged = card(slot);
    flip();
    expect(weather().recycle).toBeFalsy();
    expectCard(discard, 'first', { down: false });
    expectCard(staged, slot);
    staged.destruct();
  }
  flip();
  flip();
  expectCard(discard, 'spice');
});

test('a mine places one printed token without spending its yield', () => {
  board();
  const art = '/published/discs/mine4/token.jpg?v=2';
  blow(
    [
      {
        kind: 'mine',
        name: 'Spice Mine 4',
        type: 'token-disc',
        physicalSize: 0.8,
        id: 'mine4',
        front: art,
        back: art,
        territory: 'hill',
        spot: [244, 244],
      },
    ],
    { mine: true }
  );
  flip();
  expect(phase(0)).toContain('spice mine');
  expect(dropCoin(7.5, 0)).toBe(true);
  expect(weather().blow).toBeTruthy();
  expect(dropCoin(0, 0)).toBe(true);
  expect(dropCoin(0, 0)).toBeFalsy();
  const mine = s.find('dz:blow:mine4');
  expect(xz(mine)).toEqual([0, 0]);
  expect(mine.getScale().x).toBeCloseTo(0.32, 7);
  const image = mine.data.CustomImage;
  expect(image.ImageURL).toBe('https://dune.zone/api/tts/v1/images/discs/mine4/token.jpg?v=2');
  expect(image.ImageSecondaryURL).toBe(image.ImageURL);
  expect(bank.getQuantity()).toBe(1);
});

test.each([
  [1, 'hiereg'],
  [2, 'smuggler'],
])('each discovery (%i, %s) draws from its own case face down alongside spice', (index, key) => {
  board();
  discoveryStock('hiereg', 'smuggler');
  const drawCase = s.find(`dz:draw:discovery:${index}`);
  const drawn = blow([discovery(key)]);
  flip();
  expect(drawCase.getQuantity()).toBe(1);
  expect(bank.getQuantity()).toBe(1);
  expect(drawn.getGMNotes()).not.toContain('secret');
  roundTrip();
  expect(phase(0)).toContain('discovery');
  flip();
  expect(drawCase.getQuantity()).toBe(0);
  expect(s.find(`dz:draw:discovery:${3 - index}`).getQuantity()).toBe(1);
  const tile = s.find(`dz:discovery:${index}`);
  expect(tile.is_face_down).toBe(true);
  expect(tile.data.Nickname).toBe('Discovery token');
  expect(tile.data.CustomImage.ImageSecondaryURL).toContain(`/${index - 1}.back/`);
  expect(xz(tile)).toEqual([7.5, 0]);
  expect(s.find('dz:spice').getPosition().x).toBe(0);
  expect(weather().second).toBeTruthy();
});

test.each([
  [['hiereg'], 2],
  [['hiereg', 'hiereg'], 1],
  [['smuggler'], 1],
])('insufficient or ambiguous discovery stock (%j, %i markers) never spends spice', (keys, count) => {
  board();
  discoveryStock(...keys);
  blow(Array.from({ length: count }, () => discovery('hiereg')));
  flip();
  expect(notice).toContain('by hand');
  expect(weather().blow).toBeFalsy();
  expect(s.find('dz:draw:discovery:1').getQuantity()).toBe(1);
  expect(bank.getQuantity()).toBe(1);
});

test('custom prints keep their shape and leave room for the spice', () => {
  board();
  blow(
    [
      {
        kind: 'custom',
        type: 'token-plate',
        id: 'square',
        name: 'Square',
        spot: [244, 244],
        territory: 'hill',
        front: '/published/tiles/a/face.jpg',
        back: '/published/tiles/a/back.jpg',
      },
    ],
    { single: true }
  );
  flip();
  flip();
  const square = s.find('dz:blow:square');
  expect(square.data.CustomImage.CustomTile.Type).toBe(0);
  expect(square.data.CustomImage.ImageSecondaryURL).toBe('https://dune.zone/api/tts/v1/images/tiles/a/back.jpg');
  const p = square.getPosition();
  expect(p.x ** 2 + p.z ** 2).toBeGreaterThan(1);
  expect(s.find('dz:spice').getPosition().x).toBe(0);
});

describe('bad marker art and marks on an unrelated board are manual', () => {
  test('bad art', () => {
    board();
    blow([{ kind: 'mine', id: 'mine4', spot: [244, 244], front: 'invalid', back: 'invalid' }], { mine: true });
    flip();
    expect(notice).toContain('by hand');
    expect(weather().blow).toBeFalsy();
    expect(bank.getQuantity()).toBe(1);
  });

  test('an unrelated board', () => {
    board();
    blow(
      [
        {
          kind: 'custom',
          id: 'extra',
          spot: [366, 244],
          front: '/published/tiles/a/face.jpg',
          back: '/published/tiles/a/back.jpg',
        },
      ],
      { board: 'other' }
    );
    flip();
    expect(notice).toContain('by hand');
    expect(bank.getQuantity()).toBe(1);
  });
});

test('a failed draw cannot replay an already placed marker', () => {
  board();
  discoveryStock('hiereg');
  blow([discovery('hiereg')]);
  flip();
  bank.takeObject = () => {
    throw new Error('Interrupted');
  };
  flip();
  expect(notice).toContain('by hand');
  expect(weather().blow).toBeFalsy();
  expect(dropCoin(0, 0)).toBeFalsy();
  expect(s.find('dz:draw:discovery:1').getQuantity()).toBe(0);
});

test('running out of stock after the reveal can be skipped without spending spice', () => {
  board();
  discoveryStock('hiereg');
  blow([discovery('hiereg')]);
  flip();
  s.find('dz:draw:discovery:1').takeObject();
  flip();
  expect(notice).toContain('discovery');
  expect(weather().blow).toBeTruthy();
  turnCoin();
  expect(weather().blow).toBeFalsy();
  expect(bank.getQuantity()).toBe(1);
});

test('a staged effect still needs a second flip', () => {
  board();
  const staged = card('peekA', HILL_BLOW);
  flip();
  expectCard(staged, 'first', { down: false });
  expect(weather().blow.amount).toBe(1);
  expect(bank.getQuantity()).toBe(1);
  flip();
  expect(bank.getQuantity()).toBe(0);
  expect(weather().blow).toBeFalsy();
  expect(weather().second).toBeTruthy();
});

test('phase changes and a reload keep each pending effect until it is used', () => {
  board();
  play.phases = [{ id: 'storm' }, { id: 'spice-blow' }];
  const storm = card('storm', 'dz:supply:storm|{"effect":3}');
  const spice = card('spice', HILL_BLOW);
  phase(2);
  flip();
  phase(3);
  turnCoin();
  flip();
  expectCard(spice, 'second', { down: false });
  roundTrip();
  expect(phase(2)).toBe('Move 3 sectors');
  expect([moved, bank.getQuantity()]).toEqual([0, 1]);
  flip();
  expect(phase(3)).toBe('Place 1 spice');
  flip();
  expect(phase(2)).toBe('Return storm card');
  flip();
  expectCard(storm, 'storm');
  expect(phase(3)).toBe('Spice blow   /   A');
  expect(phase(2)).toBe('Storm deck');
  expect([moved, bank.getQuantity()]).toEqual([3, 0]);
});

test('replacing a discard with an identical print cancels the effect', () => {
  const old = card('storm', 'dz:supply:storm|{"effect":3}');
  phase(1);
  flip();
  phase(2);
  old.destruct();
  const replacement = card('used', 'dz:supply:storm|{"effect":3}', { down: false });
  phase(1);
  flip();
  expect(notice).toContain('discard changed');
  expect(moved).toBe(0);
  expectCard(replacement, 'used', { down: false });
  expect(weather().move).toBeFalsy();
});

test('a card landing after a phase change still needs a deliberate flip', () => {
  card('storm', 'dz:supply:storm|{"effect":2}', { count: 3 });
  phase(1);
  decks().weatherFlip(play, undefined, (_: unknown, n: number) => {
    moved += n;
    return true;
  });
  phase(2);
  s.flush();
  expect(moved).toBe(0);
  expect(phase(1)).toBe('Move 2 sectors');
  flip();
  expect(moved).toBe(2);
});

test.each(['guid', 'effect', undefined])(
  'a card merged into the discard must match by identity and effect (changed: %s)',
  (changed) => {
    board();
    const prior = card('first', SPICE, { down: false });
    const draw = card('spice', HILL_BLOW);
    flip();
    phase(1);
    const guid = draw.getGUID();
    prior.destruct();
    draw.destruct();
    const pile = card('first', HILL_BLOW, { down: false, count: 2 });
    const member = pile.data.ContainedObjects[1];
    member.GUID = changed === 'guid' ? 'other' : guid;
    member.GMNotes = changed === 'effect' ? SPICE : HILL_BLOW;
    phase(0);
    flip();
    expect(bank.getQuantity()).toBe(changed ? 1 : 0);
    if (changed) {
      expect(notice).toContain('discard changed');
    }
  }
);

test('redrawing the same card on the other pile retires the first offer', () => {
  board();
  const draw = card('spice', HILL_BLOW);
  flip();
  phase(2);
  const p = location('spice');
  draw.setPosition([p.x, 1, p.z]);
  draw.setRotation([0, 180, 180]);
  turnCoin();
  flip();
  expectCard(draw, 'second', { down: false });
  flip();
  expect(bank.getQuantity()).toBe(0);
  expect(phase(0)).toBe('Spice blow   /   A');
  expect(weather().blow).toBeFalsy();
});

test('the storm ignores both eyes', () => {
  play.phaseStep = 1;
  const [a, b] = [card('peekA'), card('peekB', SPICE, { count: 2 })];
  const storm = card('storm', 'dz:supply:storm|{"effect":3}');
  flip();
  expectCard(storm, 'used', { down: false });
  expect(weather().move).toBe(3);
  expectCard(a, 'peekA');
  expectCard(b, 'peekB');
});
