/* Ported from rulebook_catalogue.py: catalogue previews, draft books and failed requests for published editions. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { clickControl, expectControl } from './controls';
import type { Data } from './fakeTable';
import type { RulebookTable } from './rulebooks';
import { BOOKS, GUIDE, INDEX, NOTES, PAIR, WELCOME, createRulebookTable, volumes } from './rulebooks';
import { chooseSetupOption, openSetupOptions } from './setupOptions';

const OPTIONS = 'dz:welcome:options';
const NEXT_PAGE = 'dz:welcome:coin:1';
const SECOND_COVER = 'dz:welcome:book:2';
const OTHER_INDEX = 'rulebooks/other';
const PUBLIC_READER = 'dz:reader:public';

let t: RulebookTable;

beforeEach(() => {
  t = createRulebookTable();
});

afterEach(() => {
  t.s.uninstall();
});

const range = (from: number, to: number, step = 1) =>
  Array.from({ length: Math.ceil((to - from) / step) }, (_, i) => from + i * step);
const rulesets = () => t.fixtures.catalogue.rulesets as Data[];
const copy = (value: unknown) => JSON.parse(JSON.stringify(value)) as unknown;

function coverIndices() {
  return new Set(
    t
      .tags()
      .filter((tag) => tag.startsWith('dz:welcome:book:'))
      .map((tag) => Number(tag.split(':').at(-1)))
  );
}

test('a guest can change shared sheet settings without rebuilding the covers', () => {
  t.load('');
  const cover = t.find(WELCOME);
  const options = t.find(OPTIONS);
  const caption = t.s.objects().find((object) => object.data.Text?.Text === 'Options');
  expectControl(options, caption!, 'Options');
  expect(t.state().showFactionSheets).toBe(true);
  openSetupOptions(t.s, 'welcome');
  chooseSetupOption(t.s, 'sheets', 'Red');
  expect(t.state().showFactionSheets).toBe(true);
  chooseSetupOption(t.s, 'confirm', 'Red');
  expect(t.state().showFactionSheets).toBe(false);
  expect(t.find(WELCOME)).toBe(cover);
  expect(t.find(OPTIONS)).toBe(options);
  for (const key of ['scope', 'sheets', 'done']) {
    expect(t.tags()).not.toContain('dz:welcome:' + key);
  }
  expect(t.s.ui.xml).toBe('');
  t.load(t.s.save());
  expect(t.state().showFactionSheets).toBe(false);
  openSetupOptions(t.s, 'welcome', 'Red');
  chooseSetupOption(t.s, 'sheets');
  chooseSetupOption(t.s, 'confirm');
  expect(t.state().showFactionSheets).toBe(true);
});

function toggleRulesets(color = 'White') {
  openSetupOptions(t.s, 'welcome');
  const covers = coverIndices();
  const id = chooseSetupOption(t.s, 'scope', color);
  expect(coverIndices()).toEqual(covers);
  chooseSetupOption(t.s, 'confirm');
  return id;
}

test('the shared setting can keep both sheets closed while leaving manual inspection available', () => {
  t.load('');
  openSetupOptions(t.s, 'welcome');
  chooseSetupOption(t.s, 'sheets', 'Red');
  chooseSetupOption(t.s, 'confirm');
  t.play();
  expect(t.tags().some((tag) => tag.startsWith('dz:sheet:shield:'))).toBe(false);
  t.s.dropOn(t.find('dz:faction:1'), t.find('dz:shield:1'));
  expect(t.find('dz:sheet:shield:1').data.CustomPDF).toBeDefined();
});

test('the default filter limits pages and pasted links to playable rulesets', () => {
  for (let i = 1; i <= 20; i += 1) {
    rulesets().push({ id: String(i), slug: `set-${i}`, name: `Set ${i}`, ready: i % 2 === 0 });
  }
  rulesets().push({ id: 'old', slug: 'old', name: 'Older catalogue' });
  t.load('');
  expect(coverIndices()).toEqual(new Set(range(1, 16, 2)));
  t.s.flip(t.find(NEXT_PAGE));
  expect(coverIndices()).toEqual(new Set([17, 19, 21]));
  t.g.onChat('https://dune.zone/rulesets/set-1', t.g.Player.White);
  t.s.flush();
  expect(t.requests).not.toContain('rulesets/1');
  expect(t.state().stage).toBe('welcome');
  t.s.flip(t.find('dz:welcome:coin:-1'));
  expect(coverIndices().has(1)).toBe(true);
});

test('a reload keeps the ruleset page until the catalogue arrives', () => {
  for (let i = 1; i < 12; i += 1) {
    rulesets().push({ id: String(i), slug: `set-${i}`, name: `Set ${i}`, ready: i > 1 });
  }
  t.load('');
  toggleRulesets();
  t.s.flip(t.find(NEXT_PAGE));
  const saved = t.s.save();
  t.load(saved);
  expect(t.state().page).toBe(2);
  expect(coverIndices()).toEqual(new Set([9, 10, 11, 12]));
  rulesets().splice(6);
  t.load(saved);
  expect(t.state().page).toBe(1);
  expect(coverIndices()).toEqual(new Set(range(1, 7)));
});

test('changing the ruleset filter returns to page one and ignores old clicks', () => {
  rulesets().push({ id: 'old', slug: 'old', name: 'Older catalogue' });
  for (let i = 1; i < 10; i += 1) {
    rulesets().push({ id: String(i), slug: `set-${i}`, name: `Set ${i}`, ready: true });
  }
  t.load('');
  const ready = new Set([1, 3, 4, 5, 6, 7, 8, 9]);
  expect(coverIndices()).toEqual(ready);
  const options = t.find(OPTIONS);
  const original = copy(options.getPosition());
  t.s.dropOn(options, t.find(WELCOME));
  expect(copy(options.getPosition())).toEqual(original);
  options.destruct();
  t.s.flush();
  expect(copy(t.find(OPTIONS).getPosition())).toEqual(original);
  t.s.flip(t.find(NEXT_PAGE));
  expect(coverIndices()).toEqual(new Set([10, 11]));
  const previous = toggleRulesets('Red');
  const first = new Set(range(1, 9));
  expect(coverIndices()).toEqual(first);
  t.g.setupOption(t.g.Player.Red, '-1', previous);
  t.s.flush();
  expect(coverIndices()).toEqual(first);
  toggleRulesets();
  expect(coverIndices()).toEqual(ready);
});

test.each(['cover', 'link'])('show all opens an incomplete ruleset by %s when none are ready', (method) => {
  const other = { id: 's', slug: 'other', name: 'Other', ready: false };
  t.fixtures.catalogue.rulesets = [other];
  t.fixtures['rulesets/s'] = { ...t.fixtures['rulesets/r'], ruleset: other, slots: [] };
  t.fixtures[OTHER_INDEX] = { books: [NOTES] };
  t.load('');
  expect(coverIndices().size).toBe(0);
  toggleRulesets('Blue');
  expect(coverIndices().size).toBe(0);
  toggleRulesets('Red');
  expect(coverIndices()).toEqual(new Set([1]));
  if (method === 'cover') {
    t.s.flip(t.find(WELCOME));
  } else {
    t.g.onChat('https://dune.zone/rulesets/other', t.g.Player.Red);
    t.s.flush();
  }
  expect(t.state().stage).toBe('draft');
  expect(t.state().rule).toBe('other');
  expect((t.state().draft as Data[]).some((row) => row.enabled)).toBe(false);
  t.expectPages({ public: [NOTES] });
});

test('changing the ruleset filter cancels a pending preview', () => {
  rulesets().push({ id: 's', slug: 'other', name: 'Other', ready: false });
  t.fixtures[OTHER_INDEX] = { books: [NOTES] };
  t.load('');
  const pending = t.holdIndex();
  t.s.turn(t.find(WELCOME), 15);
  toggleRulesets();
  t.s.turn(t.find(SECOND_COVER), 15);
  t.expectPages({ public: [NOTES] });
  t.respond(pending);
  t.expectPages({ public: [NOTES] });
  toggleRulesets();
  t.expectPages();
  expect(coverIndices()).toEqual(new Set([1]));
});

test('a turn previews all books and either player can flip to select', () => {
  t.fixtures[INDEX] = { books: BOOKS };
  expect(t.requests).not.toContain(INDEX);
  const token = t.find(WELCOME);
  for (const step of [15, -15]) {
    t.s.turn(token, step);
    t.expectPages({ public: BOOKS });
    t.s.turn(token, step);
    t.expectPages();
    expect(t.state().stage).toBe('welcome');
  }
  expect(t.count(INDEX)).toBe(1);
  t.s.turn(token, -15, 'Red');
  t.expectPages({ public: BOOKS });
  expect(t.state().stage).toBe('welcome');
  t.s.rotate(token, 0, true, 'Red');
  expect(t.state().stage).toBe('draft');
  expect(t.state().rule).toBe('kiss');
  t.expectNoLamps();
  t.expectPages({ public: BOOKS });
  expect(t.count(INDEX)).toBe(1);
});

test('a second turn cancels the pending preview and the next turn uses the cache', () => {
  const pending = t.holdIndex();
  const token = t.find(WELCOME);
  t.s.turn(token, 15);
  t.s.turn(token, -15);
  t.expectPages();
  t.respond(pending);
  t.expectPages();
  t.s.turn(token, -15);
  t.expectPages({ public: PAIR });
  expect(pending).toHaveLength(0);
});

test('many books with repeated titles do not collapse or require paging', () => {
  const books = volumes(13);
  t.fixtures[INDEX] = { books };
  t.s.turn(t.find(WELCOME), -15);
  t.expectPages({ public: books });
  t.s.turn(t.find(WELCOME), 15);
  t.expectPages();
  expect(t.count(INDEX)).toBe(1);
});

test('one book stops the batch before a second remove', () => {
  t.fixtures[INDEX] = { books: [GUIDE] };
  t.draft();
  t.expectPages({ public: [GUIDE] });
});

test('the trade stage cancels the remaining draft batches', () => {
  const books = volumes(13);
  t.fixtures[INDEX] = { books };
  const pending = t.holdIndex();
  t.draft();
  t.respond(pending, 200, 1);
  t.expectPages({ public: books.slice(0, 4) });
  t.swap();
  t.expectPages();
  t.expectNoLamps();
  t.start();
  t.expectPacked(books);
});

test('deleting a draft volume restores only that book on the next frame', () => {
  t.draft();
  const first = t.find(PUBLIC_READER);
  const second = t.find('dz:reader:public:2');
  second.data.CustomPDF.PDFPage = 7;
  second.destruct();
  t.s.flush(1);
  t.expectPages({ public: PAIR });
  expect(t.find(PUBLIC_READER).getGUID()).toBe(first.getGUID());
  expect(t.find('dz:reader:public:2').data.CustomPDF.PDFPage).toBe(7);
  expect(t.count(INDEX)).toBe(1);
});

test('trading cancels a pending draft volume replacement', () => {
  t.draft();
  t.find(PUBLIC_READER).destruct();
  t.swap();
  t.expectPages();
  t.expectNoLamps();
});

test('another cover replaces the pending preview', () => {
  rulesets().push({ id: 's', slug: 'other', name: 'Other', ready: true });
  t.fixtures[OTHER_INDEX] = { books: [NOTES] };
  t.load('');
  const pending = t.holdIndex();
  t.s.turn(t.find(WELCOME), 15);
  t.s.turn(t.find(SECOND_COVER), 15);
  t.expectPages({ public: [NOTES] });
  t.respond(pending);
  t.expectPages({ public: [NOTES] });
  t.s.turn(t.find(WELCOME), -15);
  t.expectPages({ public: PAIR });
  expect(pending).toHaveLength(0);
});

test('late books from an old draft cannot replace the new selection', () => {
  const other = { id: 's', slug: 'other', name: 'Other', ready: true };
  rulesets().push(other);
  t.fixtures['rulesets/s'] = { ...t.fixtures['rulesets/r'], ruleset: other };
  t.fixtures[OTHER_INDEX] = { books: [NOTES] };
  t.load('');
  const pending = t.holdIndex();
  t.draft();
  openSetupOptions(t.s, 'draft');
  chooseSetupOption(t.s, 'rulesets');
  chooseSetupOption(t.s, 'confirm');
  t.s.flip(t.find(SECOND_COVER));
  expect(t.state().rule).toBe('other');
  expect((t.state().draft as Data[]).some((row) => row.enabled)).toBe(false);
  t.expectPages({ public: [NOTES] });
  t.respond(pending);
  t.expectPages({ public: [NOTES] });
});

test('the draft opens a level row of books below the choices, then packs them after trades', () => {
  t.fixtures[INDEX] = { books: BOOKS };
  t.draft();
  t.expectNoLamps();
  expect(t.tags()).not.toContain('dz:draft:settings');
  t.expectPages({ public: BOOKS });
  const pages = t.s.objects().filter((o) => (o.getGMNotes() as string).startsWith(PUBLIC_READER));
  expect(new Set(pages.map((page) => page.getPosition().z)).size).toBe(1);
  expect(new Set(pages.map((page) => page.getPosition().x)).size).toBe(BOOKS.length);
  expect(new Set(pages.map((page) => page.getScale().z)).size).toBe(1);
  expect(pages[0].getPosition().z + 2 * pages[0].getScale().z).toBeLessThan(-12);
  t.fixtures[INDEX] = { books: [{ ...GUIDE, edition: 99 }] };
  t.swap();
  t.expectPages();
  t.expectNoLamps();
  t.start();
  t.expectPacked(BOOKS);
  t.books();
  t.expectPages({ white: BOOKS });
  expect(t.count(INDEX)).toBe(1);
});

test('a redraft reopens the cached books', () => {
  t.draft();
  t.swap();
  t.expectPages();
  for (let i = 0; i < 2; i += 1) {
    clickControl(t.s, 'dz:swap:redraft');
  }
  expect(t.state().stage).toBe('draft');
  t.expectNoLamps();
  t.expectPages({ public: PAIR });
  expect(t.count(INDEX)).toBe(1);
});

test('a failed index can retry without blocking setup', () => {
  const pending = t.holdIndex();
  t.s.turn(t.find(WELCOME), 15);
  t.respond(pending, 503);
  t.expectPages();
  t.s.turn(t.find(WELCOME), 15);
  t.respond(pending);
  t.expectPages({ public: PAIR });
  t.play();
});

test('no published volumes does not block setup', () => {
  t.fixtures[INDEX] = { books: [] };
  const last = () => t.s.messages.private.at(-1)?.message ?? '';
  t.s.turn(t.find(WELCOME), 15);
  t.expectPages();
  expect(last()).toContain('https://dune.zone/rulesets/kiss');
  t.draft();
  t.expectNoLamps();
  t.expectPages();
  t.swap();
  t.expectNoLamps();
  t.expectPages();
  t.start();
  t.s.messages.private.length = 0;
  t.books();
  t.expectPages({ white: 2 });
  expect(last()).toContain('https://dune.zone/rulesets/kiss');
  t.books();
  t.expectPages();
});

test('invalid editions leave the preview empty and still allow play', () => {
  t.fixtures[INDEX] = { books: [{ ...GUIDE, edition: false }] };
  t.s.turn(t.find(WELCOME), 15);
  t.expectPages();
  t.play();
});

test('the PDF address is built from the validated id and edition', () => {
  t.fixtures[INDEX] = { books: [{ ...GUIDE, href: 'https://invalid.example/book.pdf' }] };
  t.s.turn(t.find(WELCOME), 15);
  t.expectPages({ public: [GUIDE] });
});

test('the draft uses the pending welcome request and keeps its editions for play', () => {
  const pending = t.holdIndex();
  t.s.turn(t.find(WELCOME), 15);
  t.draft();
  t.expectPages();
  t.respond(pending);
  t.expectNoLamps();
  t.expectPages({ public: PAIR });
  t.swap();
  t.start();
  t.books();
  t.expectPages({ white: PAIR });
  expect(pending).toHaveLength(0);
});

test('a failed draft request does not block dealing or packing books', () => {
  const pending = t.holdIndex();
  t.draft();
  t.respond(pending, 503);
  t.expectPages();
  t.swap();
  t.respond(pending);
  t.expectPages();
  t.start();
  t.expectPacked(PAIR);
});

test('the draft retries a failed lookup after a delay', () => {
  const pending = t.holdIndex();
  t.draft();
  t.respond(pending, 503, 1);
  t.expectPages();
  expect(pending).toHaveLength(0);
  t.s.flush();
  t.respond(pending);
  t.expectPages({ public: PAIR });
});

test('leaving the draft cancels a scheduled retry', () => {
  const pending = t.holdIndex();
  t.draft();
  t.respond(pending, 503, 0);
  t.swap();
  expect(pending).toHaveLength(0);
  t.expectPages();
});

test('an empty list never starts an automatic retry', () => {
  t.fixtures[INDEX] = { books: [] };
  const pending = t.holdIndex();
  t.draft();
  t.respond(pending);
  expect(pending).toHaveLength(0);
  t.swap();
  t.start();
  t.respond(pending);
  expect(pending).toHaveLength(0);
  t.expectPages();
});

test('play retries once, then a later private lookup supplies the case', () => {
  const pending = t.holdIndex();
  t.play();
  t.respond(pending, 503);
  t.respond(pending, 503);
  expect(pending).toHaveLength(0);
  t.books();
  t.books();
  t.respond(pending);
  t.expectPages();
  t.expectPacked(PAIR);
  t.books();
  t.expectPages({ white: PAIR });
  expect(pending).toHaveLength(0);
});

test('a play retry packs the case without opening a reader', () => {
  const pending = t.holdIndex();
  t.play();
  t.respond(pending, 503);
  t.respond(pending);
  t.expectPages();
  t.expectPacked(PAIR);
  expect(pending).toHaveLength(0);
});

test('pending draft books stay closed during trading', () => {
  const pending = t.holdIndex();
  t.draft();
  t.swap();
  t.respond(pending);
  t.expectNoLamps();
  t.expectPages();
  t.start();
  t.expectPacked(PAIR);
  expect(pending).toHaveLength(0);
});

test('a pending public page cannot reappear during play', () => {
  const pending = t.holdIndex();
  t.draft();
  t.swap();
  t.start();
  t.respond(pending);
  t.expectNoLamps();
  t.expectPages();
});
