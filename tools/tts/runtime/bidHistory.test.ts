import { afterEach, expect, test, vi } from 'vite-plus/test';

import type { Auction, BidPlay, BidSlots } from './bidHistory';
import { names, observe, sync } from './bidHistory';

afterEach(() => {
  vi.unstubAllGlobals();
});

function table() {
  const auction: Auction = {};
  const play: BidPlay = { phaseStep: 3, auction };
  const chat: string[] = [];
  vi.stubGlobal('printToAll', (line: string) => chat.push(line));
  const card = { type: 'Card', is_face_down: true, getGUID: () => 'abc123', held_by_color: '' as PlayerColor | '' };
  const deck = { ...card, type: 'Deck', getGUID: () => 'df101a' };
  const slots: BidSlots = { conflicts: {} };
  function visit(object: typeof card, action = 'peek', player: PlayerColor | Pick<Player, 'color'> = 'White') {
    return observe(play, { object, player, action }, slots, ['White', 'Red']);
  }
  return { play, auction, chat, card, deck, slots, visit };
}

test('a card keeps its readers in first-peek order as it moves from the draw pile to a held lot', () => {
  const { play, auction, chat, card, slots, visit } = table();
  slots.treachery = card;
  expect(visit(card)).toBe(true);
  slots.treachery = undefined;
  auction.current = card.getGUID();
  card.held_by_color = 'Red';
  expect(visit(card, 'peek', 'Red')).toBe(true);
  expect(visit(card)).toBe(true);
  expect(names(play, card.getGUID())).toEqual([1, 2]);
  expect(chat).toEqual([
    'White peeked at the card in the treachery draw pile.',
    'Red peeked at the current lot.',
    'White peeked at the current lot.',
  ]);
  play.phaseStep = 4;
  expect(names(play, card.getGUID())).toEqual([]);
});

test('deck searches and underside peeks only identify the pile', () => {
  const { auction, chat, deck, slots, visit } = table();
  slots.waiting = deck;
  expect(visit(deck, 'search')).toBe(true);
  expect(visit(deck)).toBe(true);
  expect(chat).toEqual(['White searched the waiting pile.', 'White peeked under the waiting pile.']);
  expect(auction.peeks?.events).toEqual([
    { color: 'White', action: 'search', slot: 'waiting' },
    { color: 'White', action: 'peek', slot: 'waiting' },
  ]);
  expect(auction.peeks?.cards).toEqual({});
});

test('held piles keep their roles away from their wells for the current phase only', () => {
  const { play, auction, chat, deck, visit } = table();
  auction.order = { step: 3, waiting: { guid: 'df101a' }, treachery: { guid: 'df101b' } };
  deck.held_by_color = 'White';
  expect(visit(deck)).toBe(true);
  deck.getGUID = () => 'df101b';
  expect(visit(deck)).toBe(true);
  expect(visit(deck, 'search')).toBe(true);
  expect(chat).toEqual([
    'White peeked under the waiting pile.',
    'White peeked under the treachery draw pile.',
    'White searched the treachery draw pile.',
  ]);
  deck.held_by_color = '';
  expect(visit(deck)).toBe(false);
  deck.held_by_color = 'White';
  play.phaseStep = 4;
  expect(visit(deck)).toBe(false);
});

test('the public lot number must match both the card and the phase', () => {
  const { play, auction, chat, card, slots, visit } = table();
  slots.current = card;
  auction.lotStep = 3;
  auction.lotGuid = card.getGUID();
  auction.number = 4;
  expect(visit(card)).toBe(true);
  expect(auction.peeks?.events[0].number).toBe(4);
  auction.lotGuid = 'other';
  auction.number = 5;
  expect(visit(card)).toBe(true);
  auction.lotGuid = card.getGUID();
  play.phaseStep = 4;
  expect(visit(card)).toBe(true);
  expect(auction.peeks?.events[0].number).toBeUndefined();
  expect(chat).toEqual([
    'White peeked at lot 4.',
    'White peeked at the current lot.',
    'White peeked at the current lot.',
  ]);
});

test('ignore unrelated objects, ambiguous piles, card searches and face-up cards', () => {
  const { auction, chat, card, slots, visit } = table();
  expect(visit(card)).toBe(false);
  slots.current = card;
  slots.conflicts.current = true;
  expect(visit(card)).toBe(false);
  slots.conflicts.current = undefined;
  expect(visit(card, 'search')).toBe(false);
  card.is_face_down = false;
  expect(visit(card)).toBe(false);
  expect(chat).toEqual([]);
  expect(auction.peeks).toBeUndefined();
});

test('the public log strips TTS markup and gives spectators no faction seat', () => {
  const { play, chat, card, slots, visit } = table();
  play.tanks = [{ seat: 2, name: '[BÉNÉ]\n <Gesserit>' }];
  slots.current = card;
  visit(card, 'peek', { color: 'Red' });
  visit(card, 'peek', 'Grey');
  expect(chat).toEqual(['BÉNÉ Gesserit (Red) peeked at the current lot.', 'Grey peeked at the current lot.']);
  expect(names(play, card.getGUID())).toEqual([2]);
});

test('old saves keep earlier peeks before the first bid and resume counting new ones', () => {
  const { play, auction, card, slots, visit } = table();
  play.phaseStep = 0;
  slots.current = card;
  const bid = { lot: card.getGUID(), opener: 1, turn: 1 };
  visit(card);
  sync(play, bid, false, true);
  const entry = auction.history![0];
  expect(entry.events).toEqual([]);
  delete entry.peekAfter;
  visit(card, 'peek', 'Red');
  sync(play, bid, { kind: 'pass', seat: 1 });
  expect(entry.peeks).toEqual([1, 2]);
  expect(entry.peekAfter).toEqual([0, 1]);
});
