import { afterEach, expect, test, vi } from 'vite-plus/test';

import { cover } from './caseCover';
import { createExtras } from './extras';
import { fate, skills, traitors } from './openingState';

afterEach(() => {
  vi.unstubAllGlobals();
});

function catalogue() {
  vi.stubGlobal('$multi', (...values: unknown[]) => values);
  return createExtras(
    { find: () => undefined, withdraw: vi.fn() },
    {
      cardFaces: (_card, sheet) => [sheet?.FaceURL] as LuaMultiReturn<[string?]>,
      jpgPath: (url) => [url ?? '', ''] as LuaMultiReturn<[string, string]>,
    }
  );
}

function card(GMNotes?: string): GObjectData {
  return {
    Name: 'CardCustom',
    Transform: { posX: 0, posY: 0, posZ: 0, rotX: 0, rotY: 0, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1 },
    GMNotes,
  };
}

function deck(...cards: GObjectData[]): GObjectData {
  return { ...card(), Name: 'Deck', ContainedObjects: cards };
}

test('a custom deck needs a complete list of skill cards and gets packed once per asset', () => {
  const { collect } = catalogue();
  const shared: GObjectData[] = [];
  const asset = { type: 'deck', slug: 'mentats', id: 'one' };
  const member = { asset: { type: 'card-leaderability' } };
  const supply = { asset, members: [member, member] };
  const pile = deck(card(), card());
  expect(collect(shared, pile, supply, 'treachery')).toBe(false);
  expect(collect(shared, pile, { ...supply, membersTruncated: true }, 'custom')).toBe(false);
  expect(collect(shared, pile, { asset, members: [] }, 'custom')).toBe(false);
  expect(collect(shared, pile, { asset, members: [member, { asset }] }, 'custom')).toBe(false);
  expect(shared).toHaveLength(0);
  expect(collect(shared, pile, supply, 'custom')).toBe(true);
  expect(collect(shared, card(), { ...supply, asset: { ...asset, slug: 'alias' } }, 'custom')).toBe(true);
  expect(shared).toHaveLength(1);
  expect(pile.GMNotes).toBe(skills);
  expect(pile.ContainedObjects?.map((item) => item.GMNotes)).toEqual([skills, skills]);
});

test('legacy cards use their own artwork and infer an unidentified face only from a single sheet', () => {
  const { isSkill } = catalogue();
  const skill = { FaceURL: '/published/leader-skill-cards/a._3-b/card.jpg' };
  const other = { FaceURL: '/published/custom-cards/b/reverse.jpg' };
  const split = card('dz:supply:custom');
  const pile = deck(split);
  pile.CustomDeck = { '21': skill, '22': other };
  expect(isSkill(pile)).toBe(false);
  split.CardID = 2199;
  expect(isSkill(pile)).toBe(true);
  split.CustomDeck = { '21': other };
  expect(isSkill(pile)).toBe(false);
  split.CardID = undefined;
  split.CustomDeck = { '21': skill };
  expect(isSkill(split)).toBe(true);
  split.GMNotes = 'dz:supply:treachery';
  expect(isSkill(split)).toBe(false);
});

test('only the final cover is ignored inside Search, even on a stack with a skill label', () => {
  const { matches, isSkill } = catalogue();
  const pile = deck(card(skills), card(cover));
  expect(isSkill(pile)).toBe(false);
  expect(matches(pile, skills)).toBe(true);
  pile.GMNotes = skills;
  pile.ContainedObjects?.push(card(skills));
  expect(matches(pile, skills)).toBe(false);
  expect(isSkill(deck(), true)).toBe(false);
});

test('only a complete setup pile receives its public name when stored', () => {
  const { deposit } = catalogue();
  expect(deposit(card(fate))).toEqual([true, fate, 'Fate']);
  expect(deposit(deck(card(traitors), card(traitors)))).toEqual([true, traitors, 'Traitors']);
  expect(deposit(card(skills))).toEqual([true, skills, 'Leader Skills']);
  expect(deposit(deck(card(), card('other')))).toEqual([true]);
  expect(deposit(deck(card(), card(skills)))).toEqual([false]);
  expect(deposit(deck(card(fate), card(traitors)))).toEqual([false]);
});
