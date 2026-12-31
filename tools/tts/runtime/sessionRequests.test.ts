import { afterEach, expect, test, vi } from 'vite-plus/test';

import { hasArtwork } from './draftSearch';
import { api, createFiles, site } from './files';
import { createPrints } from './prints';
import type { SetupSession } from './sessionCatalogue';
import { createPageReader } from './sessionRequests';

afterEach(() => vi.unstubAllGlobals());

const base = api + 'rulesets/r.json?files=';
const card = (name: string) => '/published/cards/' + name + '/card.jpg';
const file = (hex: string) => '/published/files/' + hex.repeat(64) + '.jpg';

function reader() {
  const session: SetupSession = { state: { stage: 'welcome' }, seats: [] };
  const files = createFiles({});
  const get = createPageReader(files, { hasArtwork, artworkLoaded: vi.fn() }, session, (read) => read());
  const requests: string[] = [];
  const replies: ((data: object, code?: number) => void)[] = [];
  vi.stubGlobal('JSON', { decode: JSON.parse, parse: JSON.parse, stringify: JSON.stringify });
  vi.stubGlobal('WebRequest', {
    get(url: string, receive: (response: Pick<WebRequest, 'response_code' | 'text'>) => void) {
      requests.push(url);
      replies.push((data, code = 200) => receive({ text: JSON.stringify(data), response_code: code }));
    },
  });
  const done = vi.fn();
  get('rulesets/r', done);
  return { session, requests, replies, done, image: createPrints(files).image };
}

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
