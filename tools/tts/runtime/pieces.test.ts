import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';

import { createFiles } from './files';
import { createPieces } from './pieces';
import { transform } from './prints';

const images = 'https://dune.zone/api/tts/v1/images/';
const back = '/published/cards/treachery/back.jpg';
const front = '/published/cards/a/card.jpg?v=two';
const supply = { asset: { type: 'deck', name: 'Treachery' }, front, back };
const treachery = { type: 'card-treachery', name: 'Lasgun' };

beforeEach(() => {
  vi.stubGlobal('$multi', (...values: unknown[]) => values);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

test.each([false, true])(
  'shuffled copies keep their sheet ID and hidden rank with shared artwork set to %s',
  (shared) => {
    const files = createFiles({});
    const other = '/published/cards/b/card.jpg?v=two';
    const unranked = '/published/cards/c/card.jpg?v=two';
    const file = '/published/files/' + 'a'.repeat(64) + '.jpg';
    if (shared) {
      files.include({ [front]: file, [other]: file, [unranked]: file });
    }
    const pieces = createPieces(files, () => 1);
    const deck = pieces.asset({
      ...supply,
      members: [
        { front, count: 2, asset: { ...treachery, data: { battlePriority: 1 } } },
        { front: other, count: 1, asset: { ...treachery, data: { battlePriority: 2 } } },
        { front: unranked, count: 1, asset: treachery },
      ],
    });
    const cards = deck.ContainedObjects ?? [];
    expect(deck.DeckIDs).toEqual([10_100, 10_200, 10_300, 10_100]);
    expect(cards.map((card) => card.CardID)).toEqual(deck.DeckIDs);
    expect(pieces.sheetId()).toBe(103);
    for (const [index, card] of cards.entries()) {
      const rank = [1, 2, 3, 1][index];
      const sheet = card.CustomDeck?.[100 + rank];
      expect(sheet).toEqual(deck.CustomDeck?.[100 + rank]);
      const printed = images + 'cards/' + 'abc'.charAt(rank - 1) + '/card.jpg?v=two';
      expect(sheet?.FaceURL).toBe(shared ? 'https://dune.zone' + file : printed);
      expect(pieces.cardFaces(card, sheet)).toEqual([printed, images + 'cards/treachery/back.jpg']);
      expect(pieces.battlePriority({ memo: card.Memo })).toBe(rank);
      expect(card.GMNotes).toBe('dz:treachery');
      expect(card.Nickname).toBeUndefined();
      expect(card.Description).toBeUndefined();
    }
  }
);

test('a case shows the first tile or card back and leaves empty cases unprinted', () => {
  const mesh = 'b'.repeat(64) + '.obj';
  const files = createFiles({
    '/obj/cases/reserve.obj': mesh,
    '/obj/cases/spice.obj': mesh,
    '/obj/cases/collider.obj': mesh,
  });
  const pieces = createPieces(files, () => 1);
  const card = pieces.asset({ front, back, asset: treachery });
  const spice = pieces.spice(front);
  expect(pieces.bag('Cards', [card, spice]).CustomMesh?.DiffuseURL).toBe(images + 'cards/treachery/back.jpg');
  expect(pieces.bag('Spice', [spice, card]).CustomMesh?.DiffuseURL).toBe(spice.CustomImage.ImageURL);
  expect(pieces.bag('Empty', []).CustomMesh?.DiffuseURL).toBeUndefined();
});

test('a one-card supply starts face down and only its memo sets battle priority', () => {
  const pieces = createPieces(createFiles({}), () => 1);
  const card = pieces.asset({
    ...supply,
    members: [{ front, count: 1, asset: { ...treachery, data: { battlePriority: 2 } } }],
  });
  expect(card).toMatchObject({ Name: 'CardCustom', Transform: { rotZ: 180 }, Memo: 'dz:battle:2' });
  expect(pieces.battlePriority({ memo: card.Memo })).toBe(2);
  const priority = pieces.asset({ front, back, asset: { ...treachery, data: { battlePriority: 2 } } });
  expect(priority.Nickname).toBeUndefined();
  expect(priority.Description).toBeUndefined();
  expect(pieces.battlePriority({ memo: priority.Memo })).toBe(2);
  const single = pieces.asset({ front, back, asset: treachery });
  expect(single.Transform.rotZ).toBe(0);
  expect(single.Nickname).toBeUndefined();
  expect(single.Memo).toBeUndefined();
  const named = { getName: vi.fn(() => treachery.name), memo: single.Memo };
  expect(pieces.battlePriority(named)).toBe(3);
  expect(pieces.battlePriority({ memo: 'custom' })).toBe(3);
  expect(named.getName).not.toHaveBeenCalled();
});

test('an incomplete print memo falls back to the sheet, or returns no faces without one', () => {
  const pieces = createPieces(createFiles({}), () => 1);
  const card = { Name: 'CardCustom', Transform: transform(1), Memo: 'dz:print:1\nfront\n' };
  expect(pieces.cardFaces(card, { FaceURL: 'face', BackURL: 'reverse' })).toEqual(['face', 'reverse']);
  expect(pieces.cardFaces(card)).toEqual([]);
});

test('sheet allocation resumes above nested attachments and queued pieces even without a saved counter', () => {
  const pieces = createPieces(createFiles({}), () => 1);
  const sheet = (id: number) => ({ Name: 'CardCustom', Transform: transform(1), CustomDeck: { [id]: {} } });
  const bag = {
    Name: 'Bag',
    Transform: transform(1),
    ContainedObjects: [{ ...sheet(254), ChildObjects: [sheet(847)] }],
  };
  vi.stubGlobal('getObjects', () => [{ type: 'Bag', getData: () => bag }]);
  pieces.resumeSheets([sheet(321)], [sheet(412)]);
  expect(pieces.nextDeckId()).toBe(848);
  pieces.resumeSheets([sheet(900)], [sheet(850)], 800);
  expect(pieces.nextDeckId()).toBe(901);
  pieces.resumeSheets([], [sheet(902)]);
  expect(pieces.nextDeckId()).toBe(903);
  pieces.resumeSheets([], [], 920);
  expect(pieces.nextDeckId()).toBe(921);
});

test('loose tiles use verified zero-based bag indices even when GUIDs are blank', () => {
  const pieces = createPieces(createFiles({}), () => 1);
  const tag = 'dz:spice';
  const tile = pieces.spice(front);
  const contents = [
    tile,
    { ...tile, Number: 2 },
    { ...tile, ContainedObjects: [tile] },
    { ...tile, GMNotes: 'other' },
    { ...tile, Name: 'CardCustom' },
    tile,
    tile,
  ];
  const bag = {
    getData: () => ({ Name: 'Bag', Transform: transform(1), ContainedObjects: contents }),
    getObjects: () =>
      [6, 5, 4, 3, 2, 1, 0, undefined].map((index) => ({
        index,
        guid: '',
        gm_notes: index === 5 ? 'other' : tag,
      })),
  } as unknown as GObject;
  expect(pieces.looseTiles(bag, tag)).toEqual([0, 6]);
});

test('board skin URLs change only the image extension and preserve dots in IDs and cache keys', () => {
  const pieces = createPieces(createFiles({}), () => 1);
  const url = pieces.printUrl('/published/custom-board-skins/a.b/skin.jpg?v=rev.jpg');
  expect(url).toBe(images + 'custom-board-skins/a.b/skin.png?v=rev.jpg');
  expect(pieces.jpgPath(url)).toEqual([images + 'custom-board-skins/a.b/skin.jpg', '?v=rev.jpg']);
  expect(pieces.rounded(images + 'cards/a/card.jpg?v=rev.jpg')).toBe(images + 'cards/a/card.png?v=rev.jpg&shape=plan');
});
