import { afterEach, expect, test, vi } from 'vite-plus/test';

import { hasArtwork } from './draftSearch';
import { api, createFiles, site } from './files';
import { createModels } from './pieceModels';
import { boardChoice, loadSkinPreview } from './sessionBoard';
import type { SetupState } from './sessionCatalogue';
import { createPageReader } from './sessionRequests';
import { validSetupResponse } from './setupResponse';
import { loadSkinLink, savedSkinLink, selectSkinLink, skinSlug } from './skinLink';

const slug = 'deep-desert';
const link = site + '/assets/skin/' + slug;
const path = 'custom-skins/arrakis/' + slug;
const skinFingerprint = 'a'.repeat(64);
const digest = 'b'.repeat(64);
const skin = { id: 'm'.repeat(32), name: 'Deep Desert', front: `/published/custom-board-skins/${digest}/skin.jpg` };
const key = `/api/tts/v1/images/custom-board-skins/${digest}/skin.png`;
const file = '/published/files/' + 'c'.repeat(64) + '.png';
const image = { skinFingerprint, skin, files: { [key]: file } };
const saved = { slug, skin, skinFingerprint };
const candidate = { ...saved, files: image.files, url: site + file };
const board = { id: 'b', slug: 'arrakis', name: 'Arrakis' };
const stock = { id: 'stock:fancy', shading: 'Fancy' };
const source = { asset: board, skins: [stock], skinFingerprint };
const ruleset = { id: 'k', name: 'KISS', slug: 'kiss' };

afterEach(() => vi.unstubAllGlobals());

test('only the skin slug is sent to the publisher', () => {
  expect(skinSlug('  ' + link + '/?from=profile#art  ')).toBe(slug);
  expect(skinSlug(link + '#link')).toBe(slug);
  expect(skinSlug(link)).toBe(slug);
});

test.each([
  'https://dune.zone.example.org/assets/skin/dawn',
  'https://dune.zone@other.example/assets/skin/dawn',
  'https://dune.zone/assets/skin/',
  'https://dune.zone/assets/skin/create',
  'https://dune.zone/assets/skin/../card',
  'https://dune.zone/assets/skin/a%2Fb',
  link + '//',
  link + '/edit',
  link + '-',
  link + '--1',
  link + 'a'.repeat(161),
])('rejects %s before making a request', (input) => {
  const get = vi.fn();
  const done = vi.fn();
  loadSkinLink(get, { skin: vi.fn() }, { boardSlug: board.slug, skinFingerprint, link: input }, done);
  expect(get).not.toHaveBeenCalled();
  expect(done).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('Paste'));
});

test.each([
  { skinFingerprint: 'bad' },
  { skin: { ...skin, id: 'stock:fancy' } },
  { skin: { ...skin, front: 'https://example.com/image.jpg' } },
  { skin: { ...skin, front: skin.front.replace(digest, 'abc') } },
  { skin: { ...skin, shading: 'skins/other.png' } },
  { files: {} },
  { files: { [key]: 'https://example.com/skin.png' } },
  { files: { [key]: file.replace('.png', '.jpg') } },
  { files: { [key]: file, '/other': file } },
  { nextFilePage: 2 },
])('rejects a bad skin response before registering any files %#', (bad) => {
  expect(validSetupResponse(path, { ...image, ...bad })).toBe(false);
});

function lookup(data = image, status = 200, headStatus = 200) {
  const files = createFiles({});
  const session = { state: {}, seats: [] };
  const get = createPageReader(files, { hasArtwork, artworkLoaded: vi.fn() }, session, (read) => read());
  const request = vi.fn((_url: string, receive: (result: Partial<WebRequest>) => void) =>
    receive({ response_code: status, text: JSON.stringify(data) })
  );
  const head = vi.fn((_url: string, receive: (result: Partial<WebRequest>) => void) =>
    receive({ response_code: headStatus })
  );
  vi.stubGlobal('JSON', { parse: JSON.parse, decode: JSON.parse, stringify: JSON.stringify });
  vi.stubGlobal('WebRequest', { get: request, head });
  const done = vi.fn();
  loadSkinLink(get, createModels(files), { boardSlug: board.slug, skinFingerprint, link: link + '?ignore=true' }, done);
  return { request, head, done, files };
}

test('a successful lookup checks the pinned PNG and saves just that file with the custom choice', () => {
  const { request, head, done, files } = lookup();
  expect(request).toHaveBeenCalledExactlyOnceWith(api + path + '.json?files=1', expect.any(Function));
  expect(head).toHaveBeenCalledExactlyOnceWith(site + file, expect.any(Function));
  expect(done).toHaveBeenCalledExactlyOnceWith(candidate);
  expect(files.dynamic).toEqual({});
  vi.stubGlobal('LuaMap', Map);
  const state: SetupState = {
    rules: { ruleset, slots: [], factions: [], board: source },
    preview: { source: board, ready: new LuaMap() },
  };
  boardChoice(state);
  expect(selectSkinLink(state, candidate)).toBe(true);
  files.include(candidate.files);
  expect(state.skin).toBe(skin);
  expect(state.skins).toEqual([stock, skin]);
  expect(source.skins).toEqual([stock]);
  loadSkinPreview(createModels(files), state.preview!, state.skin);
  expect(head).toHaveBeenCalledTimes(1);
  files.include({ '/unrelated': '/unrelated' });
  expect(savedSkinLink(state.customSkin, state.skin?.id, files.dynamic)).toEqual({
    customSkin: saved,
    files: image.files,
  });
  expect(savedSkinLink(state.customSkin, stock.id, files.dynamic)).toBeUndefined();
});

test('a missing skin and a failed PNG download report different problems', () => {
  const miss = lookup(image, 404);
  expect(miss.done).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('not found'));
  expect(miss.head).not.toHaveBeenCalled();
  expect(lookup(image, 200, 404).done).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('image'));
});

test('a changed board rejects the response and a previously valid selection', () => {
  const other = 'e'.repeat(64);
  const { done, head } = lookup({ ...image, skinFingerprint: other });
  expect(head).not.toHaveBeenCalled();
  expect(done).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('does not match'));
  const state: SetupState = { skinFingerprint: other, skin: stock };
  expect(selectSkinLink(state, candidate)).toBe(false);
  expect(state.skin).toBe(stock);

  /* The ruleset may still point at an earlier publication when the board loads. */
  vi.stubGlobal('LuaMap', Map);
  state.board = board;
  state.skinFingerprint = skinFingerprint;
  state.preview = { source: board, ready: new LuaMap(), model: { skinFingerprint: other } };
  expect(selectSkinLink(state, candidate)).toBe(false);
  expect(state.skin).toBe(stock);
  expect(state.preview.ready.has(skin)).toBe(false);
});

test('a borrowed map can recover the custom choice after an initial failure', () => {
  const state: SetupState = { failedExtra: { index: 1, restore: { skin: skin.id, extra: ruleset.slug } } };
  boardChoice(state, skin.id, saved);
  expect(state.customSkin).toEqual(saved);
  expect(state.skin).toBeUndefined();
  state.failedExtra = undefined;
  state.supplement = { ruleset, board: source, slots: [] };
  boardChoice(state, skin.id);
  expect(state.skin).toEqual(skin);
  expect(state.skins).toEqual([stock, skin]);
  const other = { ...candidate, skin: { ...skin, id: 'z'.repeat(32) } };
  expect(selectSkinLink(state, other)).toBe(true);
  expect(state.skins).toEqual([stock, other.skin]);
  expect(state.customSkin).not.toHaveProperty('url');
});

test('a saved link with a mismatched fingerprint or unsafe image never installs a choice', () => {
  const state: SetupState = { rules: { ruleset, board: source, slots: [], factions: [] } };
  boardChoice(state, skin.id, { ...saved, skinFingerprint: '0'.repeat(64) });
  expect(state.skin).toBeUndefined();
  boardChoice(state, skin.id, { ...saved, skin: { ...skin, front: '/published/cards/other/card.jpg' } });
  expect(state.skin).toBeUndefined();
  expect(state.skins).toEqual([stock]);
});
