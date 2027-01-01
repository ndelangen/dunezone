/* Ported from test-bid-journal.py: the history controls with independent TTS seats. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { createAuctionTable, parseXml } from './auction';
import type { AuctionTable } from './auction';

let t: AuctionTable;

beforeEach(() => {
  t = createAuctionTable();
});

afterEach(() => {
  t.s.uninstall();
});

function click(color: string, action = 'bidHistoryOpen') {
  t.g.bidHistory(t.g.Player[color], '-1', action);
  t.s.flush();
}

function panels() {
  const root = parseXml(t.s.ui.xml).querySelector('root')!;
  return new Map(
    [...root.children].filter((node) => node.tagName === 'Panel').map((node) => [node.getAttribute('visibility'), node])
  );
}

/* Each word appears, in this order, as Python's list.index required. */
function expectOrder(log: (string | null)[], ...order: string[]) {
  const positions = order.map((word) => log.indexOf(word));
  expect(
    positions.every((at) => at >= 0),
    `${order.join(', ')} in ${log.join(' | ')}`
  ).toBe(true);
  expect([...positions].sort((a, b) => a - b)).toEqual(positions);
}

function words(color: string) {
  return [...panels().get(color)!.querySelectorAll('Text')].map((label) => label.textContent);
}

test('the log tracks live bids and peeks without card data', () => {
  t.play.tanks[0].name = 'A&B<[]>';
  t.lot.setName('Unseen card');
  click('White');
  expect(words('White')).toContain('A&B');
  t.g.onObjectPeek(t.lot, 'Red');
  expect(t.setBid('White', 3)).toBe(true);
  t.decks.tick(t.play, 30);
  expect(words('White')).toEqual(
    expect.arrayContaining(['A&B leads with 3 spice    /    Blue to bid', 'Opened', 'Peeked', 'Bid 3 at timeout'])
  );
  expect(t.s.ui.xml).not.toContain('Unseen card');
  t.decks.tick(t.play, 30);
  expect(words('White')).toEqual(expect.arrayContaining(['Timed out', 'Won for 3']));
});

test('each viewer browses and closes their own history', () => {
  for (let i = 1; i <= 12; i += 1) {
    const color = i % 2 === 1 ? 'White' : 'Red';
    expect(t.setBid(color, i)).toBe(true);
    t.finishBid(color);
  }
  click('White');
  click('Red');
  expect(new Set(panels().keys())).toEqual(new Set(['White', 'Red']));
  expect(words('White')).not.toContain('Opened');
  click('Red', 'journal_White_older');
  expect(words('White')).not.toContain('Opened');
  click('White', 'journal_White_older');
  expect(words('White')).toContain('Opened');
  expect(words('White')).not.toContain('Bid 12');
  expect(words('Red')).toContain('Bid 12');
  t.finishBid('White');
  expect(words('White')).toContain('Opened');
  expect(words('Red')).toContain('Passed');
  click('Red', 'journal_White_close');
  expect(panels().has('White')).toBe(true);
  click('Red', 'journal_Red_close');
  expect(new Set(panels().keys())).toEqual(new Set(['White']));
  click('White', 'journal_White_newer');
  expect(words('White')).toContain('Bid 12');
  click('White', 'journal_White_close');
  expect(panels().size).toBe(0);
});

test('color changes and leaving the phase clear windows and stale controls', () => {
  click('White');
  click('Red');
  t.g.onPlayerDisconnect(t.g.Player.Red);
  t.s.flush();
  expect(new Set(panels().keys())).toEqual(new Set(['White']));
  t.play.phases[0].id = 'battle';
  t.decks.phase(t.play);
  expect(panels().size).toBe(0);
  click('White');
  expect(panels().size).toBe(0);
});

test('other prompts survive late history events', () => {
  click('White');
  t.g.UI.getXml = () => t.s.ui.xml;
  t.play.phases[0].id = 'prediction';
  t.g.UI.setXml('<Panel id="other"/>');
  t.decks.phase(t.play);
  t.g.onPlayerTurn(t.g.Player.White);
  click('White');
  expect(t.s.ui.xml).toBe('<Panel id="other"/>');
});

test('late peeks and shared adjustments stay in order', () => {
  expect(t.bidOption('Skip bidder', 'Red')).toBe(true);
  t.g.onObjectPeek(t.lot, 'Red');
  expect(t.bidOption('Back one bidder')).toBe(true);
  expect(t.finishBid('White')).toBe(true);
  click('White');
  expectOrder(words('White'), 'Skipped', 'Peeked', 'Turn restored', 'Passed');
});

test('a restart after a win keeps the earlier result', () => {
  t.spiceCases(9);
  t.win('White');
  expect(t.bidOption('Restart this lot')).toBe(true);
  click('White');
  const log = words('White');
  expectOrder(log, 'Won for 3', 'Restarted');
  expect(log.filter((word) => word === 'Opened')).toHaveLength(2);
});
