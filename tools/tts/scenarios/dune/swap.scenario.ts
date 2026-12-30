import { notEqual } from 'node:assert/strict';

import { scenario } from '../../runner/api.ts';
import { draft, selectFactions } from './dune.ts';

export const test_replacement_confirms_red_seat = scenario((table) => {
  const players = draft(table, 'KISS');
  const [, red] = players;
  selectFactions(table, players);
  const crest = (seat: number) => table.piece({ notes: `dz:swap:crest:${seat}` });
  const caption = (key: string) => {
    const piece = table.piece({ notes: `dz:swap:${key}` });
    return `getObjectFromGUID("${piece.guid}").getData().Text.Text`;
  };
  const deal = table.piece({ notes: 'dz:opening:deal' });

  table.step('Everyone confirms, then Red disconnects before the deal starts');
  for (const [index, player] of players.entries()) player.flip(crest(index + 1));
  table.expect(caption('status'), 'All factions ready', { label: 'Swap countdown starts' });
  table.expect('Player.Red.steam_id', red.id);
  red.disconnect();
  table.expect(caption('state:2'), 'Open to trade', { label: 'Red loses readiness on disconnect' });
  table.settle();
  table.expect(caption('help'), '5 of 6 ready', { label: 'The other five seats stay ready' });
  deal.expectAbsent();

  table.step('Sam takes Red and sees the seat still needs confirmation');
  const sam = table.createPlayer({ name: 'Sam' }).join(table);
  sam.takeSeat('Red');
  table.settle();
  notEqual(sam.id, red.id);
  table.expect('Player.Red.steam_id', sam.id);
  table.expect(caption('help'), '5 of 6 ready', { label: 'Setup waits for Sam' });
  deal.expectAbsent();
  table.screenshot('Waiting for Red');

  table.step('Sam confirms and deals traitors to everyone');
  sam.flip(crest(2));
  table.settle();
  deal.expectPresent();
  sam.click(deal);
  table.settle();
  for (const player of table.players) player.expectHand(4);
});
