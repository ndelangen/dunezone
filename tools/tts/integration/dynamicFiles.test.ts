/* Ported from test-dynamic-files.py: different publications sharing the same stored file. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { finishSetup } from './battle';
import type { Data } from './fakeTable';
import { tableObject } from './fixtures';
import { createTestSession, responses } from './session';
import type { TestSession } from './session';

const SITE = 'https://dune.zone';
const API = '/api/tts/v1/';
const [FIRST, SECOND] = ['a'.repeat(32), 'b'.repeat(32)];

const file = (letter: string, extension = 'jpg') => `/published/files/${letter.repeat(64)}.${extension}`;

let s: TestSession;
let data: Data;

beforeEach(() => {
  data = responses();
  s = createTestSession(data, {
    fetch: (key) => {
      if (!(key in data)) {
        throw new Error(`No fixture answers ${key}`);
      }
      return structuredClone(data[key]);
    },
  });
});

afterEach(() => {
  s.uninstall();
});

const modules = () => s.modules();
const swap = (extra: Data = {}) => {
  const picks = [FIRST, SECOND].map((id, i) => ({ id, seat: i + 1, ready: true }));
  return JSON.stringify({ stage: 'swap', count: 2, rule: 'kiss', picks, ...extra });
};

/* A stand-in object whose UI records the assets it is given. */
function recorder() {
  const seen: { assets: Data[] } = { assets: [] };
  return [
    {
      UI: {
        setXml: (_xml: string, assets: Data[]) => {
          seen.assets = assets;
        },
      },
    } as unknown as GObject,
    seen,
  ] as const;
}

test('a failed extra page keeps the catalogue and its first file map', () => {
  const cover = '/user-images/' + 'a'.repeat(64) + '.jpg';
  const catalogue = data.catalogue;
  catalogue.rulesets[0].cover = cover;
  Object.assign(catalogue, { files: { [cover]: file('b') }, nextFilePage: 2 });
  const requests: string[] = [];
  s.game.WebRequest.get = (path: string, done: (response: Data) => void) => {
    requests.push(path);
    done(requests.length === 1 ? { response_code: 200, text: JSON.stringify(catalogue) } : { response_code: 503 });
  };
  s.load();
  expect(requests).toEqual(['1', '2'].map((page) => SITE + API + 'catalogue.json?files=' + page));
  const book = s.find('dz:welcome:book:1');
  expect(book.data.ChildObjects[0].CustomMesh.DiffuseURL).toBe(SITE + file('b'));
});

test('a cover uses an original or repaired file and rejects bad addresses', () => {
  const covers = ['1', '2', '3', '4', '5'].map((digit) => '/user-images/' + digit.repeat(64) + '.jpg');
  const rows = covers.map((cover, i) => ({ id: String(i), slug: `rule-${i}`, name: `Rule ${i}`, ready: true, cover }));
  const targets = [
    covers[0],
    file('a'),
    file('b', 'obj'),
    'https://elsewhere.test/cover.jpg',
    '/published/files/a.jpg',
  ];
  Object.assign(data.catalogue, {
    rulesets: rows,
    files: Object.fromEntries(covers.map((cover, i) => [cover, targets[i]])),
  });
  s.load();
  covers.forEach((path, i) => {
    const cover = s.find(`dz:welcome:book:${i + 1}`).data.ChildObjects[0];
    const expected = i < 2 ? targets[i] : path.replace('/user-images/', API + 'covers/');
    expect(cover.CustomMesh.DiffuseURL, path).toBe(SITE + expected);
  });
});

test('a preview uses the rounded version even when the flat file is cached', () => {
  const prediction = '/published/cards/test/prediction.jpg?v=two';
  const token = '/published/faction-tokens/Amber/token.jpg?v=rev.jpg';
  const shading = 'skins/' + '1'.repeat(64) + '.gf9.png';
  data.catalogue.files = {
    [prediction]: file('a'),
    [token]: file('b'),
    [API + shading]: file('c', 'png'),
    [API + 'images/cards/test/prediction.png?v=two&shape=plan']: file('d', 'png'),
    [API + 'images/faction-tokens/Amber/token.png?v=rev.jpg&shape=plan']: file('e', 'png'),
  };
  s.load();
  expect(modules().Pieces.skin({ shading })).toBe(SITE + file('c', 'png'));
  const [card, seen] = recorder();
  modules().PredictionView.peek(card, [{ token, name: 'Amber', owner: 'White' }], {
    owner: 'White',
    turn: 1,
    front: prediction,
  });
  const urls = Object.fromEntries(seen.assets.map((entry) => [entry.name, entry.url]));
  expect(urls.predictionBase).toBe(SITE + file('d', 'png'));
  expect(urls.token1).toBe(SITE + file('e', 'png'));
});

function addFactionFiles() {
  const faction = data['factions/' + FIRST];
  Object.assign(faction.data, { extraPhases: [], leaders: ['A', 'B'].map((name) => ({ memberId: name, name })) });
  const leaders = ['A', 'B'].map((name) => ({ memberId: name, front: `/published/leaders/a/${name}.jpg?v=one` }));
  faction.leaders = leaders;
  const troops = faction.troops[0].front;
  faction.files = {
    [leaders[0].front]: file('a'),
    [leaders[1].front]: file('a'),
    [faction.token]: file('b'),
    [troops]: file('c'),
    [API + 'images/faction-tokens/Amber/token.png?shape=plan']: file('d', 'png'),
    [API + 'images/faction-troops/v/t.png?shape=plan']: file('e', 'png'),
    [API + 'shield.obj']: file('d', 'obj'),
    [API + 'shield-foot.obj']: file('e', 'obj'),
    [API + 'shields/' + FIRST + '.png?v=' + faction.shieldRevision]: file('f', 'png'),
  };
}

function addTreacheryFiles() {
  const deck = data['assets/deck/treachery'];
  const faces = ['1', '2'].map((key) => `/published/cards/${key}/card.jpg?v=two`);
  deck.members = faces.map((front, i) => ({
    front,
    count: 1,
    asset: { type: 'card-treachery', data: { battlePriority: i + 1 } },
  }));
  deck.files = { [faces[0]]: file('1'), [faces[1]]: file('1'), [deck.back]: file('2') };
  return faces;
}

test('dials, leader slots and redeals survive a reload without catalogue access', () => {
  addFactionFiles();
  const faces = addTreacheryFiles();
  data['boards/plain'].files = { [API + 'boards/b/0-skin.obj']: file('c', 'obj') };
  data['rulesets/r'].files = { [API + 'images/custom-board-skins/x/skin.png?v=one']: file('b', 'png') };
  s.load(swap({ skin: 'custom' }));
  s.flip(s.find('dz:swap:start'));
  finishSetup(s);
  const hill = s.find('dz:terrain:1').data.CustomMesh;
  expect(hill.MeshURL).toBe(SITE + file('c', 'obj'));
  expect(hill.DiffuseURL).toBe(SITE + file('b', 'png'));
  const shield = s.find('dz:shield:1').data.CustomMesh;
  expect(shield.MeshURL).toBe(SITE + file('d', 'obj'));
  expect(shield.ColliderURL).toBe(SITE + file('e', 'obj'));
  expect(shield.DiffuseURL).toBe(SITE + file('f', 'png'));

  const saved = s.save();
  for (const key of Object.keys(data)) {
    delete data[key];
  }
  s.load(saved);
  ['A', 'B'].forEach((name, i) => {
    const leader = s.find(name);
    expect(leader.data.CustomImage.ImageURL).toBe(SITE + file('a'));
    expect(modules().Leaders.slotFor(tableObject(leader))?.index).toBe(i + 1);
  });
  const crest = s.find('dz:faction:1');
  expect(crest.data.CustomImage.ImageURL).toBe(SITE + file('b'));
  const [assets] = modules().BidCounts.assets({ 1: { faction: tableObject(crest) } });
  expect(assets[0].url).toBe(SITE + file('d', 'png'));
  const [wheel, dial] = recorder();
  const ink = modules().Plan.troop('White', 1, 0, 0);
  modules().Plan.paint(wheel, 'White', undefined, ink);
  expect(dial.assets[0].url).toBe(SITE + file('e', 'png'));

  /* A redeal from the saved source rebuilds the same cards. */
  const source = JSON.parse(saved).opening.treacherySource as { front: string; back: string }[];
  expect(source.map((card) => card.front)).toEqual(faces);
  const fresh = modules().Pieces.deck('Treachery', source);
  expect(fresh.DeckIDs![0]).not.toBe(fresh.DeckIDs![1]);
  for (const card of fresh.ContainedObjects!) {
    expect(Object.keys(card.CustomDeck!)).toEqual([String(Math.floor(card.CardID! / 100))]);
    const [sheet] = Object.values(card.CustomDeck!);
    expect(sheet.FaceURL).toBe(SITE + file('1'));
    expect(sheet.BackURL).toBe(SITE + file('2'));
    const [front] = modules().Pieces.cardFaces(card, sheet);
    const rank = modules().Pieces.battlePriority({ memo: card.Memo });
    expect(front).toContain(`/${rank}/card.jpg?v=two`);
  }
});

test.each([{}, 'stale'])('resaving an old table drops an unusable file map (%j)', (files) => {
  s.load(swap());
  s.flip(s.find('dz:swap:start'));
  finishSetup(s);
  const saved = s.state();
  expect(saved).toHaveProperty('map');
  s.load(JSON.stringify({ ...saved, files }));
  expect(s.state()).not.toHaveProperty('files');
});
