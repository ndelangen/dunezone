/* Ported from test-bid-powers.py: auction suggestions and the payment picker, including older saves. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { AMBER_BID, BLUE_BID, bidOptionButton, createAuctionTable, expectBalances, parseXml } from './auction';
import type { AuctionTable } from './auction';
import type { Data } from './fakeTable';

let t: AuctionTable;
let notices: { message: string; color: string }[];

beforeEach(() => {
  t = createAuctionTable();
  notices = t.s.messages.private;
  t.g.UI.getXml = () => t.s.ui.xml;
  t.spiceCases(9);
});

afterEach(() => {
  t.s.uninstall();
});

const markup = () => t.s.find('dz:auction:face').xml as string;

function panels() {
  const root = parseXml(t.s.ui.xml).querySelector('root')!;
  return new Map(
    [...root.children].filter((node) => node.tagName === 'Panel').map((node) => [node.getAttribute('id'), node])
  );
}

function button(text: string) {
  if (text === 'Bank' || text === 'Cancel' || text.startsWith('Pay ')) {
    const modal = panels().get('bidPayment')!;
    const node = [...modal.querySelectorAll('Button')].find(
      (candidate) => candidate.textContent === text || candidate.getAttribute('tooltip') === text
    );
    expect(node, text).toBeDefined();
    expect(node!.getAttribute('onClick')).toBe('bidChoice');
    return node!.getAttribute('id');
  }
  const root = parseXml(markup()).querySelector('root')!;
  const node = [...root.children].find(
    (candidate) => candidate.textContent === text || candidate.getAttribute('tooltip') === text
  );
  expect(node, text).toBeDefined();
  expect(node!.getAttribute('onClick')).toBe('Global/bidChoice');
  return node!.getAttribute('id');
}

function send(id: string | null, player = 'White') {
  if (!id) {
    throw new Error('The bid control has no action ID.');
  }
  t.g.bidChoice(t.g.Player[player], '-1', id);
  t.s.flush();
}

function click(text: string, player = 'White') {
  send(button(text), player);
}

function cloneCase(tag: string) {
  const data = t.s.find(tag).getData();
  const copy = t.s.spawnObjectData({ data: JSON.parse(JSON.stringify(data)) as Data });
  copy.setPosition([30, 1, 20]);
  return copy;
}

test('an old saved collector cannot select the recipient', () => {
  t.play.auction.powers = { peek: [1], bonus: [], emperor: 2, ambiguous: true };
  t.win('White', 3);
  t.reload();
  expect(markup()).not.toContain('Pay Emperor');
  click('Pay');
  expectBalances(t);
  expect(t.play.auction.payment).toBeUndefined();
  expect(t.s.ui.xml).toContain('Pay Blue');
  expect(t.s.ui.xml).not.toContain('Pay Amber');
  click('Bank');
  expectBalances(t, 6, 6, 23);
  expect(markup()).toContain('>Paid</Text>');
});

test('the modal is private and preserves the history and the shared opener', () => {
  t.s.find('dz:faction:2').data.CustomImage = {
    ImageURL: 'https://dune.zone/api/tts/v1/images/faction-tokens/blue/token.png',
  };
  t.card(-21.36);
  t.win('White');
  t.g.bidHistory(t.g.Player.Red, '-1', 'bidHistoryOpen');
  t.g.bidHistory(t.g.Player.White, '-1', 'bidHistoryOpen');
  const shared = markup();
  click('Pay');
  expect(markup()).toBe(shared);
  expect(shared).toContain('Start bid at');
  expect(shared).not.toContain('Pay Blue');
  const modal = panels().get('bidPayment')!;
  expect(modal.getAttribute('visibility')).toBe('White');
  expect(modal.getAttribute('rectAlignment')).toBe('MiddleCenter');
  expect([...modal.querySelectorAll('Text')].map((node) => node.textContent)).toEqual(['Pay 3 spice', 'Blue']);
  expect(modal.querySelector('Image')!.getAttribute('image')).toBe('bidCrest2');
  expect(Object.values(t.s.ui.assets as Record<string, { name: string }>).map((asset) => asset.name)).toContain(
    'bidCrest2'
  );
  const target = button('Pay Blue');
  t.g.bidHistory(t.g.Player.Red, '-1', 'journal_Red_close');
  expect(new Set(panels().keys())).toEqual(new Set(['bidPayment', 'bidJournal_White']));
  send(target);
  expect(new Set(panels().keys())).toEqual(new Set(['bidJournal_White']));
  expectBalances(t, 6, 6, 20, { [AMBER_BID]: 3 });
});

test("a helper pays once from the winner's reserve and delivers to the winner", () => {
  t.win('White');
  click('Pay', 'Red');
  const modal = panels().get('bidPayment')!;
  expect(modal.getAttribute('visibility')).toBe('Red');
  expect([...modal.querySelectorAll('Text')].map((node) => node.textContent)).toEqual(['Amber pays 3 spice', 'Blue']);
  expect(t.s.ui.xml).not.toContain('Pay Amber');
  const target = button('Pay Blue');
  send(target);
  click('Bank');
  expectBalances(t);
  send(target, 'Red');
  send(target, 'Red');
  expectBalances(t, 6, 6, 20, { [AMBER_BID]: 3 });
  t.reload();
  expect(markup()).not.toContain('>Pay</Text>');
  click('Take', 'Red');
  expect(t.hands.White![0]!.getGUID()).toBe(t.lot.getGUID());
  expect(t.hands.Red).toHaveLength(0);
  expectBalances(t, 6, 6, 20, { [AMBER_BID]: 3 });
});

test('the dial shows payment progress until delivery', () => {
  t.win('White');
  click('Pay');
  t.g.bidChoice(t.g.Player.White, '-1', button('Pay Blue'));
  t.s.flush(1);
  expect(panels().has('bidPayment')).toBe(false);
  expect(markup()).toContain('>Paying</Text>');
  t.s.flush();
  expect(markup()).toContain('>Paid</Text>');
  expectBalances(t, 6, 6, 20, { [AMBER_BID]: 3 });
});

test('leaving the phase leaves the next prompt alone', () => {
  t.win('White');
  click('Pay');
  const stale = button('Pay Blue');
  t.play.phases[0].id = 'prediction';
  t.g.UI.setXml('<Panel id="predictionPad"/>');
  t.decks.phase(t.play);
  send(stale);
  expect(t.s.ui.xml).toBe('<Panel id="predictionPad"/>');
  expectBalances(t);
});

test('cancel does not change the opener or authorize a late click', () => {
  t.card(-21.36);
  t.win('White');
  click('Start bid at Amber');
  click('Pay');
  const target = button('Pay Blue');
  click('Cancel');
  expect(panels().has('bidPayment')).toBe(false);
  send(target);
  expectBalances(t);
  expect(t.play.auction.nextOpener.seat).toBe(1);
  click('Pay');
  click('Pay Blue');
  expect(t.play.auction.nextOpener.seat).toBe(1);
  click('Take');
  expect(t.play.bidder.opener).toBe(1);
});

test('full or flipped factions can collect a bid', () => {
  t.win('White');
  for (let i = 0; i < 3; i += 1) {
    t.receive(t.card(30), 'Red');
  }
  t.s.flush();
  expect(t.s.find('dz:faction:2').is_face_down).toBe(true);
  click('Pay');
  click('Pay Blue');
  expectBalances(t, 6, 6, 20, { [AMBER_BID]: 3 });
});

test('an overlapping bank and faction still pay only the chosen recipient', () => {
  t.win('White');
  click('Pay');
  const p = t.s.find('dz:bank').getPosition();
  t.s.find('dz:faction:2').setPosition([p.x, p.y, p.z]);
  click('Pay Blue');
  expectBalances(t, 6, 6, 20, { [AMBER_BID]: 3 });
});

test.each(['dz:purse:1', 'dz:purse:2'])('a duplicate payer or recipient case blocks payment (%s)', (tag) => {
  t.win('White');
  const original = t.s.find(tag);
  const copy = cloneCase(tag);
  click('Pay');
  click('Pay Blue');
  expect(t.play.auction.payment).toBeUndefined();
  expect(copy.getQuantity()).toBe(original.getQuantity());
  copy.destruct();
  expectBalances(t);
});

test('a held or missing recipient case blocks payment', () => {
  t.win('White');
  const spiceCase = t.s.find('dz:purse:2');
  spiceCase.held_by_color = 'Red';
  click('Pay');
  click('Pay Blue');
  expect(t.play.auction.payment).toBeUndefined();
  expectBalances(t);
  spiceCase.held_by_color = undefined;
  spiceCase.setGMNotes('');
  click('Pay');
  click('Pay Blue');
  expect(t.play.auction.payment).toBeUndefined();
  spiceCase.setGMNotes('dz:purse:2');
  expectBalances(t);
});

test('a failed third withdrawal leaves only two spice and blocks a second charge', () => {
  t.win('White');
  const source = t.s.find('dz:purse:1');
  const take = source.takeObject;
  source.takeObject = (request: Data) => (source.getQuantity() > 7 ? take(request) : undefined);
  click('Pay');
  const target = button('Pay Blue');
  send(target);
  expect(markup()).toContain('>Check payment</Text>');
  expect(t.play.auction.payment.recipient).toBeUndefined();
  expectBalances(t, 7, 6, 20, { [AMBER_BID]: 2 });
  source.takeObject = take;
  send(target);
  expectBalances(t, 7, 6, 20, { [AMBER_BID]: 2 });
});

test('a duplicate bank blocks bank payments but not faction payments', () => {
  t.win('White');
  const bank = t.s.find('dz:bank');
  const copy = cloneCase('dz:bank');
  click('Pay');
  click('Bank');
  expect(t.play.auction.payment).toBeUndefined();
  expect([bank.getQuantity(), copy.getQuantity()]).toEqual([20, 20]);
  expectBalances(t);
  click('Pay');
  click('Pay Blue');
  expectBalances(t, 6, 6, 20, { [AMBER_BID]: 3 });
});

test('missing, held or duplicate recipients do not redirect payment', () => {
  t.win('White');
  click('Pay');
  t.s.find('dz:faction:2').held_by_color = 'Red';
  click('Pay Blue');
  expectBalances(t);
  expect(t.play.auction.payment).toBeUndefined();
  t.s.find('dz:faction:2').held_by_color = undefined;
  const copy = t.s.spawnObjectData({ data: { Name: 'Custom_Tile', GMNotes: 'dz:faction:2' } });
  click('Pay');
  click('Pay Blue');
  expectBalances(t);
  copy.destruct();
  click('Pay');
  t.s.find('dz:faction:2').destruct();
  click('Pay Blue');
  expectBalances(t);
  expect(t.play.auction.payment).toBeUndefined();
});

test('a seat change and a reload cancel an open payment', () => {
  t.win('White');
  click('Pay');
  const previous = button('Bank');
  t.g.Player.White.steam_id = 'another';
  send(previous);
  expectBalances(t);
  click('Pay');
  t.reload();
  expect(markup()).toContain('>Pay</Text>');
  expect(panels().has('bidPayment')).toBe(false);
  expectBalances(t);
});

test('reopening payment rejects the previous recipient buttons', () => {
  t.win('White');
  click('Pay');
  const old = button('Bank');
  click('Cancel');
  click('Pay');
  send(old);
  expectBalances(t);
  click('Pay Blue');
  expectBalances(t, 6, 6, 20, { [AMBER_BID]: 3 });
});

test("cancelled host options leave the winner's payment open", () => {
  t.win('Red');
  click('Pay', 'Red');
  const target = button('Pay Amber');
  expect(t.bidClick('Options', 'White')).toBe(true);
  const stale = bidOptionButton(t.s.ui.xml, 'Restart this lot');
  expect(stale).toBeDefined();
  const close = bidOptionButton(t.s.ui.xml, 'Close');
  expect(close).toBeDefined();
  t.decks.choose(t.play, 'White', close);
  t.decks.choose(t.play, 'White', stale);
  t.s.flush();
  expect(panels().get('bidPayment')!.getAttribute('visibility')).toBe('Red');
  expect(t.play.auction.payment).toBeUndefined();
  expectBalances(t);
  send(target, 'Red');
  expectBalances(t, 9, 3, 20, { [BLUE_BID]: 3 });
});

test('a host restart rejects a late payment for the same card', () => {
  t.win('Red');
  click('Pay', 'Red');
  const target = button('Pay Amber');
  expect(t.bidOption('Restart this lot', 'White')).toBe(true);
  expect(panels().has('bidPayment')).toBe(false);
  t.win('Red');
  click('Pay', 'Red');
  send(target, 'Red');
  expect(t.play.auction.payment).toBeUndefined();
  expectBalances(t);
  click('Bank', 'Red');
  expectBalances(t, 9, 3, 23);
});

test('a disconnect closes the picker before the seat is reused', () => {
  t.win('White');
  click('Pay');
  const stale = button('Bank');
  t.g.Player.White.seated = false;
  t.g.onPlayerDisconnect(t.g.Player.White);
  t.s.flush();
  expect(panels().has('bidPayment')).toBe(false);
  expect(markup()).toContain('>Pay</Text>');
  t.g.Player.White.seated = true;
  send(stale);
  expectBalances(t);
});

test('a partial crest payment closes the picker', () => {
  t.win('White');
  click('Pay');
  const stale = button('Bank');
  const token = t.s.find('dz:faction:1');
  expect(t.g.onObjectNumberTyped(token, 'White', 1)).toBe(true);
  t.s.dropOn(token, t.s.find('dz:faction:2'));
  expect(markup()).not.toContain('>Pay</Text>');
  expect(markup()).toContain('>Check payment</Text>');
  expect(panels().has('bidPayment')).toBe(false);
  send(stale);
  expectBalances(t, 8, 6, 20, { [AMBER_BID]: 1 });
});

test('only the player who typed an amount must cancel it before paying', () => {
  t.win('White');
  const crest = t.s.find('dz:faction:1');
  expect(t.g.onObjectNumberTyped(crest, 'Red', 1)).toBe(true);
  click('Pay', 'Red');
  click('Bank', 'Red');
  expectBalances(t);
  expect(notices.at(-1)!.color).toBe('Red');
  click('Pay', 'White');
  click('Bank', 'White');
  expectBalances(t, 6, 6, 23);
  expect(crest.xml).toContain('Pay 1');
  expect(crest.xml).toContain('visibility="Red"');
});

test('private reminders come once per lot and survive a reload', () => {
  t.play.auction.powers = t.decks.prepare([
    { seat: 1, variant: { name: 'Custom tracker' }, definition: { data: { rules: { treacheryTracker: true } } } },
    { seat: 2, variant: { name: 'House Harkonnen' }, definition: { data: { rules: { treacheryTracker: true } } } },
  ]).powers;
  t.lot.setName('Secret face');
  t.card(-21.36);
  t.g.onObjectPeek(t.lot, 'Red');
  t.decks.phase(t.play);
  expect(notices).toHaveLength(1);
  expect(notices[0]!.color).toBe('White');
  t.reload();
  t.win('Red');
  t.reload();
  expect(notices).toHaveLength(2);
  expect(notices[0]!.message).toContain('Peek');
  expect(notices[0]!.message).not.toContain('Secret face');
  expect(notices[1]!.color).toBe('Red');
  expect(notices[1]!.message).toContain('bonus');
  expect(t.calls).toHaveLength(0);
  t.finishBid('Red');
  expect(t.calls).toHaveLength(1);
  expect(notices).toHaveLength(4);
  expect([notices[2]!.color, notices[3]!.color].sort()).toEqual(['Red', 'White']);
});
