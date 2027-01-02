/* Ported from rulebook_readers.py: private rulebooks, bookmarks and where each reader's shelf sits. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import type { Data, FakeObject } from './fakeTable';
import type { RulebookTable } from './rulebooks';
import {
  BOOKS,
  GUIDE,
  INDEX,
  PAIR,
  READER,
  TITLE,
  TOGGLE_BOOKS,
  WHITE_READER,
  createRulebookTable,
  volumes,
} from './rulebooks';

const WHITE_CASE = 'dz:items:1';
const WHITE_SECOND_BOOK = 'dz:reader:1:2';

let t: RulebookTable;

beforeEach(() => {
  t = createRulebookTable();
});

afterEach(() => {
  t.s.uninstall();
});

const mod = (n: number, m: number) => ((n % m) + m) % m;

function expectBookPosition(page: FakeObject, hand: FakeObject, key: string) {
  const origin = hand.getPosition();
  const yaw = (hand.getRotation().y * Math.PI) / 180;
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  const relative = (piece: FakeObject) => {
    const p = piece.getPosition();
    const [dx, dz] = [p.x - origin.x, p.z - origin.z];
    return [dx * c - dz * s, dx * s + dz * c];
  };
  const [x, z] = relative(page);
  const scale = page.getScale().x;
  expect(scale).toBeLessThanOrEqual(0.88);
  expect(page.getPosition().y).toBeCloseTo(0.74, 7);
  expect(page.data.Transform.rotX).toBe(0);
  expect(mod(page.getRotation().y - hand.getRotation().y, 360)).toBeCloseTo(180, 7);
  expect(z + 2 * scale).toBeLessThan(-hand.getScale().z / 2);
  const [titleX, titleZ] = relative(t.find(TITLE + key));
  expect(titleX).toBeCloseTo(x, 7);
  expect(titleZ).toBeLessThan(z - 2 * scale);
  return [x, z];
}

function expectShelf(seats: string[]) {
  const hands = new Map((t.g.Hands.getHands() as FakeObject[]).map((hand) => [hand.data.FogColor as string, hand]));
  const rows = new Map<string, { owner: string; xs: number[] }>();
  for (const page of t.s.objects()) {
    const tag = page.getGMNotes() as string;
    if (!tag.startsWith(READER)) {
      continue;
    }
    const key = tag.slice(READER.length);
    const owner = seats[Number(key.split(':')[0]) - 1];
    const [x, z] = expectBookPosition(page, hands.get(owner)!, key);
    const row = `${owner} ${z.toFixed(5)}`;
    rows.set(row, { owner, xs: [...(rows.get(row)?.xs ?? []), x] });
  }
  for (const { xs } of rows.values()) {
    expect(Math.min(...xs) + Math.max(...xs)).toBeCloseTo(0, 7);
  }
  expect(new Set([...rows.values()].map((row) => row.owner))).toEqual(new Set(seats));
}

const seats = () => t.state().seats as string[];
const pdfPage = (tag: string) => t.find(tag).data.CustomPDF.PDFPage as number;

test('sixteen readers share one frame budget and get all twenty books', () => {
  t.fixtures[INDEX] = { books: volumes(20) };
  t.play();
  /* Expand the two-seat fixture with the rest of the table's cases. */
  const bookcase = JSON.parse(JSON.stringify(t.find(WHITE_CASE).getData())) as Data;
  for (let seat = 3; seat <= 16; seat += 1) {
    t.s.spawnObjectData({ data: { ...bookcase, GMNotes: `dz:items:${seat}` } });
  }
  t.load(JSON.stringify({ ...t.state(), count: 16 }));
  const colors = seats();
  colors.forEach((color, i) => {
    t.g.Player[color].seated = true;
    t.books(i + 1, color, 0);
  });
  /* The draft already loaded the editions. Each frame can add at most four books and their titles,
   * whatever the seat count. */
  let previous = 0;
  let pieces: FakeObject[] = [];
  for (let frame = 0; frame < 120; frame += 1) {
    t.s.flush(1);
    pieces = t.s
      .objects()
      .filter((o) => [READER, TITLE].some((prefix) => (o.getGMNotes() as string).startsWith(prefix)));
    expect(pieces.length - previous).toBeLessThanOrEqual(8);
    previous = pieces.length;
    if (frame === 3) {
      const first = pieces.map((o) => o.getGMNotes() as string).sort((a, b) => a.localeCompare(b));
      const expected = Array.from({ length: 16 }, (_, i) =>
        ['reader', 'booknav'].map((kind) => `dz:${kind}:${i + 1}`)
      ).flat();
      expect(first).toEqual(expected.sort((a, b) => a.localeCompare(b)));
    }
    if (pieces.length === 640) {
      break;
    }
  }
  expect(t.count(INDEX)).toBe(1);
  expect(new Set(pieces.map((o) => o.getGMNotes())).size).toBe(640);
  for (const piece of pieces) {
    const owner = colors[Number((piece.getGMNotes() as string).split(':')[2]) - 1];
    const others = new Set([...colors, 'Grey', 'Black'].filter((color) => color !== owner));
    expect(t.colorsOf(piece.hidden)).toEqual(others);
  }
  expectShelf(colors);
});

test('closing then reopening during a batch preserves marks without duplicates', () => {
  const books = volumes(13);
  t.fixtures[INDEX] = { books };
  t.play();
  t.books(1, 'White', 1);
  t.expectPages({ white: books.slice(0, 4) });
  t.find('dz:reader:1:3').data.CustomPDF.PDFPage = 7;
  t.books(1, 'White', 0);
  t.expectPages();
  t.books();
  t.expectPages({ white: books });
  expect(pdfPage('dz:reader:1:3')).toBe(7);
  expect(t.count(INDEX)).toBe(1);
});

test('reloading during a batch preserves open volumes and finishes the set', () => {
  const books = volumes(13);
  t.fixtures[INDEX] = { books };
  t.play();
  t.books(1, 'White', 2);
  t.expectPages({ white: books.slice(0, 8) });
  const reader = 'dz:reader:1:8';
  const last = t.find(reader);
  last.data.CustomPDF.PDFPage = 5;
  last.hidden = undefined;
  const saved = t.s.save();
  t.s.discardCallbacks();
  t.s.start();
  t.g.onLoad(saved);
  const restored = t.find(reader);
  expect(restored.getGUID()).toBe(last.getGUID());
  expect(restored.hidden).toBeDefined();
  expect(t.colorsOf(restored.hidden).has('White')).toBe(false);
  expect(t.colorsOf(restored.hidden).has('Red')).toBe(true);
  t.s.flush();
  t.expectPages({ white: books });
  expect(t.find(reader).getGUID()).toBe(last.getGUID());
  expect(last.data.CustomPDF.PDFPage).toBe(5);
  expect(t.count(INDEX)).toBe(1);
});

test('private books return below the hand after a reload', () => {
  t.fixtures[INDEX] = { books: [GUIDE] };
  t.play();
  t.books();
  t.books(2, 'Red');
  expectShelf(seats());
  for (const key of ['1', '2']) {
    expect(t.find(READER + key).getScale().x).toBeCloseTo(0.88, 7);
  }
  const page = t.find('dz:reader:2');
  page.setPosition([0, 0, 0]);
  page.setScale([1, 1, 1]);
  t.load(t.s.save());
  t.expectPages({ white: [GUIDE], red: [GUIDE] });
  expectShelf(seats());
  expect(page.getScale().x).toBeCloseTo(0.88, 7);
});

test('an older deal keeps its extras and adds only the missing controls', () => {
  t.play();
  const bag = t.find(WHITE_CASE);
  bag.setGMNotes('dz:case');
  bag.setName('Extras');
  bag.setPosition([-6.15, 0.55, -32.75 + 2.77]);
  t.find('dz:items:2').destruct();
  for (const [seat, sign] of [
    [1, 1],
    [2, -1],
  ]) {
    t.find(`dz:purse:${seat}`).setPosition([sign * 6.15, 0.55, sign * (-32.75 + 2.77)]);
  }
  for (let i = 0; i < 2; i += 1) {
    t.load(t.s.save());
    expect(t.find(WHITE_CASE).getGUID()).toBe(bag.getGUID());
    const cases = t.s.objects().filter((o) => (o.getGMNotes() as string).startsWith('dz:items:'));
    expect(cases).toHaveLength(2);
    for (const bookcase of cases) {
      expect(bookcase.menu[TOGGLE_BOOKS]).toBeDefined();
    }
  }
});

test('the faction items switch from the guide to books and keep bookmarks', () => {
  t.play();
  const [white, red] = [t.find(WHITE_CASE), t.find('dz:items:2')];
  for (const bookcase of [white, red]) {
    expect(bookcase.getLock()).toBeTruthy();
    expect(bookcase.interactable).not.toBe(false);
  }
  t.guide();
  t.expectPages({ white: 2 });
  white.menu[TOGGLE_BOOKS]('White');
  red.menu[TOGGLE_BOOKS]('Red');
  t.s.flush();
  t.expectPages({ white: PAIR, red: PAIR });
  expectShelf(seats());
  t.find(WHITE_SECOND_BOOK).data.CustomPDF.PDFPage = 7;
  t.books();
  t.expectPages({ red: PAIR });
  white.clearContextMenu();
  red.clearContextMenu();
  t.load(t.s.save());
  t.expectPages({ red: PAIR });
  white.menu[TOGGLE_BOOKS]('White');
  t.s.flush();
  t.expectPages({ white: PAIR, red: PAIR });
  expect(pdfPage(WHITE_SECOND_BOOK)).toBe(7);
  expect(pdfPage('dz:reader:2:2')).toBe(0);
  red.menu[TOGGLE_BOOKS]('Red');
  t.s.flush();
  t.expectPages({ white: PAIR });
  expect(t.count(INDEX)).toBe(1);
});

test("any case controls only the clicker's private books and guide", () => {
  t.fixtures[INDEX] = { books: BOOKS };
  t.play();
  t.guide(1, 'Red');
  t.expectPages({ red: 2 });
  t.guide(2, 'White');
  t.expectPages({ white: 2, red: 2 });
  t.guide(2, 'Red');
  t.expectPages({ white: 2 });
  t.books(1, 'Red');
  t.books(2, 'White');
  t.expectPages({ white: BOOKS, red: BOOKS });
  t.books(1, 'Red');
  t.expectPages({ white: BOOKS });
  t.books(2, 'White');
  t.expectPages();
});

test('simultaneous readers share one request and can cancel independently', () => {
  const pending = t.holdIndex();
  t.play();
  t.books();
  t.books(2, 'Red');
  t.expectPages();
  t.books();
  t.books();
  t.books(2, 'White');
  t.respond(pending);
  t.expectPages({ red: PAIR });
  t.books();
  t.expectPages({ white: PAIR, red: PAIR });
  expect(pending).toHaveLength(0);
});

test('a reload keeps all PDFs private and remembers every edition and page', () => {
  t.fixtures[INDEX] = { books: BOOKS };
  t.play();
  const bookcase = t.find(WHITE_CASE);
  t.books();
  t.expectPages({ white: BOOKS });
  const marks: Record<string, number> = { '1': 11, '1:2': 6, '1:3': 3, '1:4': 9 };
  const guids: Record<string, string> = {};
  for (const [key, number] of Object.entries(marks)) {
    const page = t.find(READER + key);
    guids[key] = page.getGUID() as string;
    page.data.CustomPDF.PDFPage = number;
    page.hidden = undefined;
    t.find(TITLE + key).hidden = undefined;
  }
  t.fixtures[INDEX] = { books: BOOKS.map((book) => ({ ...book, edition: (book.edition as number) + 1 })) };
  t.requests.length = 0;
  t.load(t.s.save());
  t.expectNoLamps();
  expect(t.find(WHITE_CASE).getGUID()).toBe(bookcase.getGUID());
  t.expectPages({ white: BOOKS });
  for (const [key, number] of Object.entries(marks)) {
    const page = t.find(READER + key);
    expect(page.getGUID()).toBe(guids[key]);
    expect(page.data.CustomPDF.PDFPage).toBe(number);
  }
  t.books();
  t.expectPages();
  t.books(2, 'Red');
  t.expectPages({ red: BOOKS });
  t.load(t.s.save());
  t.books();
  t.expectPages({ white: BOOKS, red: BOOKS });
  for (const [key, number] of Object.entries(marks)) {
    expect(pdfPage(READER + key)).toBe(number);
    expect(pdfPage('dz:reader:2' + key.slice(1))).toBe(0);
  }
  expect(t.requests).not.toContain(INDEX);
});

test('a publication can finish after the table is saved', () => {
  t.fixtures[INDEX] = { books: [] };
  t.play();
  const { menu } = t.find(WHITE_CASE);
  menu[TOGGLE_BOOKS]('White');
  t.s.flush();
  t.expectPages({ white: 2 });
  menu[TOGGLE_BOOKS]('White');
  t.s.flush();
  t.expectPages();
  t.load(t.s.save());
  t.fixtures[INDEX] = { books: [GUIDE] };
  t.books();
  t.expectPages({ white: [GUIDE] });
  t.expectPacked([GUIDE]);
});

test('returning to the only rulebook keeps the page', () => {
  t.fixtures[INDEX] = { books: [GUIDE] };
  t.play();
  t.guide();
  t.books();
  t.expectPages({ white: [GUIDE] });
  t.find(WHITE_READER).data.CustomPDF.PDFPage = 7;
  t.books();
  t.expectPages();
  t.books();
  t.expectPages({ white: [GUIDE] });
  expect(pdfPage(WHITE_READER)).toBe(7);
});

test('a reload discards the legacy trade lamp and caption', () => {
  t.draft();
  t.swap();
  for (const tag of ['dz:rulebook:public', 'dz:swap:guide']) {
    t.s.spawnObjectData({ data: { Name: 'Custom_Model', GMNotes: tag, Transform: {} } });
  }
  t.load(t.s.save());
  expect(t.state().stage).toBe('swap');
  t.expectNoLamps();
  t.expectPages();
});

test('a reload discards obsolete private lamps and keeps open readers', () => {
  t.draft();
  t.swap();
  t.start();
  t.guide();
  t.books(2, 'Red');
  for (const seat of [1, 2]) {
    t.s.spawnObjectData({ data: { Name: 'Custom_Model', GMNotes: `dz:rulebook:${seat}`, Transform: {} } });
  }
  for (let i = 0; i < 2; i += 1) {
    t.load(t.s.save());
    t.expectNoLamps();
    t.expectPages({ white: 2, red: PAIR });
  }
  t.guide();
  t.books(2, 'Red');
  t.expectPages();
});

test('an old single-volume save keeps its page beside the other books', () => {
  t.play();
  t.books();
  /* Older saves used the same tag for whichever volume the player had selected. */
  const data = JSON.parse(JSON.stringify(t.find(WHITE_SECOND_BOOK).getData())) as Data;
  t.books();
  data.GMNotes = WHITE_READER;
  data.CustomPDF.PDFPage = 5;
  const page = t.s.spawnObjectData({ data }) as FakeObject;
  const old = t.s.spawnObjectData({
    data: {
      Name: 'Custom_Model',
      GMNotes: 'dz:rulebook:1',
      CustomMesh: { MeshURL: 'https://dune.zone/obj/books/book.obj' },
    },
  }) as FakeObject;
  const binding = t.s.spawnObjectData({ data: { Name: 'Custom_Model', GMNotes: 'dz:binding:1' } }) as FakeObject;
  t.load(t.s.save());
  t.expectNoLamps();
  t.expectPages({ white: PAIR });
  expect(old.isDestroyed()).toBe(true);
  expect(binding.isDestroyed()).toBe(true);
  expect(page.getGUID()).toBe(t.find(WHITE_SECOND_BOOK).getGUID());
  expect(page.data.CustomPDF.PDFPage).toBe(5);
});

test("removing a volume closes only its reader's books and titles", () => {
  t.play();
  t.books();
  t.books(2, 'Red');
  t.expectPages({ white: PAIR, red: PAIR });
  t.find(WHITE_SECOND_BOOK).destruct();
  t.s.flush();
  t.expectPages({ red: PAIR });
  t.books();
  t.expectPages({ white: PAIR, red: PAIR });
});

test('a save during the deal resumes pending sheets and keeps a closed sheet closed', () => {
  const request = t.g.WebRequest.get;
  t.g.WebRequest.get = (url: string, callback: (response: Data) => void) => {
    if (!url.startsWith('https://dune.zone/published/files/resolve?')) {
      return request(url, callback);
    }
    return undefined;
  };
  t.play();
  expect(t.tags()).not.toContain('dz:sheet:shield:1');
  t.s.dropOn(t.find('dz:faction:2'), t.find('dz:shield:2'), 'Red');
  const saved = t.s.save();
  expect(t.state().openSheetsOnDeal).toEqual([{ seat: 1, id: expect.any(String) }]);
  t.g.WebRequest.get = request;
  t.load(saved);
  expect(t.tags()).toContain('dz:sheet:shield:1');
  expect(t.tags()).not.toContain('dz:sheet:shield:2');
  expect(t.state().openSheetsOnDeal).toBeUndefined();
});

test('reading does not consume a payment or replace the faction sheet', () => {
  const { s, g } = t;
  t.play();
  const crest = t.find('dz:faction:1');
  const sheet = t.find('dz:sheet:shield:1');
  expect(sheet.getPosition().x).toBeLessThan(-10);
  expect(t.colorsOf(sheet.hidden).has('Red')).toBe(true);
  const purse = t.find('dz:purse:2');
  const balance = purse.getQuantity();
  const payments = () => s.objects().filter((o) => ((o.memo as string | undefined) ?? '').startsWith('dz:payment:2:'));
  expect(g.onObjectNumberTyped(crest, 'White', 1)).toBeTruthy();
  t.books();
  t.expectPages({ white: PAIR });
  s.dropOn(crest, t.find('dz:faction:2'));
  expect(purse.getQuantity()).toBe(balance);
  expect(payments()).toHaveLength(1);
  t.books();
  expect(sheet.isDestroyed()).toBe(false);
  expect(g.onObjectNumberTyped(crest, 'White', 1)).toBeTruthy();
  s.dropOn(crest, t.find(WHITE_CASE));
  t.expectPages();
  expect(purse.getQuantity()).toBe(balance);
  expect(payments()).toHaveLength(1);
});
