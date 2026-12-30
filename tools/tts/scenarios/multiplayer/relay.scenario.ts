import { ok } from 'node:assert/strict';
import { join } from 'node:path';

import { scenario } from '../../runner/api.ts';

const relay = join(import.meta.dirname, 'relay.json');

/** Two players exchange a baton while setting up the finish line. */
export const test_relay = scenario((table) => {
  const { White: alice, Red: bob } = table.seat({ White: 'Alice', Red: 'Bob' });
  table.load(relay);
  const baton = table.piece({ name: 'Baton' });
  const bell = table.piece({ name: 'Bell' });
  const score = table.piece({ guid: 'c00001' });

  alice.pickUp(baton);
  bob.pickUp(bell);
  baton.expectHeldBy(alice);
  bell.expectHeldBy(bob);

  bob.drop(table.piece({ name: 'Finish' }));
  bell.expectHeldBy(null);
  baton.expectHeldBy(alice);
  score.expectName('Bell ready');

  alice.drop(table.piece({ name: 'Exchange' }));
  baton.expectHeldBy(null);
  score.expectName('Alice passed the baton');

  bob.drag(baton, bell);
  score.expectName('Bob finished for Alice');
  table.screenshot('Relay finish');
});

/** Replay the two turns from a local TTS hotseat session. */
export const test_hotseat_relay = scenario((table) => {
  const { Yellow: first, Green: second } = table.seat({ Yellow: 'Player 1', Green: 'Player 2' });
  table.load(relay);
  const bell = table.piece({ name: 'Bell' });
  const baton = table.piece({ name: 'Baton' });
  const score = table.piece({ guid: 'c00001' });

  first.drag(bell, table.piece({ name: 'Finish' }));
  score.expectName('Bell ready');
  first.drag(baton, table.piece({ name: 'Exchange' }));
  score.expectName('Player 1 passed the baton');
  second.drag(baton, bell);
  score.expectName('Player 2 finished for Player 1');
  table.screenshot('Hotseat finish');
});

export const test_long_relay = scenario((table) => {
  const runners = table.seat(24);
  const finisher = runners.at(-1);
  const passer = runners.at(-2);
  ok(finisher && passer);
  table.load(relay);
  const baton = table.piece({ name: 'Baton' });
  const score = table.piece({ guid: 'c00001' });
  const bell = table.piece({ name: 'Bell' });

  finisher.drag(bell, table.piece({ name: 'Finish' }));
  score.expectName('Bell ready');
  for (const player of runners.slice(0, -1)) {
    player.drag(baton, table.piece({ name: 'Exchange' }));
    score.expectName(`${player.name} passed the baton`);
  }
  finisher.drag(baton, bell);
  score.expectName(`${finisher.name} finished for ${passer.name}`);
});
