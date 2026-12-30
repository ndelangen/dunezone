import { z } from 'zod';

import { scenario } from '../../runner/api.ts';
import { atSeat, beginPlay } from './dune.ts';

export const test_gf9_collect_two_single_spice_payments = scenario((table) => {
  const [white, red] = beginPlay(table, 'GF9');
  table.step('White pays Red one spice twice during the spice blow');
  const payer = table.piece({ notes: 'dz:faction:1' });
  const recipient = table.piece({ notes: 'dz:faction:2' });
  for (let i = 0; i < 2; i++) {
    white.number(payer, 1);
    white.drag(payer, recipient);
    table.settle();
  }
  table.piece({ notes: 'dz:purse:1' }).expectQuantity(1);
  table.piece({ notes: 'dz:purse:2' }).expectQuantity(3);
  const pile = table.piece({ notes: 'dz:spice' });
  pile.expectCount(1);
  pile.expectQuantity(2);
  table.screenshot('combined-payment');

  table.step('Red collects both payments in one move');
  red.drag(pile, recipient);
  table.settle();
  table.piece({ notes: 'dz:purse:2' }).expectQuantity(5);
  pile.expectAbsent();
});

export const test_kiss_opening_bid_wins_after_five_passes = scenario((table) => {
  const players = beginPlay(table, 'KISS');
  const [host] = players;
  table.step('Rotate through charity and lay out the first auction');
  for (const phase of [2, 3]) {
    host.rotate(table.piece({ notes: `dz:phase:${phase}` }), 30);
    table.settle();
  }
  table.expect('JSON.decode(onSave()).phaseStep', 3);
  const auction = table.piece({ notes: 'dz:auction:face' });
  host.click(auction, 'Lay out cards');
  table.settle();
  host.click(auction, 'Start bidding');
  table.settle();
  table.expect('JSON.decode(onSave()).auction.number', 1);
  table.expect('type(JSON.decode(onSave()).bidder.turn)', 'number');
  const opener = table.read('JSON.decode(onSave()).bidder.turn', z.int());

  table.step('The opener bids one spice and each other player passes in order');
  const bidder = atSeat(players, opener);
  bidder.click(auction, '+');
  table.settle();
  bidder.click(auction, 'Confirm');
  table.settle();
  for (let offset = 1; offset < players.length; offset++) {
    const seat = ((opener + offset - 1) % players.length) + 1;
    table.expect('JSON.decode(onSave()).bidder.turn', seat);
    atSeat(players, seat).click(auction, 'Pass');
    table.settle();
  }
  table.expect('JSON.decode(onSave()).bidder.turn', null);
  table.expect('JSON.decode(onSave()).auction.history[1].winner', opener);
  table.expect('JSON.decode(onSave()).auction.history[1].amount', 1);
  table.screenshot('winning-bid');

  table.step('The winner takes the card into their hand');
  const before = players.map((player) => ({ player, size: player.handSize() }));
  bidder.click(auction, 'Take');
  table.settle();
  for (const { player, size } of before) player.expectHand(player === bidder ? size + 1 : size);
});
