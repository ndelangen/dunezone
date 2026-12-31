import { expect, test, vi } from 'vite-plus/test';

import { cover, prepare, size } from './caseCover';
import { createSharedCase } from './sharedCase';

function saved(Name: string, fields: Partial<GObjectData> = {}): GObjectData {
  return {
    Name,
    Transform: { posX: 0, posY: 0, posZ: 0, rotX: 0, rotY: 0, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1 },
    ...fields,
  };
}

function sharedCase() {
  let index = 32;
  const nextDeckId = vi.fn(() => ++index);
  const bag = createSharedCase({
    vats: { inner: 18, decksRadius: 18.795, decksAngle: 0, revivalHeight: 0.016, pose: vi.fn() },
    model: (_profile, _path, _radius, contents) => saved('Custom_Model_Bag', { ContainedObjects: contents }),
    nextDeckId,
    reserveSheets: vi.fn(),
    onlyFor: vi.fn(),
  });
  return { bag, nextDeckId };
}

test('a single card keeps its own sheet while Search sees a deck of two', () => {
  const { bag, nextDeckId } = sharedCase();
  const card = saved('CardCustom', {
    CardID: 1229,
    Nickname: 'Expansion',
    GMNotes: 'dz:supply:custom',
    CustomDeck: { '12': { FaceURL: 'front', BackURL: 'back' } },
  });
  const contents = [card];
  const data = bag.case(contents);
  const [deck] = contents;
  expect(deck).toMatchObject({
    Name: 'Deck',
    Nickname: 'Expansion',
    GMNotes: card.GMNotes,
    Transform: { rotZ: 180 },
    DeckIDs: [1229, 3300],
    CustomDeck: { '33': { FaceURL: 'back', BackURL: 'back' } },
  });
  expect(deck.ContainedObjects?.[0]).toBe(card);
  expect(card.CustomDeck).toEqual({ '12': { FaceURL: 'front', BackURL: 'back' } });
  expect(size(card)).toBe(1);
  expect(size(deck)).toBe(1);
  expect(prepare(data, nextDeckId)).toBe(false);
  expect(nextDeckId).toHaveBeenCalledOnce();
});

test('the last card selects the back from its parent when its own sheet has no back', () => {
  const { bag } = sharedCase();
  const first = saved('Card', { CardID: 700 });
  const last = saved('Card', { CardID: 801, CustomDeck: { '8': { BackURL: '' } } });
  const deck = saved('DeckCustom', {
    CustomDeck: { '7': { BackURL: 'first' }, '8': { BackURL: 'last' } },
    DeckIDs: [700, 801],
    ContainedObjects: [first, last],
  });
  const token = saved('Custom_Token');
  const unprinted = saved('Card');
  const contents = [deck, token, unprinted];
  bag.case(contents);
  expect(contents).toEqual([deck, token, unprinted]);
  expect(deck.DeckIDs).toEqual([700, 801, 3300]);
  expect(deck.ContainedObjects).toEqual([first, last, expect.objectContaining({ GMNotes: cover })]);
  expect(deck.CustomDeck?.['33']).toMatchObject({ FaceURL: 'last', BackURL: 'last' });
  expect(size(deck)).toBe(2);
  expect(size(saved('Deck', { ContainedObjects: [] }))).toBe(0);
  expect(size(saved('Deck', { ContainedObjects: [saved('Card', { GMNotes: cover }), first] }))).toBe(2);
});

test('queued rulebooks join the existing case in order before its model loads', () => {
  const { bag } = sharedCase();
  const token = saved('Custom_Token');
  const contents = [token];
  const queue = [saved('Bag'), bag.case(contents)];
  const copies = ['guide', 'notes'].map((PDFUrl) => ({
    ...saved('Custom_PDF'),
    GMNotes: 'dz:book',
    CustomPDF: { PDFUrl },
  }));
  const packed = {};
  bag.books(queue, copies, true, packed);
  expect(queue).toHaveLength(2);
  expect(contents).toEqual([token, ...copies]);
  expect(packed).toEqual({ guide: true, notes: true });
});
