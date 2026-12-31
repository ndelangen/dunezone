import { expect, test, vi } from 'vite-plus/test';

import { traitors } from './openingState';
import type { Opening } from './openingState';
import { order, prepare, stepOf } from './openingSteps';
import type { Kit, Preparation } from './openingSteps';
import { role as treachery } from './treachery';

function preparation(): Preparation {
  return {
    rules: { traitorsPerPlayer: 3, priority: 10, symbols: { traitors: 'traitor', forces: 'troops', storm: 'storm' } },
    pieces: {
      cardFaces: (_, sheet) => [sheet?.FaceURL, sheet?.BackURL] as LuaMultiReturn<[string?, string?]>,
    },
    cards: { prepare: vi.fn(), centralize: vi.fn() },
  };
}

function kit(): Kit {
  return { seat: 2, variant: { name: '[Fremen]' }, definition: { data: { leaders: [], rules: {} } } };
}

const Transform = { posX: 0, posY: 0, posZ: 0, rotX: 0, rotY: 0, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1 };

function card(back: string): GObjectData {
  return { Name: 'CardCustom', Transform, CustomDeck: { '101': { BackURL: back } } };
}

test('mark every card before saving the original deck, and keep a zero-card starting hand', () => {
  const services = preparation();
  const faction = kit();
  faction.definition.data.leaders = [{}, {}];
  faction.definition.data.rules.treacheryCount = 0;
  const cards = [card('back'), card('back')];
  const plan = [
    { Name: 'Deck', Transform, GMNotes: traitors, ContainedObjects: cards },
    { ...card('other'), GMNotes: treachery },
  ];
  services.cards.prepare = () => {
    expect(cards.map((entry) => entry.GMNotes)).toEqual([traitors, traitors]);
  };
  const issues: string[] = [];
  const opening = prepare(services, [faction], plan, issues);
  expect(opening).toMatchObject({ players: [{ seat: 2, count: 0 }], count: 3, traitors: 2, treachery: 1 });
  expect(opening.steps.map(({ kind }) => kind)).toEqual(['traitors', 'forces', 'storm']);
  expect(issues).toEqual([]);
});

test.each([
  [['a', 'b'], 'The traitor cards have different backs. Deal them by hand.'],
  [['a'], 'The traitor deck is incomplete. Deal by hand.'],
] as const)('a manual deal keeps the original cards with backs %j', (backs, message) => {
  const faction = kit();
  faction.definition.data.leaders = [{}, {}];
  const plan = backs.map((back) => ({ ...card(back), GMNotes: traitors }));
  const issues: string[] = [];
  const opening = prepare(preparation(), [faction], plan, issues);
  expect(opening.manualTraitors).toBe(true);
  expect(stepOf(opening)).toMatchObject({ title: 'Choose traitors', text: 'Choose traitors by hand.' });
  expect(issues).toEqual([message]);
});

test('a missing traitor deck keeps the two instruction groups separate during ordering', () => {
  const faction = kit();
  const declaration = { id: 'same', label: '<Read>', symbol: 'original', allPlayersMustBeReady: true };
  faction.definition.data.extraPhases = [
    { ...declaration, before: 'storm' },
    { ...declaration, before: 'traitors', type: 'prediction', priority: 0 },
    { ...declaration, before: 'forces', instructions: '[Place]\n<one>' },
  ];
  const opening = prepare(preparation(), [faction], [], []);
  const sort = vi.fn(() => {
    expect(opening.steps.map(({ kind }) => kind)).toEqual([
      'prediction',
      'emptyTraitors',
      'instruction',
      'forces',
      'storm',
    ]);
  });
  const play = { opening, count: 3, storm: 0, inlays: [{ seat: 2, emblemObj: 'public' }] };
  order(play, sort);
  expect(sort).toHaveBeenCalledExactlyOnceWith(opening.steps, 0, 3);
  expect(opening.steps[0]).toMatchObject({
    order: 2,
    priority: 0,
    ready: false,
    symbol: 'public',
    text: 'Fremen   /   Read',
  });
  expect(opening.steps[1]).toMatchObject({ order: 3, priority: 10, ready: true, text: 'Fremen   /   Place\none' });
  play.inlays[0].emblemObj = 'reloaded';
  order(play, sort);
  expect(sort).toHaveBeenCalledOnce();
  expect(opening.steps[0].symbol).toEqual('reloaded');
});

test('Fate alone still needs the starting hand step', () => {
  const services = preparation();
  services.cards.prepare = (opening) => {
    opening.fate = true;
  };
  const opening = prepare(services, [kit()], [], []);
  order({ opening, count: 2 }, vi.fn());
  expect(stepOf(opening)).toMatchObject({ kind: 'treachery', text: 'Deal one Fate card per faction. ' });
});

function oldSave(index: number) {
  const opening: Opening = {
    players: [
      { seat: 2, count: 1 },
      { seat: 4, count: 0 },
    ],
    steps: [
      { kind: 'traitors', ready: true },
      { kind: 'returns' },
      { kind: 'instruction', before: 'forces' },
      { kind: 'forces' },
      { kind: 'treachery' },
      { kind: 'storm', title: 'Roll', text: 'Roll' },
    ],
    index,
    count: 3,
    traitors: 6,
    treachery: 2,
  };
  return { opening, turns: { step: `setup:${index}`, done: [2] }, count: 4 };
}

test('reloading during returns credits each seat and restores its vote on the combined step', () => {
  const play = oldSave(2);
  order(play, vi.fn());
  const { opening, turns } = play;
  expect(opening.dealt).toEqual({ traitors: { '2': 3, '4': 3 }, treachery: {} });
  expect(opening.steps.map(({ kind }) => kind)).toEqual(['traitors', 'treachery', 'instruction', 'forces', 'storm']);
  expect(stepOf(opening)?.ready).toBeUndefined();
  expect(opening.index).toBe(1);
  expect(turns).toEqual({ step: 'setup:1', done: [2] });
});

test.each([3, 4, 5, 6, 7])(
  'an older save at step %i resumes placement or later without replaying the deal',
  (index) => {
    const play = oldSave(index);
    const current = stepOf(play.opening);
    order(play, vi.fn());
    expect(stepOf(play.opening)).toBe(current);
    expect(play.opening.steps.map(({ kind }) => kind)).toEqual([
      'traitors',
      'instruction',
      'forces',
      'treachery',
      'storm',
    ]);
    expect(play.opening.steps[4].title).toEqual('Place the storm');
    expect(play.turns).toEqual({ step: `setup:${index - 1}`, done: [2] });
    expect(play.opening.index).toBe(index - 1);
  }
);
