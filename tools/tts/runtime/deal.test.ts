import { afterEach, expect, test, vi } from 'vite-plus/test';

import { start } from './deal';

type Request = Parameters<typeof start>[0];

afterEach(() => {
  vi.unstubAllGlobals();
});

function setup(kind: Request['kind'], count: number) {
  const red = { getHandCount: () => 1 };
  vi.stubGlobal('Player', { White: { getHandCount: () => 1 }, Red: red });
  const deal = vi.fn<GObject['deal']>();
  const pile: Partial<GObject> = {
    getZones: () => [],
    isDestroyed: () => false,
    is_face_down: true,
    getLock: () => false,
    getQuantity: () => count,
    deal,
  };
  const cards = { held: {}, count, piles: [pile as GObject] };
  const request: Request = {
    kind,
    role: kind === 'traitors' ? 'dz:traitors' : 'dz:supply:' + (kind === 'skills' ? 'leaderSkills' : kind),
    opening: {
      count: 2,
      players: [
        { seat: 1, count: 2 },
        { seat: 2, count: 1 },
      ],
    },
    seats: ['White', 'Red'],
    dealt: {},
    cards,
    stack: vi.fn(() => cards.piles[0]),
    count: () => count,
    home: vi.fn(),
    rescan: vi.fn(),
    done: vi.fn(),
  };
  return { request, red, deal };
}

test.each([
  ['traitors', 'traitor'],
  ['treachery', 'Treachery'],
  ['fate', 'Fate'],
] as const)('the warning for a single %s card offers a manual deal', (kind, name) => {
  const { request, deal } = setup(kind, 1);
  start(request);
  expect(request.done).toHaveBeenCalledExactlyOnceWith(`The ${name} deck has 1 card. Deal by hand or skip this deck.`);
  expect(request.stack).not.toHaveBeenCalled();
  expect(deal).not.toHaveBeenCalled();
});

test('a saved seat outside the current table stops the deal before stacking', () => {
  const { request } = setup('traitors', 4);
  request.opening.players[1].seat = 3;
  start(request);
  expect(request.done).toHaveBeenCalledExactlyOnceWith('A player has no hand zone.');
  expect(request.stack).not.toHaveBeenCalled();
  expect(request.dealt).toEqual({});
});

test('a missing hand or too few cards in separate packs stops the whole deal before stacking', () => {
  const { request, red, deal } = setup('traitors', 4);
  request.cards.piles = [1, 2].map(() => ({ ...request.cards.piles[0], getQuantity: () => 2 }));
  red.getHandCount = () => 0;
  start(request);
  expect(request.done).toHaveBeenCalledExactlyOnceWith('A player has no hand zone.');
  red.getHandCount = () => 1;
  request.opening.count = 3;
  start(request);
  expect(request.done).toHaveBeenLastCalledWith('There are too few cards. Check the deck and finish by hand.');
  expect(request.stack).not.toHaveBeenCalled();
  expect(deal).not.toHaveBeenCalled();
  expect(request.dealt).toEqual({});
});

test('a failed native transfer clears only its reservation and leaves the first seat untouched', () => {
  const { request, deal } = setup('treachery', 2);
  request.dealt['1'] = 2;
  deal.mockImplementation(() => {
    expect(request.dealt).toEqual({ 1: 2, 2: 1 });
    return false;
  });
  start(request);
  expect(deal).toHaveBeenCalledExactlyOnceWith(1, 'Red');
  expect(request.dealt['1']).toBe(2);
  expect(Object.keys(request.dealt)).toEqual(['1']);
  expect(request.done).toHaveBeenCalledExactlyOnceWith(
    'The hand transfer failed. Check the deck before dealing again.'
  );
});
