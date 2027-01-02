/* Ported from test-seating.py: TTS color changes against the deal, trades, hands and saves. */
import { afterEach, describe, expect, test } from 'vite-plus/test';

import { clickControl } from './controls';
import { COLORS } from './fakeTable';
import type { Data, FakeObject } from './fakeTable';
import { createTestSession, responses } from './session';
import type { TestSession } from './session';

const RGB =
  'ffffff da1918 f4641d 31b32b 1f87ff a020f0 e7e52c 21b19b 713b17 f570ce 1f3a8b 036f4f b4fdc0 cdab80 4bd2ff 995380'.split(
    ' '
  );
const palette = Object.fromEntries(COLORS.map((color, i) => [color, RGB[i]]));

type Refusal = 'error' | 'pending' | true;

let s: TestSession;
let occupied: number;
let positions: { x: number; z: number }[];
/* Each color change TTS was asked for, and how the test answers them, counted from one. */
let attempts: [string, PlayerSeatColor][];
let refuse: Record<number, Refusal>;
let deferred: Record<number, () => void>;
let rig: { delay: number; silent: boolean; saveDuringMove: boolean; inFlight?: string };

afterEach(() => {
  s?.uninstall();
});

const g = () => s.game;
const messages = () => s.messages.public;

function hand(color: string) {
  return (g().Hands.getHands() as FakeObject[]).find((o) => o.data.FogColor === color);
}

function setPreferences(rows: Data[], preferences: (Data | string)[]) {
  rows.splice(2);
  preferences.forEach((choice, i) => {
    if (i >= rows.length) {
      const key = String.fromCharCode(97 + i);
      rows.push({ ...rows[0], id: key.repeat(32), name: key, slug: key, familyId: key });
    }
    Object.assign(rows[i], typeof choice === 'string' ? { preferredColors: [choice] } : choice);
  });
}

function table(preferences: (Data | string)[], seated?: number, delay = 0) {
  const fixtures = responses();
  const rows = fixtures['rulesets/r'].factions as Data[];
  setPreferences(rows, preferences);
  for (const row of rows) {
    fixtures['factions/' + row.id] ??= { ...fixtures['factions/' + rows[0].id], id: row.id };
  }
  s = createTestSession(fixtures, {
    fetch: (key: string) => {
      if (!(key in fixtures)) {
        throw new Error(`No fixture answers ${key}`);
      }
      return structuredClone(fixtures[key]);
    },
  });
  attempts = [];
  refuse = {};
  deferred = {};
  rig = { delay, silent: false, saveDuringMove: false };
  const game = g();
  game.stringColorToRGB = (color: string) => {
    const hex = palette[color];
    if (!hex) {
      throw new Error(`No RGB for ${color}`);
    }
    const channel = (at: number) => parseInt(hex.slice(at, at + 2), 16) / 255;
    return { r: channel(0), g: channel(2), b: channel(4) };
  };
  for (const color of COLORS) {
    const p = game.Player[color];
    p.getHandCount = () => (hand(color) ? 1 : 0);
    p.getHandObjects = () => hand(color)!.cards ?? [];
    p.setHandTransform = (t: Data) => hand(color)!.setPosition([t.position.x, t.position.y, t.position.z]);
    p.lookAt = () => {
      if (!p.host) {
        throw new Error(`The camera of ${color} moved.`);
      }
    };
    p.changeColor = (destination: PlayerSeatColor) => {
      const target = game.Player[destination];
      attempts.push([color, destination]);
      if (!(p.seated && hand(color) && hand(destination) && !target.seated)) {
        throw new Error(`${color} cannot change to ${destination}.`);
      }
      const result = refuse[attempts.length];
      if (result === 'error') {
        throw new Error('TTS denied a color switch');
      }
      if (result === true) {
        return false;
      }
      const change = () => {
        [p.seated, target.seated] = [false, true];
        [target.steam_id, p.steam_id] = [p.steam_id, undefined];
        [target.host, p.host] = [p.host, false];
        if (rig.saveDuringMove) {
          rig.inFlight = game.onSave();
        }
        if (!rig.silent) {
          game.onPlayerChangeColor(destination);
        }
      };
      if (result === 'pending') {
        deferred[attempts.length] = change;
      } else if (rig.delay === 0) {
        change();
      } else {
        game.Wait.frames(change, rig.delay);
      }
      return true;
    };
  }
  game.Player.Grey = { seated: false, steam_id: 'spectator' };
  game.Player.Black = { seated: true, steam_id: 'gm' };
  occupied = seated ?? rows.length;
  COLORS.forEach((color, i) => {
    const player = game.Player[color];
    player.seated = i < occupied;
    player.steam_id = player.seated ? `private-${i}` : undefined;
  });
  return game;
}

function load(saved?: Data) {
  s.discardCallbacks();
  s.start();
  g().onLoad(saved === undefined ? '' : JSON.stringify(saved));
  s.flush();
}

function draft(preferences: (Data | string)[], seated?: number, delay = 0) {
  table(preferences, seated, delay);
  load({ stage: 'draft', count: preferences.length, rule: 'kiss' });
  positions = COLORS.slice(0, preferences.length).map((color) => {
    const p = hand(color)!.getPosition();
    return { x: p.x, z: p.z };
  });
}

const pickFactions = (count: number) => {
  for (let i = 1; i <= count; i += 1) {
    s.flip(s.find(`dz:draft:crest:${i}`));
  }
};
const startDraft = (duration?: number) => clickControl(s, 'dz:draft:start', 'White', duration);
const startTrade = (color = 'White', duration?: number) => clickControl(s, 'dz:swap:start', color, duration);

function deal(preferences: (Data | string)[], { seated, delay = 0, finish = true }: Data = {}) {
  draft(preferences, seated, delay);
  pickFactions(positions.length);
  startDraft(finish ? undefined : 0);
}

/* Draws from the end so a player must switch even if the random deal matched each faction to its color. */
function dealReversed(colors: string[], seated: number) {
  draft(colors, seated);
  pickFactions(colors.length);
  s.useRandom((count?: number) => count ?? 0);
  startDraft(0);
  s.useRandom(s.random);
}

function state() {
  const saved = g().onSave() as string;
  expect(saved).not.toContain('private-');
  return JSON.parse(saved) as Data;
}

const seats = () => state().seats as PlayerSeatColor[];
const readySeats = () => new Set((state().picks as Data[]).filter((p) => p.ready).map((p) => p.seat as number));
const text = (key: string) => s.find(`dz:swap:${key}`).data.Text.Text as string;
const privateColors = () =>
  new Set(
    s
      .objects()
      .filter((o) => o.getGMNotes() === 'dz:private')
      .map((o) => o.data.FogColor as string)
  );
const lastMessage = () => messages()[messages().length - 1];

function expectPlayers() {
  const colors = seats();
  expect(new Set(colors).size).toBe(positions.length);
  expect(g().Hands.getHands()).toHaveLength(colors.length);
  colors.forEach((color, i) => {
    const player = g().Player[color];
    expect(player.steam_id, color).toBe(i < occupied ? `private-${i}` : undefined);
    expect(player.host, color).toBe(i === 0 && occupied > 0);
    const position = hand(color)!.getPosition();
    expect(position.x).toBeCloseTo(positions[i].x, 7);
    expect(position.z).toBeCloseTo(positions[i].z, 7);
  });
  expect(g().Player.Grey.steam_id).toBe('spectator');
  expect(g().Player.Black.steam_id).toBe('gm');
  return colors;
}

function expectFactions() {
  const colors = expectPlayers();
  return Object.fromEntries(
    (state().picks as Data[]).map((p) => [(p.id as string)[0], colors[(p.seat as number) - 1]])
  );
}

function trade(finish = true) {
  const [source, recipient] = seats();
  s.dropOn(s.find('dz:swap:crest:1'), s.find('dz:swap:crest:2'), source);
  const offer = s.find('dz:swap:offer:1:2');
  s.rotate(offer, 15, false, recipient, finish ? undefined : 0);
  expect(offer.isDestroyed()).toBe(true);
}

const readyAll = (colors: string[], duration?: number) =>
  colors.forEach((color, i) => s.rotate(s.find(`dz:swap:crest:${i + 1}`), 0, true, color, duration));

describe('the starting seats', () => {
  test('a fresh load seats Green and Teal before the first resize', () => {
    const game = table([{}, {}], 0);
    game.Player.White.host = false;
    game.Player.Green.host = true;
    game.Player.Green.seated = true;
    game.Player.Teal.seated = true;
    load();
    expect(seats()).toEqual([...COLORS.slice(0, 5), 'Teal']);
    expect(game.Hands.getHands()).toHaveLength(6);
    const hands = Object.fromEntries(['Green', 'Teal'].map((color) => [color, hand(color)!.getGUID()]));
    s.rotate(s.find('KISS'), 0, true, 'Green');
    game.onObjectNumberTyped(s.find('dz:draft:options'), 'Teal', 2);
    s.flush();
    expect(seats()).toEqual(['Green', 'Teal']);
    for (const [color, guid] of Object.entries(hands)) {
      expect(hand(color)!.getGUID()).toBe(guid);
    }
    expect(attempts).toHaveLength(0);
  });

  test('a fresh load grows for players but skips spectators and the game master', () => {
    const game = table([{}, {}], 0);
    const seated = COLORS.slice(8);
    for (const color of [...seated, 'Grey', 'Black']) {
      game.Player[color].seated = true;
    }
    load();
    expect(seats()).toEqual(seated);
    const fog = (game.Hands.getHands() as FakeObject[]).map((o) => o.data.FogColor as string);
    expect(fog).toEqual(expect.arrayContaining(seated));
    expect(fog).toHaveLength(seated.length);
  });

  test('saved seats keep their order even if other colors are occupied', () => {
    table([{}, {}], 3);
    load({ stage: 'draft', rule: 'kiss', count: 2, seats: ['Teal', 'Green'] });
    expect(seats()).toEqual(['Teal', 'Green']);
    load({ stage: 'draft', rule: 'kiss', count: 2 });
    expect(seats()).toEqual(COLORS.slice(0, 2));
  });
});

function fiveSeatsWithGreenAndBlue() {
  draft(
    Array.from({ length: 5 }, () => ({})),
    0
  );
  const { Player } = g();
  Player.White.host = false;
  Player.Green.host = true;
  Player.Green.seated = true;
  Player.Blue.seated = true;
}

test.each(['Q', 'type'])('turning or typing two (%s) keeps Green and Blue and their hands', (action) => {
  fiveSeatsWithGreenAndBlue();
  const game = g();
  const hands = Object.fromEntries(['Green', 'Blue'].map((color) => [color, hand(color)!.getGUID()]));
  if (action === 'Q') {
    for (const count of [4, 3, 2]) {
      s.turn(s.find('dz:draft:options'), -15, 'Blue');
      expect(state().count).toBe(count);
    }
  } else {
    game.onObjectNumberTyped(s.find('dz:draft:options'), 'Green', 2);
    s.flush();
  }
  expect(seats()).toEqual(['Green', 'Blue']);
  expect(game.Hands.getHands()).toHaveLength(2);
  for (const [color, guid] of Object.entries(hands)) {
    expect(game.Player[color].seated).toBe(true);
    expect(hand(color)!.getGUID()).toBe(guid);
  }
  s.turn(s.find('dz:draft:options'), 15, 'Blue');
  const after = seats();
  expect(after.slice(0, 2)).toEqual(['Green', 'Blue']);
  expect(new Set(after).size).toBe(3);
  expect(game.Hands.getHands()).toHaveLength(3);
  expect(attempts).toHaveLength(0);
});

test('too few seats for the players and the cards leaves the draft intact', () => {
  fiveSeatsWithGreenAndBlue();
  const game = g();
  const card = s.spawnObjectData({ data: { Name: 'CardCustom', Transform: {} } }) as FakeObject;
  hand('Orange')!.cards = [card];
  const before = state();
  game.onObjectNumberTyped(s.find('dz:draft:options'), 'Blue', 2);
  s.flush();
  expect(state()).toEqual(before);
  expect(game.Hands.getHands()).toHaveLength(5);
  game.onObjectNumberTyped(s.find('dz:draft:options'), 'Blue', 3);
  s.flush();
  expect(seats()).toEqual(['Orange', 'Green', 'Blue']);
  expect(hand('Orange')!.cards![0].getGUID()).toBe(card.getGUID());
});

test.each(['White', 'Red', 'Orange'])('a turn by the recipient accepts the offer while %s is active', (actor) => {
  deal([{}, {}, {}]);
  const game = g();
  game.Turns = { enable: true, turn_color: actor };
  const [source, recipient] = [s.find('dz:swap:crest:1'), s.find('dz:swap:crest:2')];
  s.dropOn(source, recipient, 'White');
  const offer = s.find('dz:swap:offer:1:2');
  s.rotate(offer, 15, false, 'Red');
  expect(offer.isDestroyed()).toBe(true);
  expect(Object.keys(state().offers ?? {})).toHaveLength(0);
  expect(s.find('dz:swap:crest:2').getGUID()).toBe(source.getGUID());
  expect(s.find('dz:swap:crest:1').getGUID()).toBe(recipient.getGUID());
  expect(game.Turns.turn_color).toBe(actor);
  expectPlayers();
});

test.each([
  ['White', 'Red'],
  ['Red', 'White'],
])('a player (%s) readies only their own crest and either (%s) can start', (helper, starter) => {
  deal([{}, {}]);
  g().Turns = { enable: true, turn_color: helper };
  const own = helper === 'White' ? 1 : 2;
  for (const seat of [own, 3 - own]) {
    s.rotate(s.find(`dz:swap:crest:${seat}`), 0, true, helper, 0);
  }
  expect(readySeats()).toEqual(new Set([own]));
  expect(text('status')).toBe(`Only ${starter} can do that.`);
  startTrade(starter);
  expect(state()).toHaveProperty('map');
  expect(s.objects().filter((o) => o.getGMNotes() === 'dz:map')).toHaveLength(1);
});

test('start names the first unready seat and keeps the count', () => {
  deal([{}, {}, {}]);
  s.flip(s.find('dz:swap:crest:1'));
  startTrade('Red');
  expect(state().stage).toBe('swap');
  expect(text('status')).toContain('Red');
  expect(text('status')).toContain('+1');
  expect(text('help')).toContain('1 of 3 ready');
});

test('the last open seat does not hold up setup', () => {
  deal([{}, {}, {}]);
  s.flip(s.find('dz:swap:crest:1'));
  expect(text('status')).toBe('1 of 3 ready');
  s.rotate(s.find('dz:swap:crest:2'), 0, true, 'Red');
  expect(state().stage).toBe('swap');
  expect(text('help')).toBe('Click Start to begin.');
  expect(text('status')).toContain('(Orange)');
  startTrade('Orange');
  expect(state()).toHaveProperty('map');
});

test('empty seats do not hold up setup', () => {
  deal([{}, {}, {}], { seated: 1 });
  /* The ready count only counts the seated player. */
  expect(text('help')).toBe('0 of 1 ready');
  s.flip(s.find('dz:swap:crest:1'));
  s.flush();
  expect(state()).toHaveProperty('map');
});

test('hotseat focus preserves the ready crests of anonymous occupants', () => {
  deal([{}, {}, {}, {}]);
  const game = g();
  (['White', 'Red'] as const).forEach((color, i) => {
    game.Player[color].steam_id = undefined;
    game.onPlayerChangeColor(color);
    s.rotate(s.find(`dz:swap:crest:${i + 1}`), 0, true, color, 24);
    game.onPlayerChangeColor(color);
    s.flush(12);
  });
  expect(readySeats()).toEqual(new Set([1, 2]));
  game.Player.Red.seated = false;
  game.onPlayerChangeColor('Grey');
  s.flush();
  expect(readySeats()).toEqual(new Set([1]));
});

test('another player cannot offer or decline for two occupied seats', () => {
  deal([{}, {}, {}]);
  s.dropOn(s.find('dz:swap:crest:1'), s.find('dz:swap:crest:2'), 'Orange');
  expect(Object.keys(state().offers ?? {})).toHaveLength(0);
  expect(text('status')).toBe('Only White can do that.');
  s.dropOn(s.find('dz:swap:crest:1'), s.find('dz:swap:crest:2'), 'White');
  s.rotate(s.find('dz:swap:offer:1:2'), 0, true, 'Orange');
  expect(state().offers).toHaveLength(1);
  s.rotate(s.find('dz:swap:offer:1:2'), 0, true, 'White');
  expect(Object.keys(state().offers ?? {})).toHaveLength(0);
});

describe('preferred colors', () => {
  test('a contested first choice uses the authored alternative', () => {
    deal([{ preferredColors: ['Green', 'Teal'], color: '#da1918' }, 'Green', 'Navy']);
    expect(expectFactions()).toEqual({ a: 'Teal', b: 'Green', c: 'Navy' });
  });

  test('a homebrew theme uses the nearest free color', () => {
    deal([{ preferredColors: ['Black', 'Grey'], color: '#10886A' }, 'Pine', { color: '#4cd2ff' }]);
    expect(expectFactions()).toEqual({ a: 'Teal', b: 'Pine', c: 'Sky' });
  });

  test('legacy rows keep the current colors', () => {
    deal([{}, {}]);
    expect(expectPlayers()).toEqual(COLORS.slice(0, 2));
    expect(attempts).toHaveLength(0);
  });
});

test('the deal and a trade keep players in their chairs', () => {
  deal(['Plum', 'Sky', 'Tan'], { delay: 2 });
  const before = expectPlayers();
  s.rotate(s.find('dz:swap:crest:3'), 0, true, before[2]);
  trade();
  expect(expectPlayers()).toEqual([before[1], before[0], before[2]]);
  expect(readySeats()).toEqual(new Set([3]));
  expect(expectFactions()).toEqual({ a: 'Plum', b: 'Sky', c: 'Tan' });
  expect(attempts).toHaveLength(6);
});

test.each([false, true])('slow roster updates (silent: %s) keep the deal and the trade in sync', (silent) => {
  deal(['Plum', 'Sky'], { delay: 90, finish: false });
  rig.silent = silent;
  s.flush(50);
  expect(attempts).toHaveLength(1);
  expect(hand(attempts[0][1])).toBeDefined();
  expect(s.find('dz:swap:crest:1').getLock()).toBeTruthy();
  s.flush();
  const before = expectPlayers();
  expect(expectFactions()).toEqual({ a: 'Plum', b: 'Sky' });
  trade(false);
  s.flush(50);
  expect(text('help')).toBeFalsy();
  for (const key of ['start', 'redraft']) {
    expect(s.find(`dz:swap:${key}`).interactable, key).toBeFalsy();
  }
  s.flush();
  for (const key of ['start', 'redraft']) {
    expect(s.find(`dz:swap:${key}`).interactable, key).toBeTruthy();
  }
  expect(expectPlayers()).toEqual([...before].reverse());
  expect(attempts).toHaveLength(5);
  expect(messages()).toHaveLength(0);
});

describe('a color change that lands late', () => {
  test('a late arrival after the timeout reclaims only the original chair', () => {
    deal(['Plum', 'Sky'], { finish: false });
    refuse[1] = 'pending';
    s.flush();
    expect(expectPlayers()).toEqual(COLORS.slice(0, 2));
    expect(s.find('dz:swap:crest:1').getLock()).toBeFalsy();
    expect(lastMessage()).toContain('switch');
    const destination = attempts[0][1];
    deferred[1]();
    s.flush();
    expect(expectPlayers()).toEqual([destination, 'Red']);
    expect(text('seat:1')).toBe(destination);
    expect(attempts).toHaveLength(1);
    s.rotate(s.find('dz:swap:crest:1'), 0, true, destination, 0);
    expect(readySeats()).toEqual(new Set([1]));
  });

  test('a late arrival cancels setup with the old colors and allows a restart', () => {
    deal(['Plum', 'Sky'], { finish: false });
    refuse[1] = 'pending';
    s.flush();
    readyAll(expectPlayers());
    /* Automatic setup stops at the pending color change. */
    expect(state().stage).toBe('swap');
    startTrade('White', 0);
    let maps: FakeObject[] = [];
    for (let i = 0; i < 10 && maps.length === 0; i += 1) {
      s.flush(1);
      maps = s.objects().filter((o) => o.getGMNotes() === 'dz:map');
    }
    expect(maps).toHaveLength(1);
    deferred[1]();
    s.flush();
    expect(maps[0].isDestroyed()).toBe(true);
    expect(state().stage).toBe('swap');
    const colors = expectPlayers();
    startTrade(colors[0]);
    expect(state()).toHaveProperty('map');
    expect(privateColors()).toEqual(new Set(colors));
  });

  test.each([false, true])(
    'a manual start waits for the guest or an explicit confirmation (arrives: %s)',
    (arrives) => {
      deal(['Plum', 'Sky'], { finish: false });
      refuse[2] = 'pending';
      s.flush();
      const colors = expectPlayers();
      const destination = attempts[1][1];
      readyAll(colors, 24);
      startTrade(colors[0], 24);
      expect(text('help')).toContain('Red');
      expect(text('help')).toContain(destination);
      startTrade(colors[0]);
      expect(state().stage).toBe('swap');
      expect(text('status')).toContain('keep Red');
      if (arrives) {
        deferred[2]();
        s.flush();
        colors[1] = destination;
        expect(expectPlayers()).toEqual(colors);
        expect(text('status')).not.toContain('keep Red');
      }
      startTrade(colors[1]);
      expect(state()).toHaveProperty('map');
      expect(privateColors()).toEqual(new Set(colors));
    }
  );

  test.each([
    [false, false],
    [true, false],
    [true, true],
  ])('a trade keeps the pending color guard until arrival or override (arrives: %s, repair: %s)', (arrives, repair) => {
    deal(['Plum', 'Sky'], { finish: false });
    refuse[1] = 'pending';
    refuse[2] = true;
    s.flush();
    const before = expectFactions();
    trade();
    if (repair) {
      s.find('dz:swap:crest:1').destruct();
      s.flush();
    }
    expect(expectFactions()).toEqual({ a: before.b, b: before.a });
    const colors = expectPlayers();
    expect(colors).toEqual(COLORS.slice(0, 2));
    readyAll(colors);
    expect(state().stage).toBe('swap');
    expect(text('status')).toContain('keep White');
    expect(s.objects().some((o) => o.getGMNotes() === 'dz:private')).toBe(false);
    expect(attempts).toHaveLength(1);
    if (arrives) {
      deferred[1]();
      s.flush();
      colors[0] = attempts[0][1];
      expect(expectPlayers()).toEqual(colors);
      expect(text('status')).not.toContain('keep White');
    }
    startTrade(colors[0]);
    expect(state()).toHaveProperty('map');
    expect(privateColors()).toEqual(new Set(colors));
  });

  test('a redraft keeps the pending color guard for the next deal', () => {
    deal(['Plum', 'Sky'], { finish: false });
    refuse[1] = 'pending';
    s.flush();
    const destination = attempts[0][1];
    for (let i = 0; i < 2; i += 1) {
      s.flip(s.find('dz:swap:redraft'));
    }
    expect(state().stage).toBe('draft');
    startDraft();
    expect(attempts).toHaveLength(1);
    readyAll(expectPlayers());
    expect(state().stage).toBe('swap');
    expect(text('status')).toContain('keep White');
    deferred[1]();
    s.flush();
    expect(expectPlayers()).toEqual([destination, 'Red']);
    startTrade(destination);
    expect(state()).toHaveProperty('map');
    expect(privateColors()).toEqual(new Set([destination, 'Red']));
  });

  test.each(['new-guest', undefined])('a late color cannot claim a replacement or anonymous guest (%s)', (id) => {
    deal(['Plum', 'Sky'], { finish: false });
    refuse[2] = 'pending';
    if (id === undefined) {
      g().Player.Red.steam_id = undefined;
    }
    s.flush();
    const before = seats();
    g().Player.Red.steam_id = id;
    deferred[2]();
    s.flush();
    expect(seats()).toEqual(before);
    expect(attempts).toHaveLength(2);
  });

  test('a delayed second leg does not race a rollback', () => {
    deal(['Plum', 'Sky']);
    const before = expectPlayers();
    refuse[4] = 'pending';
    trade();
    expect(attempts).toHaveLength(4);
    expectPlayers();
    deferred[4]();
    s.flush();
    expect(expectPlayers()[1]).toBe(before[0]);
    expect(attempts).toHaveLength(4);
  });

  test.each([false, true])('a late notification before departure waits for the roster (late: %s)', (late) => {
    deal(['Plum', 'Sky'], { finish: false });
    refuse[1] = 'pending';
    s.flush(late ? undefined : 10);
    const destination = attempts[0][1];
    const target = g().Player[destination];
    target.steam_id = g().Player.White.steam_id;
    target.seated = true;
    target.host = true;
    g().onPlayerChangeColor(destination);
    if (!late) {
      s.flush();
    }
    expect(seats()).toEqual(COLORS.slice(0, 2));
    rig.silent = true;
    deferred[1]();
    s.flush();
    expect(expectPlayers()).toEqual([destination, 'Red']);
  });

  test.each([false, true])('a departure before the arrival keeps the pending chair (late: %s)', (late) => {
    deal(['Plum', 'Sky'], { finish: false });
    refuse[1] = 'pending';
    s.flush(late ? undefined : 10);
    const destination = attempts[0][1];
    g().Player.White.seated = false;
    g().onPlayerChangeColor(destination);
    if (!late) {
      s.flush();
    }
    expect(seats()).toEqual(COLORS.slice(0, 2));
    rig.silent = true;
    deferred[1]();
    s.flush();
    expect(expectPlayers()).toEqual([destination, 'Red']);
    expect(text('seat:1')).toBe(destination);
  });

  test.each([false, true])(
    'a conflicting occupant during the vacancy retires the move (at the destination: %s)',
    (atDestination) => {
      deal(['Plum', 'Sky'], { finish: false });
      refuse[1] = 'pending';
      s.flush();
      const destination = attempts[0][1];
      const guestColor = atDestination ? destination : 'White';
      const { Player } = g();
      Player.White.seated = false;
      g().onPlayerChangeColor('Grey');
      const guest = Player[guestColor];
      guest.seated = true;
      guest.steam_id = 'other-guest';
      g().onPlayerChangeColor(guestColor);
      guest.seated = false;
      guest.steam_id = undefined;
      Player.White.steam_id = 'private-0';
      deferred[1]();
      s.flush();
      expect(seats()).toEqual(COLORS.slice(0, 2));
    }
  );

  test.each([false, true])('cards added during a move stay at their chair (late: %s)', (late) => {
    dealReversed(['White', 'Red'], 1);
    refuse[1] = 'pending';
    s.flush(late ? undefined : 10);
    expect(attempts[0][1]).toBe('Red');
    const red = hand('Red')!;
    red.cards = ['card' as unknown as FakeObject];
    deferred[1]();
    s.flush();
    expect(seats()).toEqual(COLORS.slice(0, 2));
    expect(hand('Red')!.getGUID()).toBe(red.getGUID());
    expect(red.getPosition().z).toBeCloseTo(positions[1].z, 7);
  });
});

test.each(['rim', 'state'])('seat changes during a %s repair clear consent before the refresh', (part) => {
  deal([{}, {}]);
  s.flip(s.find('dz:swap:crest:1'), 0);
  s.find(`dz:swap:${part}:1`).destruct();
  g().Player.White.seated = false;
  g().onPlayerChangeColor('Grey');
  s.flush();
  expect((state().picks as Data[]).some((p) => p.ready)).toBe(false);
  expect(text('seat:1')).toBe('White');
  expect(s.find(`dz:swap:${part}:1`)).toBeDefined();
});

test('a stale color handle does not move its new holder', () => {
  deal(['Plum', 'Sky'], { finish: false });
  g().Player.White.color = 'Red';
  s.flush();
  expect(attempts).toHaveLength(0);
  expect(expectPlayers()).toEqual(COLORS.slice(0, 2));
});

describe('refused and failed switches', () => {
  test('a refused cycle rolls back without undoing the trade', () => {
    deal(['Plum', 'Sky']);
    const before = expectPlayers();
    const original = expectFactions();
    refuse[attempts.length + 2] = true;
    trade();
    expect(expectPlayers()).toEqual(before);
    expect(expectFactions()).not.toEqual(original);
    expect(lastMessage()).toContain('switch');
  });

  test('an exception after a slow move reverses the verified move only', () => {
    deal(['Plum', 'Sky']);
    const before = expectPlayers();
    rig.delay = 45;
    refuse[4] = 'error';
    trade();
    expect(expectPlayers()).toEqual(before);
    expect(attempts).toHaveLength(5);
  });

  test('a refused rollback retains control of the original chairs', () => {
    deal(['Plum', 'Sky']);
    const count = attempts.length;
    refuse[count + 2] = true;
    refuse[count + 3] = true;
    trade();
    expectPlayers();
    expect(attempts).toHaveLength(count + 3);
  });

  test('existing hand contents block a color change', () => {
    deal(['Plum', 'Sky'], { finish: false });
    hand('White')!.cards = ['card' as unknown as FakeObject];
    s.flush();
    expect(expectPlayers()).toEqual(COLORS.slice(0, 2));
    expect(lastMessage()).toContain('hands');
  });
});

describe('sixteen seats', () => {
  test('a full table never uses a spectator or the game master as a spare', () => {
    dealReversed(COLORS, 16);
    s.flush();
    expect(expectPlayers()).toEqual(COLORS);
    expect(attempts).toHaveLength(0);
    expect(lastMessage()).toContain('16');
  });

  test('a vacant chair can break cycles at sixteen seats', () => {
    dealReversed(COLORS, 15);
    s.flush();
    expect(expectFactions()).toEqual(
      Object.fromEntries(COLORS.map((color, i) => [String.fromCharCode(97 + i), color]))
    );
  });
});

test('a late join between hand creation and the color move is left in place', () => {
  deal(['Plum', 'Sky'], { seated: 1, finish: false });
  s.flush(2);
  g().Player.Red.seated = true;
  g().Player.Red.steam_id = 'private-1';
  occupied = 2;
  g().onPlayerChangeColor('Red');
  s.flush();
  expect(expectPlayers()).toEqual(COLORS.slice(0, 2));
  expect(attempts).toHaveLength(0);
});

test('an anonymous guest replacement during a trade clears consent', () => {
  deal(['Plum', 'Sky', 'Tan']);
  const third = seats()[2];
  g().Player[third].steam_id = undefined;
  g().onPlayerChangeColor(third);
  s.rotate(s.find('dz:swap:crest:3'), 0, true, third);
  expect((state().picks as Data[]).some((p) => p.ready)).toBe(true);
  trade(false);
  g().onPlayerDisconnect(g().Player[third]);
  g().onPlayerChangeColor(third);
  s.flush();
  expect((state().picks as Data[]).some((p) => p.ready)).toBe(false);
});

test('an unseated host keeps proxy rights without being moved', () => {
  deal(['Plum', 'Sky'], { seated: 0, finish: false });
  g().Player.White.host = false;
  g().Player.Grey.host = true;
  g().onPlayerChangeColor('Grey');
  s.flush();
  expect(expectPlayers()).toEqual(expect.arrayContaining(['Plum', 'Sky']));
  s.rotate(s.find('dz:swap:crest:1'), 0, true, 'Grey', 0);
  expect(readySeats()).toEqual(new Set([1]));
  expect(attempts).toHaveLength(0);
});

test('a save before the first color event preserves the physical chairs', () => {
  deal(['Plum', 'Sky'], { delay: 1 });
  rig.saveDuringMove = true;
  trade(false);
  s.flush(3);
  expect(rig.inFlight).not.toContain('private-');
  load(JSON.parse(rig.inFlight!));
  expectPlayers();
});

test('a vacant prediction seat does not interrupt setup', () => {
  deal(['Blue', 'Red'], { seated: 0 });
  g().Player.Grey.host = true;
  g().printToColor = () => {
    throw new Error('Sent a private message to an empty seat');
  };
  readyAll(['Grey', 'Grey'], 24);
  startTrade('Grey');
  const { opening } = state();
  expect(opening.steps[opening.index - 1].kind).toBe('prediction');
  expect(opening.shown).toBe(opening.index);
  expect(s.find('dz:setup:coin').data.Nickname).toContain('Forecast');
});

test('the colors survive a trade reload and a play reload', () => {
  deal(['Plum', 'Sky']);
  trade();
  const colors = expectPlayers();
  load(state());
  expect(expectPlayers()).toEqual(colors);
  readyAll(colors);
  expect(state()).toHaveProperty('map');
  load(state());
  expect(expectPlayers()).toEqual(colors);
  expect(privateColors()).toEqual(new Set(colors));
});

test('a player in a color the table does not use takes a vacant seat at the deal', () => {
  s = createTestSession(responses());
  g().Player.White.seated = false;
  Object.assign(g().Player.Yellow, { seated: true, host: true, steam_id: 'host' });
  s.load(JSON.stringify({ stage: 'draft', count: 2, rule: 'kiss' }));
  expect(JSON.parse(s.save()).seats).toEqual(['White', 'Red']);
  for (let i = 1; i <= 2; i++) {
    s.flip(s.find(`dz:draft:crest:${i}`));
  }
  clickControl(s, 'dz:draft:start', 'Yellow');
  const saved = JSON.parse(s.save());
  expect(saved.stage).toBe('swap');
  const host = COLORS.find((color) => g().Player[color].steam_id === 'host' && g().Player[color].seated);
  expect(saved.seats).toContain(host);
});
