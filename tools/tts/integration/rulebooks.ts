/* The rulebook table from test-rulebooks.py: published editions, the table guide and private readers. */
import { expect } from 'vite-plus/test';

import { clickControl } from './controls';
import type { Data, FakeObject } from './fakeTable';
import { COLORS } from './fakeTable';
import { createTestSession, responses, staticUrl } from './session';

export const READER = 'dz:reader:';
export const TITLE = 'dz:booknav:';
export const WHITE_READER = 'dz:reader:1';
export const TOGGLE_BOOKS = 'Toggle rulebooks';
export const WELCOME = 'dz:welcome:book:1';
export const INDEX = 'rulebooks/kiss';
export const GUIDE = { id: 'p'.repeat(32), edition: 2 as unknown, name: 'My guide', slug: 'my-guide' };
export const NOTES = { id: 'q'.repeat(32), edition: 7 as unknown, name: 'Field notes', slug: 'field-notes' };
export type Book = typeof GUIDE & { href?: string };
export const PAIR = [GUIDE, NOTES];
export const BOOKS: Book[] = [
  ...PAIR,
  { id: 'r'.repeat(32), edition: 1, name: 'Advanced rules', slug: 'advanced' },
  { id: 's'.repeat(32), edition: 3, name: 'Appendix', slug: 'appendix' },
];
export const VOTE = 'Place your pledge face down at the council.';

const pdf = (book: Book) =>
  `https://dune.zone/published/rulebooks/${book.id}/editions/${String(book.edition)}/rulebook.pdf`;

export const volumes = (count: number): Book[] =>
  Array.from({ length: count }, (_, i) => ({
    ...GUIDE,
    id: String(i + 1).padStart(32, '0'),
    edition: i + 1,
    slug: `volume-${i + 1}`,
  }));

/* A number is a zero-based chapter of the table guide. A list is every open book in publication order. */
type Shelf = number | Book[] | undefined;

function readerPages(seat: string, books: Shelf): [string, number | Book][] {
  if (typeof books === 'number') {
    return [[seat, books]];
  }
  if (!books || books.length === 0) {
    return [];
  }
  return books.map((book, i) => [i === 0 ? seat : `${seat}:${i + 1}`, book]);
}

const colorsOf = (hidden: unknown) => new Set(Object.values((hidden ?? {}) as Record<string, string>));
const everyone = new Set([...COLORS, 'Grey', 'Black']);

export function createRulebookTable() {
  const fixtures = responses();
  fixtures[INDEX] = { books: PAIR };
  const extra = fixtures['factions/' + 'a'.repeat(32)].data.extraPhases as Data[];
  extra.find((phase) => phase.id === 'vote')!.instructions = VOTE;
  const requests: string[] = [];
  const fetch = (key: string) => {
    requests.push(key);
    if (!(key in fixtures)) {
      throw new Error(`No fixture answers ${key}`);
    }
    return structuredClone(fixtures[key]);
  };
  const s = createTestSession(fixtures, { fetch, fetchBooks: fetch });
  const g = s.game;
  g.Player.Red.seated = true;
  g.Player.Red.steam_id = 'guest';

  const tags = () => s.objects().map((o) => o.getGMNotes() as string);
  const state = () => s.state();

  function expectTags(prefix: string, keys: string[]) {
    const actual = tags()
      .filter((tag) => tag.startsWith(prefix))
      .sort((a, b) => a.localeCompare(b));
    expect(actual).toEqual(keys.map((key) => prefix + key).sort((a, b) => a.localeCompare(b)));
  }

  function expectVisibility(obj: FakeObject, seat: string) {
    if (seat === 'public') {
      expect(obj.hidden).toBeUndefined();
      return;
    }
    const owner = seat === '1' ? 'White' : 'Red';
    expect(colorsOf(obj.hidden)).toEqual(new Set([...everyone].filter((color) => color !== owner)));
  }

  const t = {
    s,
    g,
    fixtures,
    requests,
    state,
    tags,
    find: (tag: string) => s.find(tag),
    count: (key: string) => requests.filter((entry) => entry === key).length,
    load(saved: string) {
      s.load(saved);
    },
    draft() {
      s.flip(s.find(WELCOME));
      expect(state().stage).toBe('draft');
      const options = s.find('dz:draft:options');
      expect(options.getLock()).toBeFalsy();
      expect(g.onObjectNumberTyped(options, 'White', 2)).toBeTruthy();
      s.flush();
      for (let i = 1; i <= 2; i += 1) {
        s.flip(s.find(`dz:draft:crest:${i}`));
      }
    },
    swap() {
      clickControl(s, 'dz:draft:start');
      expect(state().stage).toBe('swap');
    },
    start() {
      s.flip(s.find('dz:swap:crest:1'));
      s.rotate(s.find('dz:swap:crest:2'), 0, true, 'Red');
      expect(state()).toHaveProperty('map');
      expect(state()).not.toHaveProperty('queue');
      t.expectNoLamps();
      t.expectPages();
    },
    play({ opening = true } = {}) {
      t.draft();
      t.swap();
      t.start();
      if (!opening) {
        const saved = state();
        delete saved.opening;
        t.load(JSON.stringify(saved));
      }
    },
    expectNoLamps() {
      const all = tags();
      expect(all.some((tag) => tag.startsWith('dz:rulebook:'))).toBe(false);
      expect(all).not.toContain('dz:swap:guide');
    },
    /* Checks every open reader: the guide chapter or the books, locked, private to its seat and apart. */
    expectPages({ public: open, white, red }: { public?: Shelf; white?: Shelf; red?: Shelf } = {}) {
      const expected = new Map([...readerPages('public', open), ...readerPages('1', white), ...readerPages('2', red)]);
      expect(tags().some((tag) => tag.startsWith('dz:binding:'))).toBe(false);
      expectTags(READER, [...expected.keys()]);
      expectTags(
        TITLE,
        [...expected].filter(([, book]) => typeof book !== 'number').map(([key]) => key)
      );
      const positions = new Set<string>();
      for (const [key, book] of expected) {
        const obj = s.find(READER + key);
        expect(obj.data.Name).toBe('Custom_PDF');
        const p = obj.getPosition();
        positions.add([p.x, p.y, p.z].join());
        if (typeof book === 'number') {
          expect(obj.data.CustomPDF.PDFUrl).toBe(staticUrl('/obj/books/table-guide.pdf'));
          expect(obj.data.CustomPDF.PDFPage, key).toBe(book);
        } else {
          expect(obj.data.CustomPDF.PDFUrl, key).toBe(pdf(book));
          const label = s.find(TITLE + key);
          expect(label.data.Name).toBe('3DText');
          expect(label.getLock()).toBeTruthy();
          expect(label.interactable).toBeFalsy();
          expect(JSON.parse(JSON.stringify(label.hidden ?? null))).toEqual(
            JSON.parse(JSON.stringify(obj.hidden ?? null))
          );
          expect(label.data.Text.Text).toBe(book.name);
        }
        expect(obj.getLock()).toBeTruthy();
        expect(obj.data.Hands).toBe(false);
        expectVisibility(obj, key.split(':')[0]);
      }
      expect(positions.size, 'Every PDF needs its own reading space').toBe(expected.size);
    },
    books(seat = 1, color = 'White', frames?: number) {
      s.find(`dz:items:${seat}`).menu[TOGGLE_BOOKS](color);
      s.flush(frames);
    },
    guide(seat = 1, color = 'White') {
      s.find(`dz:items:${seat}`).menu['Toggle table guide'](color);
      s.flush();
    },
    expectPacked(books: Book[]) {
      const bookcase = s.find('More decks and tokens');
      const urls = (Object.values(bookcase.data.ContainedObjects) as Data[])
        .filter((o) => o.Name === 'Custom_PDF')
        .map((o) => o.CustomPDF.PDFUrl);
      expect(urls).toEqual(books.map(pdf));
    },
    /* Holds the index download until the test answers it. */
    holdIndex() {
      const pending: ((response: Data) => void)[] = [];
      const { get } = g.WebRequest;
      g.WebRequest.get = (url: string, callback: (response: Data) => void) => {
        if (url === `https://dune.zone/api/tts/v1/${INDEX}.json`) {
          pending.push(callback);
        } else {
          get(url, callback);
        }
      };
      return pending;
    },
    respond(pending: ((response: Data) => void)[], status = 200, frames?: number) {
      expect(pending).toHaveLength(1);
      const callback = pending.pop()!;
      callback({ response_code: status, is_error: status !== 200, text: JSON.stringify(fixtures[INDEX]) });
      s.flush(frames);
    },
    colorsOf,
  };
  t.load('');
  return t;
}

export type RulebookTable = ReturnType<typeof createRulebookTable>;
