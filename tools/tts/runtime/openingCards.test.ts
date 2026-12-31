import { afterEach, expect, test, vi } from 'vite-plus/test';

import { size } from './caseCover';
import { createOpeningCards } from './openingCards';
import { fate, skills, traitors } from './openingState';
import type { Opening } from './openingState';

const api = 'https://dune.zone/api/tts/v1/';
const images = api + 'images/cards/';
const back = images + 'original/back.jpg?v=b';
const transform = { posX: 0, posY: 0, posZ: 0, rotX: 0, rotY: 0, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1 };

afterEach(() => {
  vi.unstubAllGlobals();
});

function setup() {
  const s: Opening = {
    players: [
      { seat: 1, count: 0 },
      { seat: 2, count: 2 },
    ],
    steps: [{ kind: 'traitors' }, { kind: 'treachery' }, { kind: 'forces' }],
    index: 1,
    count: 4,
    traitors: 2,
    treachery: 0,
  };
  vi.stubGlobal('getObjects', () => []);
  const deck = vi.fn((): GObjectData => ({ Name: 'Deck', Transform: { ...transform } }));
  const cards = createOpeningCards({
    api,
    seats: () => ['White', 'Red'],
    station: vi.fn(),
    shared: { ensure: vi.fn(), shared: vi.fn(), size, store: vi.fn(), withdraw: vi.fn() },
    returns: { count: vi.fn(), restore: vi.fn(), leave: vi.fn(), inTransit: vi.fn() },
    extras: { titles: { [traitors]: 'Traitors' }, isSkill: vi.fn(), matches: (card, role) => card.GMNotes === role },
    pieces: {
      deck,
      cardFaces: (_card, sheet) => [sheet?.FaceURL, sheet?.BackURL] as LuaMultiReturn<[string?, string?]>,
      jpgPath: (url = '') => [url, ''] as LuaMultiReturn<[string, string]>,
      battlePriority: ({ memo }) => (memo === 'dz:battle:1' ? 1 : 3),
    },
  });
  return { s, cards, deck };
}

function pile(): GObjectData {
  return {
    Name: 'Deck',
    Transform: transform,
    GMNotes: traitors,
    CustomDeck: {
      1: { FaceURL: images + 'a/face.jpg', BackURL: back },
      2: { FaceURL: images + 'b/face.jpg', BackURL: back },
    },
    ContainedObjects: [
      { Name: 'CardCustom', Transform: transform, CardID: 200, GMNotes: traitors, GUID: 'secret', Memo: 'dz:battle:1' },
      { Name: 'CardCustom', Transform: transform, CardID: 100, GMNotes: traitors, GUID: 'hidden' },
    ],
  };
}

test('a reset keeps sorted print pairs and battle ranks without recording live card IDs', () => {
  const { s, cards, deck } = setup();
  const bag: GObjectData = {
    Name: 'Custom_Model_Bag',
    Transform: transform,
    Memo: 'dz:shared',
    ContainedObjects: [{ Name: 'CardCustom', Transform: transform, GMNotes: skills }],
  };
  const plan = [pile(), bag];
  cards.prepare(s, plan);
  const reverse = '/published/cards/original/back.jpg?v=b';
  expect(s.traitorSource).toStrictEqual([
    { front: '/published/cards/a/face.jpg', back: reverse },
    { front: '/published/cards/b/face.jpg', back: reverse, asset: { data: { battlePriority: 1 } } },
  ]);
  expect(cards.canReset(s)).toBe(true);
  cards.centralize(s, plan);
  expect(deck).toHaveBeenCalledExactlyOnceWith('Traitors', s.traitorSource);
  expect(plan).toMatchObject([bag, { GMNotes: traitors, Transform: { posX: -1.38, posZ: 4, rotZ: 180 } }]);
  expect(s.centralTraitors).toBe(true);
});

test('one unknown back leaves the original packs intact and disables reset', () => {
  const { s, cards, deck } = setup();
  const source = pile();
  source.CustomDeck = { ...source.CustomDeck, 1: { FaceURL: images + 'a/face.jpg', BackURL: 'local/back.jpg' } };
  const plan = [source];
  cards.prepare(s, plan);
  cards.centralize(s, plan);
  expect(s.traitorSource).toBeUndefined();
  expect(cards.canReset(s)).toBe(false);
  expect(deck).not.toHaveBeenCalled();
  expect(plan).toEqual([source]);
});

test('legacy saves infer completed deals by step and never fill gaps in an existing ledger', () => {
  const { s, cards } = setup();
  s.index = 3;
  cards.start({ opening: s, queue: [] });
  expect(s.dealt).toBeUndefined();
  cards.start({ opening: s });
  expect(s.dealt).toEqual({ traitors: { 1: 4, 2: 4 }, treachery: { 1: 0, 2: 2 }, skills: {}, fate: {} });
  s.dealt = { traitors: { 2: 3 }, treachery: {} };
  cards.start({ opening: s });
  expect(s.dealt).toEqual({ traitors: { 2: 3 }, treachery: {}, skills: {}, fate: {} });
});

test('an incomplete second deck blocks the combined reset', () => {
  const { s, cards } = setup();
  const print = { front: 'front', back: 'back' };
  s.index = 2;
  s.treachery = 1;
  s.treacherySource = [print];
  s.fate = true;
  s.fateCount = 2;
  s.fateSource = [print];
  expect(cards.canReset(s)).toBe(false);
  s.fateSource.push(print);
  expect(cards.canReset(s)).toBe(true);
  s.index = 3;
  expect(cards.canReset(s)).toBe(false);
});

test('the shared case cover is excluded from the saved Fate count', () => {
  const { s, cards } = setup();
  const card: GObjectData = { Name: 'CardCustom', Transform: transform, GMNotes: fate, CardID: 100 };
  cards.prepare(s, [
    {
      Name: 'Custom_Model_Bag',
      Transform: transform,
      Memo: 'dz:shared',
      ContainedObjects: [
        {
          Name: 'Deck',
          Transform: transform,
          GMNotes: fate,
          CustomDeck: { 1: { FaceURL: images + 'fate/face.jpg', BackURL: back } },
          ContainedObjects: [card, { ...card, GMNotes: 'dz:double-back' }],
        },
      ],
    },
  ]);
  expect(s.fateCount).toBe(1);
  expect(s.fateSource).toEqual([
    { front: '/published/cards/fate/face.jpg', back: '/published/cards/original/back.jpg?v=b' },
  ]);
});
