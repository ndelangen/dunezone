import assert from 'node:assert/strict';

import { scenario } from 'tts-simulator';
import type { Scenario } from 'tts-simulator';

import * as battle from './battle.scenario.ts';
import { draft, faction } from './opening.ts';
import * as traitors from './traitors.scenario.ts';
import * as turns from './turns.scenario.ts';

/* Only these scenarios reload. A run that skips the reload must fail the upgrade check. */
function upgrade(play: Scenario) {
  return scenario((game) => {
    play(game);
    game.expect('__dzUpgraded', true, { label: 'The current script loaded the saved game' });
  });
}

export const test_private_traitor_returns = upgrade(traitors.test_private_traitor_returns);
export const test_redo_starting_hands = upgrade(traitors.test_redo_starting_hands);
export const test_private_battle_plans = upgrade(battle.test_private_battle_plans);
export const test_movement_and_battle_passes = upgrade(turns.test_movement_and_battle_passes);

export const test_pending_faction_trade = upgrade((game) => {
  /* Guests renew their offers after a reload. Let the host act for the open seats instead. */
  const seats = 4;
  const { host, piece, confirm } = draft(game, game.seat('White'), seats);
  const assignments = () => Array.from({ length: seats }, (_, i) => faction(game, piece('swap:crest:' + (i + 1))));
  const before = assignments();
  assert.equal(new Set(before).size, seats);
  game.step('Offer the first faction to the second seat');
  host.drag(piece('swap:crest:1'), piece('swap:crest:2'));
  game.settle();
  piece('swap:offer:1:2').expectPresent();

  game.step('Restore the four seats and accept the pending trade');
  game.reload();
  game.settle();
  piece('hand').expectCount(seats);
  assert.deepEqual(assignments(), before);
  host.rotate(piece('swap:offer:1:2'), 15);
  game.settle();
  piece('swap:offer:1:2').expectAbsent();
  assert.deepEqual(assignments(), [before[1], before[0], ...before.slice(2)]);
  confirm();
  piece('traitors').expectQuantity(20);
});
