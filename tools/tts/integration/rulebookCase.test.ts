/* Ported from test-rulebook-case.py: the movable rulebooks in the shared case. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import type { Data, FakeObject } from './fakeTable';
import { createTestSession, responses } from './session';
import type { TestSession } from './session';

const CASE = 'More decks and tokens';
const GUIDE = { id: 'p'.repeat(32), edition: 2, name: 'Guide', slug: 'guide' };
const NOTES = { id: 'q'.repeat(32), edition: 7, name: 'Field notes', slug: 'notes' };
type Book = typeof GUIDE;

const pdf = (book: Book) => `https://dune.zone/published/rulebooks/${book.id}/editions/${book.edition}/rulebook.pdf`;
const copy = (value: unknown) => JSON.parse(JSON.stringify(value)) as unknown;

let s: TestSession;
let data: Data;
let requests: [string, (response: Data) => void][];

beforeEach(() => {
  data = responses();
  s = createTestSession(data);
  requests = [];
  const { get } = s.game.WebRequest;
  s.game.WebRequest.get = (url: string, callback: (response: Data) => void) => {
    if (url.includes('/rulebooks/')) {
      requests.push([url, callback]);
    } else {
      get(url, callback);
    }
  };
});

afterEach(() => {
  s.uninstall();
});

function load(saved: string) {
  s.discardCallbacks();
  s.load(saved);
}

function begin({ extra = false, cached, frames }: { extra?: boolean; cached?: Book[]; frames?: number } = {}) {
  const slots = data['rulesets/r'].slots as Data[];
  if (extra) {
    slots.push({ slot: 'custom', asset: slots.at(-1)!.asset });
  }
  if (cached) {
    data.catalogue.rulesets[0].books = cached;
  }
  const picks = ['a', 'b'].map((prefix, i) => ({ id: prefix.repeat(32), seat: i + 1, ready: true }));
  load(JSON.stringify({ stage: 'swap', count: 2, rule: 'kiss', picks }));
  s.flip(s.find('dz:swap:start'), frames);
}

function respond(books: Data[], frames?: number) {
  expect(requests).toHaveLength(1);
  const [url, callback] = requests.pop()!;
  expect(url).toBe('https://dune.zone/api/tts/v1/rulebooks/kiss.json');
  callback({ response_code: 200, text: JSON.stringify({ books }) });
  s.flush(frames);
}

function shelf(): FakeObject {
  const cases = s.objects().filter((o) => o.getName() === CASE);
  expect(cases).toHaveLength(1);
  return cases[0];
}

function expectCopies(...expected: Book[]) {
  const pages = (Object.values(shelf().data.ContainedObjects) as Data[]).filter((item) => item.Name === 'Custom_PDF');
  expect(pages.map((p) => p.CustomPDF.PDFUrl)).toEqual(expected.map(pdf));
  pages.forEach((page, i) => {
    const book = expected[i];
    expect(page.Nickname).toContain(book.name);
    expect(page.Nickname).toContain(`Edition ${book.edition}`);
    expect(page.Description).toContain(`/rulesets/kiss/rulebooks/${book.slug}`);
    expect(page.Locked).toBeFalsy();
    expect(page.DragSelectable).toBe(true);
  });
  return pages;
}

test('an existing deck and cached editions survive reloading a partial deal', () => {
  begin({ extra: true, cached: [GUIDE, NOTES], frames: 0 });
  let saved = '';
  for (let i = 0; i < 60; i += 1) {
    s.flush(1);
    saved = s.save();
    if ('queue' in JSON.parse(saved)) {
      break;
    }
  }
  expect(JSON.parse(saved)).toHaveProperty('queue');
  load(saved);
  expectCopies(GUIDE, NOTES);
  const deck = shelf().data.ContainedObjects[0];
  expect(deck.Name).toBe('Deck');
  expect(deck.ContainedObjects[1].GMNotes).toBe('dz:double-back');
  expect(requests).toHaveLength(0);
});

test('books alone create one case and can be taken and returned', () => {
  begin({ cached: [GUIDE, NOTES] });
  const bookcase = shelf();
  expectCopies(GUIDE, NOTES);
  const page = bookcase.takeObject();
  s.game.onObjectLeaveContainer(bookcase, page);
  page.data.CustomPDF.PDFPage = 6;
  expect(page.getLock()).toBeFalsy();
  load(s.save());
  expectCopies(NOTES);
  expect(shelf().getGUID()).toBe(bookcase.getGUID());
  expect(page.data.CustomPDF.PDFPage).toBe(6);
  expect(s.game.tryObjectEnterContainer(bookcase, page)).toBe(true);
  bookcase.putObject(page);
  load(s.save());
  expect(expectCopies(NOTES, GUIDE)[1].CustomPDF.PDFPage).toBe(6);
  expect(requests).toHaveLength(0);
});

test('a late list shares the private request and keeps the live case', () => {
  begin({ extra: true });
  const bookcase = shelf();
  const original = copy(bookcase.data.ContainedObjects[0]);
  expect(s.state()).not.toHaveProperty('queue');
  s.find('dz:items:1').menu['Toggle rulebooks']('White');
  respond([GUIDE, { ...GUIDE, name: 'Duplicate' }, { ...NOTES, id: '../bad' }, NOTES]);
  expect(shelf().getGUID()).toBe(bookcase.getGUID());
  expect(copy(bookcase.data.ContainedObjects[0])).toEqual(original);
  expectCopies(GUIDE, NOTES);
  const reader = s.find('dz:reader:1');
  expect(reader.getLock()).toBeTruthy();
  expect(reader.data.CustomPDF.PDFUrl).toBe(pdf(GUIDE));
  expect(s.find('dz:reader:1:2').data.CustomPDF.PDFUrl).toBe(pdf(NOTES));
  s.find('dz:items:1').menu['Toggle rulebooks']('White');
  s.flush();
  expect(reader.isDestroyed()).toBe(true);
  expectCopies(GUIDE, NOTES);
});

test('a reload during a late transfer issues only the missing copy', () => {
  begin({ extra: true });
  respond([GUIDE, NOTES], 1);
  expectCopies(GUIDE);
  const pending = s.find('dz:packing:book');
  expect(pending.getLock()).toBeTruthy();
  expect(pending.getPosition().y).toBeLessThan(0);
  load(s.save());
  expect(pending.isDestroyed()).toBe(true);
  expectCopies(GUIDE, NOTES);
  expect(requests).toHaveLength(0);
});

test('a legacy table without a case can receive published editions', () => {
  begin();
  respond([]);
  expect(s.objects().some((o) => o.getName() === CASE)).toBe(false);
  const saved = s.state();
  delete saved.opening;
  load(JSON.stringify(saved));
  respond([GUIDE]);
  expectCopies(GUIDE);
  expect(shelf().getPosition().x).not.toBe(0);
  load(s.save());
  expectCopies(GUIDE);
  expect(requests).toHaveLength(0);
});

test('no books leave the case and the chat alone', () => {
  begin({ extra: true });
  const before = s.messages.public.length + s.messages.private.length;
  const contents = copy(shelf().data);
  respond([]);
  expect(copy(shelf().data)).toEqual(contents);
  expect(s.messages.public.length + s.messages.private.length).toBe(before);
});
