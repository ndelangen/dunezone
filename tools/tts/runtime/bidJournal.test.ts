import { afterEach, expect, test, vi } from 'vite-plus/test';

import type { Auction, BidEvent } from './bidHistory';
import type { JournalPlay } from './bidJournal';
import { createBidJournal } from './bidJournal';
import { clear } from './prompt';

afterEach(() => {
  clear();
  vi.unstubAllGlobals();
});

function table() {
  let xml = '';
  const player = { steam_id: 'amber' };
  vi.stubGlobal('Player', { White: player, Red: {} });
  vi.stubGlobal('UI', {
    getXml: () => xml,
    setXml: (value: string) => {
      xml = value;
    },
  });
  const journal = createBidJournal({ participating: (color) => color === 'White' || color === 'Red' });
  const auction: Auction = { current: 'lot-guid', lotStep: 0 };
  const play: JournalPlay = {
    auction,
    phaseStep: 0,
    tanks: [
      { seat: 1, name: '[BÉNÉ]\n <Gesserit>&A&B' },
      { seat: 2, name: 'Blue' },
    ],
  };
  journal.update(play, {});
  const click = (id = 'bidHistoryOpen') => journal.click(play, 'White', id);
  const words = () => [...xml.matchAll(/>([^<>]+)<\/Text>/g)].map((match) => match[1]);
  return { journal, play, auction, player, click, words, xml: () => xml };
}

test('old saves show untimed peeks first and keep public names safe in the XML', () => {
  const { play, auction, click, words, xml } = table();
  auction.history = [
    {
      number: 1,
      opener: 1,
      peeks: [2],
      events: [{ kind: 'bid', amount: 5, seat: 1 }],
      winner: 1,
      amount: 5,
      restarted: true,
    },
    { number: 1, peeks: [], events: [], unsold: true, interrupted: true },
  ];
  play.bidder = { lot: 'lot-guid', high: 1, amount: 5 };
  click();
  expect(words()).toContain('BÉNÉ Gesserit&amp;A&amp;B won for 5 spice');
  const actions = [...xml().matchAll(/alignment="MiddleRight"[^>]*>([^<>]+)<\/Text>/g)].map((match) => match[1]);
  expect(actions).toEqual(['Action', 'Opened', 'Peeked', 'Bid 5', 'Won for 5', 'Restarted', 'No sale', 'Interrupted']);
  expect(xml()).not.toContain('lot-guid');
});

test('the first partial page stays fixed and the newest page resumes following the auction', () => {
  const { journal, play, auction, click, words } = table();
  const events: BidEvent[] = Array.from({ length: 19 }, (_, i) => ({ seat: 1, kind: 'bid', amount: i + 1 }));
  auction.history = [{ number: 2, peeks: [], events }];
  click();
  expect(words()).toContain('11 - 19 of 19');
  click('journal_White_older');
  click('journal_White_older');
  expect(words()).toContain('1 - 1 of 19');
  events.push({ seat: 2, kind: 'pass', timeout: true });
  journal.update(play, {});
  expect(words()).toContain('1 - 1 of 20');
  click('journal_White_newer');
  expect(words()).toContain('2 - 10 of 20');
  click('journal_White_newer');
  expect(words()).toContain('11 - 19 of 20');
  click('journal_White_newer');
  expect(words()).toContain('12 - 20 of 20');
  expect(words()).toContain('Timed out');
  events.push({ seat: 2, kind: 'back' });
  journal.update(play, {});
  expect(words()).toContain('Turn restored');
  expect(words()).toContain('13 - 21 of 21');
});

test('a later phase starts with a blank history even before its first lot', () => {
  const { journal, play, auction, click, words } = table();
  auction.history = [{ number: 1, peeks: [1], events: [] }];
  click();
  expect(words()).toContain('No active lot');
  play.phaseStep = 1;
  journal.update(play, {});
  expect(words()).toContain('No bids yet');
  expect(words()).not.toContain('Peeked');
});

test('changing players drops private panels while hotseat can still use a seat without a Steam ID', () => {
  const { journal, play, player, click, xml } = table();
  expect(journal.viewer('Grey')).toBeUndefined();
  expect(journal.viewer('Red')).toBe(true);
  click();
  expect(xml()).toContain('id="bidJournal_White"');
  player.steam_id = 'replacement';
  journal.update(play, {});
  expect(xml()).toBe('');
  click('journal_White_newer');
  expect(xml()).toBe('');
});
