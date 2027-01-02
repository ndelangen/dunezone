import { expect, test, vi } from 'vite-plus/test';

import { rulebookEditionArtifactPath } from '../../../src/shared/rulebooks/editionArtifacts';
import { site } from './files';
import { bookUrl, createEditions, description, publishedBooks } from './rulebooksEditions';
import type { FetchBooks, Library } from './rulebooksEditions';
import { chapter, grid } from './rulebooksLayout';

const id = 'a7'.repeat(16);
const first = { id, edition: 1, name: 'Rules', slug: 'rules' };
const library = { name: 'Arrakis', slug: 'arrakis' };

test('valid edition paths match the publisher, including the largest exact integer', () => {
  for (const edition of [1, 23, Number.MAX_SAFE_INTEGER]) {
    expect(bookUrl({ ...first, edition, href: 'ignored' })).toBe(
      site + rulebookEditionArtifactPath(id, edition, 'pdf')
    );
  }
  for (const edition of [0, -1, 1.1, '1', '../../bad', false, Number.NaN, Number.MAX_SAFE_INTEGER + 1]) {
    expect(bookUrl({ ...first, edition })).toBeUndefined();
  }
  for (const bad of [
    false,
    '../bad',
    'https://invalid.example/book.pdf',
    id.toUpperCase(),
    id.slice(1),
    id + 'x',
    id.replace('a', '_'),
  ]) {
    expect(bookUrl({ ...first, id: bad })).toBeUndefined();
  }
});

test('only the first row for each PDF survives, even when titles repeat', () => {
  const second = { ...first, edition: 2 };
  expect(publishedBooks(['bad', false, {}, first, { ...first, name: 'Other' }, second])).toEqual([first, second]);
  expect(publishedBooks([])).toEqual([]);
  expect(publishedBooks(undefined)).toBeUndefined();
});

test('a draft inherits a pending preview and pins those editions for later readers', () => {
  const catalogue = createEditions();
  const draft: Library = { ...library };
  const preview: Library = { ...library };
  const publish = vi.fn();
  const requests: Parameters<FetchBooks>[1][] = [];
  const get: FetchBooks = (path, done) => {
    expect(path).toBe('rulebooks/arrakis');
    requests.push(done);
  };
  catalogue.editions(preview, 'public', get);
  catalogue.reset(draft);
  catalogue.preload(draft, get, publish);
  catalogue.editions(draft, '1', get);
  requests[0]({ books: [first] });
  catalogue.editions(draft, '2', get);
  expect(requests).toHaveLength(1);
  expect(publish).toHaveBeenCalledExactlyOnceWith([first]);
  expect(draft.books).toBe(preview.books);
});

test('a superseded publication cannot open books or populate a new game', () => {
  const catalogue = createEditions();
  const draft: Library = { ...library };
  const requests: Parameters<FetchBooks>[1][] = [];
  const publish = vi.fn();
  catalogue.reset(draft);
  catalogue.preload(draft, (_, done) => requests.push(done), publish);
  catalogue.reset();
  requests[0]({ books: [first] });
  expect(publish).not.toHaveBeenCalled();
  expect(draft.books).toBeUndefined();
});

test('paper titles remove markup and keep the page hint when the slug is unusable', () => {
  const book = { ...first, name: ' [House]\n  <Rules> ' };
  expect(description(library, book)).toEqual({
    title: ' House Rules    /   Edition 1',
    name: ' House Rules ',
    hint: 'Point here and type a page number.\nhttps://dune.zone/rulesets/arrakis/rulebooks/rules',
  });
  expect(description(library, { ...book, slug: '../rules' }).hint).toBe('Point here and type a page number.');
});

test('the guide prefers the active setup instruction and sanitizes extra phase text', () => {
  const phase = { at: () => ({ id: 'vote', label: '[V]ote', before: 'storm', instructions: '<Go>\nnow' }) };
  const play = { opening: { steps: [{ kind: 'deal', text: 'Deal first' }], index: 1 } };
  expect(chapter('play', play, phase)).toEqual({ id: 'setup', instruction: 'Deal first' });
  play.opening.index++;
  expect(chapter('play', play, phase)).toEqual({ id: 'setup', instruction: 'Vote\n Go  now' });
  expect(chapter('play', {}, { at: () => undefined })).toEqual({ id: 'setup' });
});

test('a private shelf reserves space for the title on each row', () => {
  expect(grid(1, 20, 9.2, 0.88)).toEqual({ columns: 1, scale: 0.88, rows: 1, count: 1 });
  expect(grid(5, 20, 9.2, 0.88).rows).toBe(1);
  const result = grid(20, 20, 9.2, 0.88);
  expect(result.columns * result.scale * 4.52).toBeLessThanOrEqual(20);
  expect(result.rows * result.scale * 5.18).toBeLessThanOrEqual(9.2);
  expect(result.columns * result.rows).toBeGreaterThanOrEqual(20);
});
