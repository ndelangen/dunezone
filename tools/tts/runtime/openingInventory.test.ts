import { afterEach, expect, test, vi } from 'vite-plus/test';

import { createInventory } from './openingInventory';

afterEach(() => {
  vi.unstubAllGlobals();
});

const traitors = 'dz:traitors';
const skills = 'dz:supply:leaderSkills';

function card(guid: string, zones: readonly ReturnType<typeof shield>[] = []) {
  return {
    type: 'Card',
    getGUID: () => guid,
    isDestroyed: () => false,
    getGMNotes: () => traitors,
    getZones: () => zones,
  };
}

function shield(color: string, reverse = false) {
  return {
    type: 'FogOfWarTrigger',
    getData: () => ({ FogColor: color, FogReverseHiding: reverse }),
  };
}

test('a stack seen in two hands and a shield counts once for the first hand', () => {
  const stack = {
    ...card('stack', [shield('Blue')]),
    type: 'Deck',
    getObjects: () => [{ gm_notes: traitors }, { gm_notes: skills }, { gm_notes: traitors }],
  };
  const other = { ...card('other'), getGMNotes: () => skills };
  vi.stubGlobal('Player', {
    White: { getHandCount: () => 1, getHandObjects: () => [other, stack] },
    Red: { getHandCount: () => 1, getHandObjects: () => [stack] },
  });
  vi.stubGlobal('getObjects', () => [stack, other]);
  const inventory = createInventory(
    () => false,
    () => undefined
  );
  expect(inventory.hands(traitors).privateIds).toEqual({ other: true, stack: true });
  expect(inventory.kept()).toEqual({ White: 2 });
});

test('a withdrawal belongs to its original hand until the card lands behind a shield', () => {
  let moving = true;
  vi.stubGlobal('Player', {});
  vi.stubGlobal('getObjects', () => [
    card('moving', [shield('Blue')]),
    card('kept', [shield('Red', true), shield('Grey'), shield('Black'), shield('Mint')]),
    card('public'),
  ]);
  const inventory = createInventory(
    () => false,
    (piece) => (moving && piece.getGUID() === 'moving' ? 'Pine' : undefined)
  );
  expect(inventory.kept()).toEqual({ Pine: 1, Mint: 1 });
  moving = false;
  expect(inventory.kept()).toEqual({ Blue: 1, Mint: 1 });
});

test('a mixed deck flags a skill once and a destroyed deck contributes nothing', () => {
  const mixed = {
    ...card('mixed'),
    type: 'Deck',
    getData: () => ({ ContainedObjects: [{ GMNotes: traitors }, { GMNotes: skills }, { GMNotes: skills }] }),
  };
  const deck = {
    ...card('skills'),
    type: 'Deck',
    getData: () => ({ GMNotes: skills }),
    getQuantity: () => 4,
  };
  vi.stubGlobal('Player', {
    White: { getHandCount: () => 1, getHandObjects: () => [mixed] },
    Red: { getHandCount: () => 1, getHandObjects: () => [deck, { ...card('gone'), isDestroyed: () => true }] },
  });
  const inventory = createInventory(
    (data) => data.GMNotes === skills,
    () => undefined
  );
  expect(inventory.hands(skills).held).toEqual({ White: 1, Red: 4 });
});
