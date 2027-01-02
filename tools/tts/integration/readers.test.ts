/* Ported from test-readers.py: faction sheets during trades and play. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { clickControl } from './controls';
import type { Data, FakeObject } from './fakeTable';
import { createTestSession, responses } from './session';
import type { TestSession } from './session';
import { chooseSetupOption } from './setupOptions';

const OWN = 'dz:sheet:swap:1:own';
const OTHER = 'dz:sheet:swap:1:other';
const SHIELD = 'dz:sheet:shield:1';
const RED_SHIELD = 'dz:sheet:shield:2';
const SITE = 'https://dune.zone';

const sheet = (prefix: string) => `${SITE}/published/factions/${prefix.repeat(32)}/sheet.pdf`;
type Reply = (response: Data) => void;

let s: TestSession;
let fixtures: Data;
let own: FakeObject;
let theirs: FakeObject;

beforeEach(() => {
  fixtures = responses();
  /* Amber Silver shares a family with the default Amber Gold. */
  fixtures['factions/' + 'c'.repeat(32)] = fixtures['factions/' + 'a'.repeat(32)];
  s = createTestSession(fixtures);
  deal('cb');
});

afterEach(() => {
  s.uninstall();
});

function deal(variants: string) {
  const picks = variants.split('').map((prefix, i) => ({ id: prefix.repeat(32), seat: i + 1, ready: false }));
  s.load(JSON.stringify({ stage: 'swap', count: picks.length, rule: 'kiss', picks }));
  const g = s.game;
  g.Player.Red.seated = true;
  g.Player.Red.steam_id = 'guest';
  g.onPlayerChangeColor('Red');
  own = s.find('dz:swap:crest:1');
  theirs = s.find('dz:swap:crest:2');
}

const state = () => s.state();
const size = (value: unknown) => Object.keys(value ?? {}).length;

function expectSheets(...expected: [string, string][]) {
  const objects = s.objects().filter((o) => o.data.Name === 'Custom_PDF');
  const byTag = (rows: string[][]) => [...rows].sort((a, b) => a[0].localeCompare(b[0]));
  expect(byTag(objects.map((o) => [o.getGMNotes(), o.data.CustomPDF.PDFUrl]))).toEqual(
    byTag(expected.map(([tag, prefix]) => [tag, sheet(prefix)]))
  );
  for (const obj of objects) {
    expect(obj.getLock()).toBeTruthy();
    expect(obj.data.Hands).toBe(false);
    const tag = obj.getGMNotes();
    if (tag === SHIELD || tag === RED_SHIELD) {
      const [reader, other] = tag === SHIELD ? ['White', 'Red'] : ['Red', 'White'];
      const hidden = Object.values(obj.hidden ?? {});
      expect(hidden).not.toContain(reader);
      expect(hidden).toEqual(expect.arrayContaining(['Grey', 'Black', other, 'Plum']));
    } else {
      expect(obj.hidden).toBeUndefined();
    }
  }
}

function compare() {
  s.dropOn(theirs, own, 'Red');
  const offer = s.find('dz:swap:offer:2:1');
  const before = state();
  expect(size(before.offers)).toBe(1);
  s.dropOn(offer, own, 'Red');
  expectSheets([OWN, 'c'], [OTHER, 'b']);
  s.dropOn(offer, own);
  expectSheets([OWN, 'c'], [OTHER, 'b']);
  expect(state()).toEqual(before);
  return offer;
}

function play() {
  /* Accepting an offer replaces both physical crests. */
  s.flip(s.find('dz:swap:crest:1'), 0);
  clickControl(s, 'dz:swap:start');
  expect(state()).not.toHaveProperty('queue');
  return [s.find('dz:faction:1'), s.find('dz:shield:1')];
}

/* Runs the script again and loads the save, as a reload does. */
function reload(saved: string) {
  s.load(saved);
}

test('either player can turn a public crest to read without readying', () => {
  const before = state();
  s.turn(own, 15, 'Red');
  expectSheets([OWN, 'c']);
  s.turn(own, -15);
  expectSheets();
  expect(state()).toEqual(before);
});

test('a comparison closes without replying', () => {
  compare();
  const before = state();
  s.turn(own, 15);
  expectSheets();
  expect(state()).toEqual(before);
});

test('fifteen offers fit at the receiving seat', () => {
  const variants = fixtures['rulesets/r'].factions as Data[];
  for (const letter of 'efghijklmnopq'.split('')) {
    variants.push({ ...variants[0], name: letter, slug: letter, familyId: letter, id: letter.repeat(32) });
  }
  deal('cbdefghijklmnopq');
  s.dropOn(theirs, own, 'Red');
  for (let seat = 3; seat <= 16; seat += 1) {
    s.dropOn(s.find(`dz:swap:crest:${seat}`), own);
  }
  const offers = Array.from({ length: 15 }, (_, i) => s.find(`dz:swap:offer:${i + 2}:1`));
  const spots = offers.map((offer) => offer.getPosition());
  const home = own.getPosition();
  const reach = (p: { x: number; z: number }) => Math.hypot(p.x - home.x, p.z - home.z).toFixed(3);
  /* Three arcs on the player's side of the crest. */
  expect(new Set(spots.map(reach)).size).toBe(3);
  for (const p of spots) {
    expect(-p.z).toBeGreaterThan(-home.z);
    expect(Number(reach(p))).toBeLessThan(6);
  }
  const width = offers[0].getScale().x * 2;
  spots.forEach((p, i) => {
    for (const other of spots.slice(i + 1)) {
      expect(Math.hypot(p.x - other.x, p.z - other.z)).toBeGreaterThan(width);
    }
  });
  s.dropOn(offers.at(-1)!, own);
  expectSheets([OWN, 'c'], [OTHER, 'q']);
  s.flip(offers.at(-1)!);
  expectSheets();
  expect(size(state().offers)).toBe(14);
  s.turn(offers[0], 15);
  expect(size(state().offers)).toBe(0);
  expect(offers.every((offer) => offer.isDestroyed())).toBe(true);
});

test('compare the selected offer when two arrive', () => {
  deal('cbd');
  s.dropOn(theirs, own, 'Red');
  s.dropOn(s.find('dz:swap:crest:3'), own);
  const before = state();
  expect(size(before.offers)).toBe(2);
  s.dropOn(s.find('dz:swap:offer:3:1'), own);
  expectSheets([OWN, 'c'], [OTHER, 'd']);
  s.dropOn(s.find('dz:swap:offer:2:1'), own);
  expectSheets([OWN, 'c'], [OTHER, 'b']);
  expect(state()).toEqual(before);
  s.flip(s.find('dz:swap:offer:3:1'));
  expectSheets([OWN, 'c'], [OTHER, 'b']);
});

test('accepting clears the comparison and updates the shield', () => {
  s.turn(compare(), 15);
  expectSheets();
  expect(size(state().offers)).toBe(0);
  const [crest, shield] = play();
  s.dropOn(crest, shield);
  expectSheets([SHIELD, 'b']);
});

test('declining clears the comparison and keeps the variant', () => {
  s.flip(compare());
  expectSheets();
  expect(size(state().offers)).toBe(0);
  s.turn(own, 15);
  expectSheets([OWN, 'c']);
});

test('a withdrawn offer cannot finish opening', () => {
  s.dropOn(theirs, own, 'Red');
  const offer = s.find('dz:swap:offer:2:1');
  s.dropOn(offer, own, 'White', 0);
  s.rotate(offer, 0, true, 'Red');
  expect(size(state().offers)).toBe(0);
  expectSheets();
});

test('a new deal ignores a pending sheet', () => {
  const g = s.game;
  const pending: [string, Reply][] = [];
  const { head } = g.WebRequest;
  g.WebRequest.head = (url: string, callback: Reply) => pending.push([url, callback]);
  s.turn(own, 15);
  g.WebRequest.head = head;
  expect(pending.map(([url]) => url)).toEqual([sheet('c')]);
  s.flip(s.find('dz:swap:redraft'));
  s.flip(s.find('dz:swap:redraft'));
  for (let i = 1; i <= 2; i += 1) {
    s.flip(s.find(`dz:draft:crest:${i}`));
  }
  clickControl(s, 'dz:draft:start');
  const before = state();
  expect(before.stage).toBe('swap');
  for (const [, callback] of pending) {
    callback({ response_code: 200 });
  }
  s.flush();
  expectSheets();
  expect(state()).toEqual(before);
});

test('a guest can open the sheets on an older textured board without changing the map', () => {
  play();
  s.turn(s.find('dz:setup:coin'), 15);
  const saved = state();
  saved.skin = { id: 'legacy', name: 'Fancy', front: '/fancy.jpg' };
  delete saved.mapOptions;
  delete saved.territories;
  reload(JSON.stringify(saved));
  clickControl(s, 'dz:phase:info', 'Red');
  chooseSetupOption(s, 'sheets', 'Red');
  chooseSetupOption(s, 'confirm', 'Red');
  expectSheets([SHIELD, 'c'], [RED_SHIELD, 'b']);
  expect(state().skin).toEqual(saved.skin);
});

test('players can open and close every private sheet together from the phase track', () => {
  play();
  /**
   * The prediction prompt belongs to White.
   * A guest opening Options must leave it intact.
   */
  expect(s.ui.xml).toContain('predictionPad');
  clickControl(s, 'dz:phase:info', 'Red');
  expect(s.ui.xml).toContain('predictionPad');
  s.turn(s.find('dz:setup:coin'), 15);
  const toggle = () => {
    clickControl(s, 'dz:phase:info', 'Red');
    chooseSetupOption(s, 'sheets', 'Red');
  };
  toggle();
  expectSheets();
  chooseSetupOption(s, 'confirm');
  expectSheets([SHIELD, 'c'], [RED_SHIELD, 'b']);
  reload(s.save());
  toggle();
  chooseSetupOption(s, 'cancel', 'Red');
  expectSheets([SHIELD, 'c'], [RED_SHIELD, 'b']);
  toggle();
  chooseSetupOption(s, 'confirm', 'Red');
  expectSheets();
});

test("a crest on its shield toggles only the reader's private copy", () => {
  const [crest, shield] = play();
  const home = crest.getPosition();
  s.dropOn(crest, s.find('dz:shield:2'));
  expectSheets();
  s.dropOn(crest, shield, 'Red');
  expectSheets([RED_SHIELD, 'c']);
  const guestPage = s.find(RED_SHIELD);
  expect(crest.getPosition().x).toBeCloseTo(home.x, 7);
  expect(crest.getPosition().z).toBeCloseTo(home.z, 7);
  s.dropOn(crest, shield);
  expectSheets([SHIELD, 'c'], [RED_SHIELD, 'c']);
  expect(s.find(SHIELD).getPosition().z).toBeCloseTo(-guestPage.getPosition().z, 7);
  expect(crest.getPosition().x).toBeCloseTo(home.x, 7);
  expect(crest.getPosition().z).toBeCloseTo(home.z, 7);
  s.dropOn(crest, shield, 'Red');
  expectSheets([SHIELD, 'c']);
  s.dropOn(crest, shield);
  expectSheets();
});

test('a reload preserves the page and the crest can still close it', () => {
  const [crest, shield] = play();
  s.dropOn(crest, shield);
  expectSheets([SHIELD, 'c']);
  s.find(SHIELD).data.CustomPDF.PDFPage = 1;
  s.find(SHIELD).hidden = undefined;
  reload(s.save());
  expectSheets([SHIELD, 'c']);
  expect(s.find(SHIELD).data.CustomPDF.PDFPage).toBe(1);
  s.dropOn(s.find('dz:faction:1'), s.find('dz:shield:1'));
  expectSheets();
});

test('a republished sheet keeps the current page on reload', () => {
  const [crest, shield] = play();
  s.dropOn(crest, shield);
  const original = s.find(SHIELD);
  /* Older saves only identify the faction in the URL. */
  original.data.Memo = undefined;
  original.data.CustomPDF.PDFUrl += '?v=1234';
  const saved = s.save();
  const delayed: Reply[] = [];
  s.game.WebRequest.head = (_url: string, callback: Reply) => delayed.push(callback);
  reload(saved);
  original.data.CustomPDF.PDFPage = 1;
  expect(delayed).toHaveLength(1);
  delayed[0]({ response_code: 200 });
  s.flush();
  expect(original.isDestroyed()).toBe(true);
  expectSheets([SHIELD, 'c']);
  expect(s.find(SHIELD).data.CustomPDF.PDFPage).toBe(1);
});

test('readers share one lookup after a reload and keep their own pages', () => {
  const g = s.game;
  const [crest, shield] = play();
  const requests: [string, Reply][] = [];
  const { get } = g.WebRequest;
  g.WebRequest.get = (url: string, callback: Reply) => {
    if (url.includes('/published/files/resolve?')) {
      requests.push([url, callback]);
    } else {
      get(url, callback);
    }
  };
  const path = sheet('c').slice(SITE.length);
  const publish = (digit: string) => {
    expect(requests).toHaveLength(1);
    const [[url, callback]] = requests.splice(0);
    expect(url).toBe(`${SITE}/published/files/resolve?path=${path}`);
    const file = '/published/files/' + digit.repeat(64) + '.pdf';
    callback({ response_code: 200, text: JSON.stringify({ files: { [path]: file } }) });
    s.flush();
    for (const [tag, reader] of [
      [SHIELD, 'White'],
      [RED_SHIELD, 'Red'],
    ]) {
      const page = s.find(tag);
      expect(page.data.CustomPDF.PDFUrl).toBe(SITE + file);
      expect(Object.values(page.hidden)).not.toContain(reader);
      expect(Object.values(page.hidden)).toContain('Grey');
    }
  };
  s.dropOn(crest, shield);
  s.dropOn(crest, shield, 'Red');
  publish('a');
  reload(s.save());
  s.find(SHIELD).data.CustomPDF.PDFPage = 1;
  s.find(RED_SHIELD).data.CustomPDF.PDFPage = 2;
  publish('b');
  expect(s.find(SHIELD).data.CustomPDF.PDFPage).toBe(1);
  expect(s.find(RED_SHIELD).data.CustomPDF.PDFPage).toBe(2);
});

test('an older save uses the variant from the shield texture', () => {
  play();
  const saved = state();
  for (const row of saved.order as Data[]) {
    delete row.id;
  }
  reload(JSON.stringify(saved));
  s.dropOn(s.find('dz:faction:1'), s.find('dz:shield:1'));
  expectSheets([SHIELD, 'c']);
});

test('a pending payment takes priority over reading', () => {
  const [crest, shield] = play();
  const purse = s.find('dz:purse:1');
  const before = purse.getQuantity();
  expect(s.game.onObjectNumberTyped(crest, 'White', 1)).toBeTruthy();
  s.dropOn(crest, shield);
  expectSheets();
  expect(purse.getQuantity()).toBe(before);
  s.dropOn(crest, shield);
  expectSheets([SHIELD, 'c']);
});
