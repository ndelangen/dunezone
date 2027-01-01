/* Ported from test-crestmenu.py: right-clicking faction crests with two players. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { answerStorm } from './battle';
import type { Data, FakeObject } from './fakeTable';
import { createTestSession } from './session';
import type { TestSession } from './session';

let s: TestSession;
let messages: [string, string][];
let unavailable: string | undefined;

/* A fresh session with chat that only reaches seated players, and a player who can be unreachable. */
function freshTable() {
  s?.uninstall();
  s = createTestSession();
  const g = s.game;
  const spawn = g.spawnObjectData;
  g.spawnObjectData = (params: Data) => {
    const o = spawn(params) as FakeObject;
    o.addContextMenuItem = (name: string, callback: unknown) => {
      o.menu ??= {};
      if (o.menu[name]) {
        throw new Error(`The menu already has ${name}.`);
      }
      o.menu[name] = callback;
    };
    return o;
  };
  messages = [];
  unavailable = undefined;
  const printToColor = (text: string, color: string) => {
    if (!g.Player[color].seated) {
      throw new Error(`${color} is not seated.`);
    }
    if (color === unavailable) {
      throw new Error('Lost player');
    }
    messages.push([text, color]);
  };
  g.printToColor = printToColor;
  g.broadcastToColor = printToColor;
  g.printToAll = (text: string) => messages.push([text, 'public']);
  s.start();
  return g;
}

beforeEach(() => {
  const g = freshTable();
  const picks = ['a', 'b'].map((letter, i) => ({ id: letter.repeat(32), seat: i + 1, ready: false }));
  g.onLoad(JSON.stringify({ stage: 'swap', count: 2, rule: 'kiss', picks }));
  s.flush();
  g.Player.Red.seated = true;
  [g.Player.White.steam_id, g.Player.Red.steam_id] = ['private-host', 'private-guest'];
  g.onPlayerChangeColor('Red');
  s.flip(s.find('dz:swap:crest:1'));
  s.rotate(s.find('dz:swap:crest:2'), 0, true, 'Red');
  messages = [];
});

afterEach(() => {
  s.uninstall();
});

function select(label: string, seat = 2, sender = 'White') {
  const token = s.find(`dz:faction:${seat}`);
  token.menu[label](sender, token.getPosition(), token);
}

const chat = (text: string, sender = 'White') => s.game.onChat(text, s.game.Player[sender]) as unknown;
const colors = () => messages.map(([, color]) => color);
const last = (back = 1) => messages.at(-back)!;

function expectDiscarded(sender = 'White') {
  expect(chat('!whisper private plan', sender)).toBe(false);
  expect(messages.some(([message]) => message.includes('private plan'))).toBe(false);
  expect(chat('ordinary chat', sender)).toBeUndefined();
}

test('one private line and no save or chat leak', () => {
  select('Whisper');
  expect(messages).toHaveLength(1);
  const [notice, color] = messages[0];
  expect(color).toBe('White');
  for (const part of ['Blue (Red)', '!whisper', '!cancel', 'public']) {
    expect(notice).toContain(part);
  }
  expect(chat('ordinary chat', 'Red')).toBeUndefined();
  expect(chat('ordinary chat')).toBeUndefined();
  expect(s.save()).not.toContain('private-');
  expect(chat('!whisper private-signal')).toBe(false);
  expect(colors()).toEqual(['White', 'Red', 'White']);
  expect(messages[1][0]).toContain('Amber (White)');
  expect(messages[1][0]).toContain('private-signal');
  expect(messages[1][0]).not.toContain('!whisper');
  expectDiscarded();
  expect(s.save()).not.toContain('private-');
});

test('the command is private in a fresh session before and after the load', () => {
  const g = freshTable();
  g.Player.White.steam_id = 'private-host';
  expect(chat('  !WhIsPeR private plan')).toBe(false);
  g.onLoad('');
  expectDiscarded();
  s.flush();
  expectDiscarded();
});

test('a reload loses the recipient and requires a new selection', () => {
  select('Whisper');
  const saved = s.save();
  s.discardCallbacks();
  s.start();
  s.game.onLoad(saved);
  expectDiscarded();
  s.flush();
  expectDiscarded();
  expect(last()[0]).toContain('crest');
  expect(last()[1]).toBe('White');
  select('Whisper');
  expect(chat('  !WhIsPeR   Still Mixed Case')).toBe(false);
  expect(last(2)[0]).toContain('Still Mixed Case');
  expect(last(2)[1]).toBe('Red');
});

test('an empty or malformed command never posts and does not consume the target', () => {
  select('Whisper');
  for (const command of ['!whisper', '!whisper    ', '!whisper:private plan', '!whisperprivate plan']) {
    expect(chat(command), command).toBe(false);
  }
  expect(messages.every(([text, color]) => color === 'White' && !text.includes('private plan'))).toBe(true);
  expect(chat('!whisper final message')).toBe(false);
  expect(last(2)[0]).toContain('final message');
  expect(last(2)[1]).toBe('Red');
});

test('each sender has their own request', () => {
  select('Whisper');
  select('Whisper', 1, 'Red');
  expect(chat('!cancel')).toBe(false);
  expectDiscarded();
  expect(chat('!whisper [ff0000]hello\nworld', 'Red')).toBe(false);
  expect(last(2)[0]).toContain('hello world');
  expect(last(2)[0]).not.toContain('[ff0000]');
  expect(last(2)[1]).toBe('White');
  expect(colors()).not.toContain('public');
});

test('a replacement cannot receive an old whisper', () => {
  select('Whisper');
  s.game.Player.Red.steam_id = 'private-replacement';
  expectDiscarded();
  expect(colors().every((color) => color === 'White')).toBe(true);
});

test('swapping colors does not make a whisper public', () => {
  const g = s.game;
  select('Whisper');
  [g.Player.White.steam_id, g.Player.Red.steam_id] = ['private-guest', 'private-host'];
  g.onPlayerChangeColor('Red');
  expect(chat('new occupant')).toBeUndefined();
  expectDiscarded('Red');
});

test('a disconnected or empty target and a failed delivery', () => {
  const g = s.game;
  select('Whisper');
  g.onPlayerDisconnect(g.Player.Red);
  expectDiscarded();
  g.Player.Red.seated = false;
  select('Whisper');
  expectDiscarded();
  g.Player.Red.seated = true;
  select('Whisper');
  unavailable = 'Red';
  expectDiscarded();
  expect(last()[0]).toContain('unconfirmed');
  unavailable = undefined;
  expectDiscarded();
  expect(colors().every((color) => color === 'White')).toBe(true);
});

test('errors in both the delivery and the notification still suppress public chat', () => {
  select('Whisper');
  const saved = s.game.printToColor;
  s.game.printToColor = () => {
    throw new Error('Closed chat');
  };
  expectDiscarded();
  s.game.printToColor = saved;
  expectDiscarded();
  expect(messages).toHaveLength(2);
});

test('a delayed whisper expires privately', () => {
  s.game.Time = { time: 1 };
  select('Whisper');
  s.game.Time.time = 150;
  expectDiscarded();
  expect(last()[0]).toContain('crest');
});

test('missing Steam ids cannot route private text', () => {
  const g = s.game;
  select('Whisper');
  g.Player.White.steam_id = undefined;
  expectDiscarded();
  select('Whisper');
  expectDiscarded();
  g.Player.White.steam_id = 'private-host';
  g.Player.Red.steam_id = '0';
  select('Whisper');
  expectDiscarded();
  expect(colors().every((color) => color === 'White')).toBe(true);
});

test('a ping notifies only the target and the sender', () => {
  select('Ping player');
  expect(colors()).toEqual(['Red', 'White']);
  expect(messages[0][0]).toContain('Amber (White)');
  messages = [];
  s.game.Player.Red.seated = false;
  select('Ping player');
  expect(colors()).toEqual(['White']);
});

test('a player without a faction can arrange the tanks', () => {
  s.game.Player.Orange.seated = true;
  select('Arrange the tanks by hand', 2, 'Orange');
  expect(s.state().manualTanks).toBeTruthy();
  select('Sort the tanks by faction', 1, 'Red');
  expect(s.state().manualTanks).toBeFalsy();
});

test('alliances use stands after the opening storm', () => {
  const [white, red] = [s.find('dz:faction:1'), s.find('dz:faction:2')];
  const noAllianceMenu = (piece: FakeObject) =>
    expect(
      Object.keys((piece.menu ?? {}) as Record<string, unknown>).some((label) =>
        label.toLowerCase().includes('alliance')
      )
    ).toBe(false);
  noAllianceMenu(white);
  noAllianceMenu(red);
  const { opening } = s.state();
  for (let i = opening.index; i < opening.steps.length; i += 1) {
    s.turn(s.find('dz:setup:coin'), 15);
  }
  const tagged = (prefix: string) => s.objects().some((o) => (o.getGMNotes() as string).startsWith(prefix));
  expect(tagged('dz:alliance:')).toBe(false);
  answerStorm(s);
  s.flush();
  const [sender, recipient] = [s.find('dz:alliance:1'), s.find('dz:alliance:2')];
  const alliances = () => s.state().alliances as Data;
  const size = (value: unknown) => Object.keys(value ?? {}).length;
  s.dropOn(sender, red, 'Orange');
  red.zones[0] = s.find('dz:private');
  s.dropOn(sender, red, 'White');
  expect(size(alliances().offers)).toBe(0);
  red.zones.length = 0;
  s.dropOn(sender, red, 'White');
  s.dropOn(sender, red, 'White');
  expect(size(alliances().offers)).toBe(1);
  expect(size(alliances().pairs)).toBe(0);
  expect(tagged('dz:pact:')).toBe(false);
  s.dropOn(recipient, white, 'Red');
  expect(size(alliances().offers)).toBe(0);
  expect(size(alliances().pairs)).toBe(1);
  for (const piece of [white, red, sender, recipient]) {
    noAllianceMenu(piece);
  }
  s.dropOn(recipient, s.find('dz:alliancePlate:2'), 'Red');
  expect(size(alliances().pairs)).toBe(0);
});

test("the selected sheet appears only behind the reader's shield", () => {
  select('Read faction sheet');
  s.flush();
  const page = s.find('dz:sheet:shield:1');
  expect(page.data.CustomPDF.PDFUrl).toContain('b'.repeat(32));
  expect(Object.values(page.hidden)).toContain('Red');
  expect(Object.values(page.hidden)).not.toContain('White');
  select('Read faction sheet', 1);
  s.flush();
  expect(page.isDestroyed()).toBe(true);
  expect(s.find('dz:sheet:shield:1').data.CustomPDF.PDFUrl).toContain('a'.repeat(32));
});

test('the payment help is private and preserves a typed amount', () => {
  const token = s.find('dz:faction:1');
  expect(token.menu['Switch payment or bribe']).toBeUndefined();
  s.game.onObjectNumberTyped(token, 'White', 2);
  const amount = token.xml as string;
  expect(amount).toContain('Pay 2');
  for (const player of ['White', 'Red']) {
    messages = [];
    select('How to pay and collect', 1, player);
    expect(token.xml).toBe(amount);
    expect(colors()).toEqual([player]);
    const [message] = messages[0];
    for (const part of [
      'bank',
      'Flip to cancel',
      "payer's crest",
      "in front of the recipient's shield",
      "recipient's crest or spice case",
    ]) {
      expect(message).toContain(part);
    }
  }
});

test('the storm order follows the ring and the menu survives a reload', () => {
  const saved = s.state();
  saved.storm = 0;
  for (const [ring, first] of [
    [[4, 13], 'Blue'],
    [[17, 13], 'Amber'],
  ] as const) {
    saved.ring = ring;
    s.discardCallbacks();
    s.load(JSON.stringify(saved));
    messages = [];
    select('Storm order');
    expect(last()[0]).toContain('1. ' + first);
  }
  select('Bidding and turns');
  expect(last()[0]).toContain('flip');
  expect(colors().every((color) => color === 'White')).toBe(true);
});
