import { afterEach, expect, test, vi } from 'vite-plus/test';

import { hasArtwork } from './draftSearch';
import { api, createFiles, site } from './files';
import { createPrints } from './prints';
import type { SetupSession } from './sessionCatalogue';
import { createPageReader } from './sessionRequests';

afterEach(() => vi.unstubAllGlobals());

const base = api + 'assets/deck/r.json?files=';
const catalogueUrl = api + 'catalogue.json';
const card = (name: string) => '/published/cards/' + name + '/card.jpg';
const file = (hex: string) => '/published/files/' + hex.repeat(64) + '.jpg';

function reader(path = 'assets/deck/r', immediateFailure?: number) {
  const session: SetupSession = { state: { stage: 'welcome' }, seats: [] };
  const files = createFiles({});
  const get = createPageReader(files, { hasArtwork, artworkLoaded: vi.fn() }, session, (read) => read());
  const requests: string[] = [];
  const replies: ((data: object, code?: number, error?: boolean) => void)[] = [];
  vi.stubGlobal('JSON', { decode: JSON.parse, parse: JSON.parse, stringify: JSON.stringify });
  vi.stubGlobal('WebRequest', {
    get(url: string, receive: (response: Pick<WebRequest, 'response_code' | 'text' | 'is_error'>) => void) {
      requests.push(url);
      const reply = (data: object, code = 200, error = code === 0) =>
        receive({ text: JSON.stringify(data), response_code: code, is_error: error });
      replies.push(reply);
      if (requests.length === 1 && immediateFailure !== undefined) {
        reply({}, immediateFailure);
      }
      return { url };
    },
  });
  const done = vi.fn();
  const observe = vi.fn();
  get(path, done, undefined, observe);
  return { session, requests, replies, done, observe, image: createPrints(files).image };
}

test('a compact board restores separate outlines and the plain retry still accepts pairs', () => {
  const path = 'boards/test';
  const { requests, replies, done } = reader(path);
  expect(requests).toEqual([api + path + '.json?files=1&paths=csv']);
  const first = [
    [1, -0.5],
    [2, 0],
  ];
  const second = [
    [0, 1],
    [1, 0],
  ];
  const expected = {
    details: [{ boundaries: [first, second], band: { tracks: [first] }, inset: { tracks: [second] } }],
  };
  replies[0]({
    details: [
      { boundaries: ['1,-0.5,2,0', '0,1,1,0'], band: { tracks: ['1,-0.5,2,0'] }, inset: { tracks: ['0,1,1,0'] } },
    ],
  });
  expect(done).toHaveBeenCalledExactlyOnceWith(expected, 200);
  const retry = reader(path, 503);
  expect(retry.requests[1]).toBe(api + path + '.json');
  retry.replies[1](expected);
  expect(retry.done).toHaveBeenCalledExactlyOnceWith(expected, 200);
});

test.each(['1,2,3', '1,', ' ,3', 'no,1', '1e500,0'])('a bad path %s cannot install board files', (value) => {
  const { replies, done, image } = reader('boards/test');
  replies[0]({ details: [{ boundaries: [value] }], files: { [card('a')]: file('b') } });
  expect(done).toHaveBeenCalledExactlyOnceWith(undefined, 502);
  expect(image(card('a'))).toBe(api + 'images/cards/a/card.jpg');
});

test.each([0, 408, 503])('track the pending retry when the catalogue immediately returns %i', (code) => {
  const { requests, replies, done, observe } = reader('catalogue', code);
  const catalogue = { rulesets: [{ id: 'r', slug: 'kiss', name: 'KISS' }], phases: [] };
  expect(observe).toHaveBeenLastCalledWith({ url: catalogueUrl });
  expect(done).not.toHaveBeenCalled();
  replies[1](catalogue);
  expect(requests).toEqual([catalogueUrl + '?files=1', catalogueUrl]);
  expect(done).toHaveBeenCalledExactlyOnceWith(catalogue, 200);
});

test.each([
  { code: 404, urls: [catalogueUrl + '?files=1'] },
  { code: 502, urls: [catalogueUrl + '?files=1', catalogueUrl] },
])('stop after a missing catalogue or a failed retry with status $code', ({ code, urls }) => {
  const { requests, replies, done } = reader('catalogue');
  for (const index of urls.keys()) {
    replies[index]({}, code, true);
  }
  expect(requests).toEqual(urls);
  expect(done).toHaveBeenCalledExactlyOnceWith(undefined, code);
});

test.each([2, 33, 2.5, undefined])('keep the first publication and stop after page three for next page %s', (last) => {
  const { requests, replies, done, image } = reader();
  const first = { title: 'First', files: { [card('a')]: file('a') }, nextFilePage: 2 };
  replies[0](first);
  replies[1]({ title: 'Other', files: { [card('b')]: file('b') }, nextFilePage: 3 });
  replies[2]({ files: { [card('c')]: file('c') }, nextFilePage: last });
  expect(requests).toEqual([base + 1, base + 2, base + 3]);
  expect(done).toHaveBeenCalledExactlyOnceWith(first, 200);
  for (const id of ['a', 'b', 'c']) {
    expect(image(card(id))).toBe(site + file(id));
  }
});

test('empty setup tables become usable arrays after decoding', () => {
  const { replies, done } = reader('rulesets/test');
  const entry = { id: 'a', name: 'Amber', slug: 'amber' };
  const page = { ruleset: entry, factions: [entry], slots: {}, board: { asset: entry, skins: {} } };
  replies[0](page);
  expect(done).toHaveBeenCalledExactlyOnceWith({ ...page, slots: [], board: { asset: entry, skins: [] } }, 200);
});

test('a null artwork manifest leaves the next page unpinned', () => {
  const { requests, replies, done } = reader();
  const first = { files: null, fileSnapshot: null, draftReady: null, nextFilePage: 2 };
  replies[0](first);
  replies[1]({});
  expect(requests).toEqual([base + 1, base + 2]);
  expect(done).toHaveBeenCalledExactlyOnceWith(first, 200);
});

test.each(['same', 'changed', 'expired'])(
  'only accept artwork from the first snapshot when the second is %s',
  (scenario) => {
    const { requests, replies, done, image } = reader();
    const snapshot = '1'.repeat(64);
    const first = { title: 'First', fileSnapshot: snapshot, nextFilePage: 2 };
    const path = card(scenario);
    replies[0](first);
    replies[1](
      { files: { [path]: file('b') }, fileSnapshot: scenario === 'same' ? snapshot : '2'.repeat(64) },
      scenario === 'expired' ? 409 : 200
    );
    expect(requests).toEqual([base + 1, base + '2&snapshot=' + snapshot]);
    expect(done).toHaveBeenCalledExactlyOnceWith(first, 200);
    expect(image(path)).toBe(scenario === 'same' ? site + file('b') : api + 'images/cards/' + scenario + '/card.jpg');
  }
);

test('a late first response cannot replace the rules or image links on a new table', () => {
  const { session, requests, replies, done, image } = reader();
  session.state = { stage: 'welcome' };
  replies[0]({ files: { [card('a')]: file('a') }, nextFilePage: 2 });
  expect(requests).toEqual([base + 1]);
  expect(done).not.toHaveBeenCalled();
  expect(image(card('a'))).toBe(api + 'images/cards/a/card.jpg');
});
