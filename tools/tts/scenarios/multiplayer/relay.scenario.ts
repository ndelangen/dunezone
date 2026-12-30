import { equal, ok, throws } from 'node:assert/strict';
import { join } from 'node:path';

import { scenario } from '../../runner/api.ts';

const relay = join(import.meta.dirname, 'relay.json');

/** Two players exchange a baton while setting up the finish line. */
export const test_relay = scenario(({ createPlayer, createGame }) => {
  const alice = createPlayer({ name: 'Alice' });
  const table = createGame({ host: alice });
  const bob = createPlayer({ name: 'Bob' }).join(table, 'Red');
  table.load(relay);
  const baton = table.piece({ name: 'Baton' });
  const bell = table.piece({ name: 'Bell' });
  const score = table.piece({ guid: 'c00001' });

  table.host.pickUp(baton);
  bob.pickUp(bell);
  baton.expectHeldBy(table.host);
  bell.expectHeldBy(bob);

  bob.drop(table.piece({ name: 'Finish' }));
  bell.expectHeldBy(null);
  baton.expectHeldBy(table.host);
  score.expectName('Bell ready');

  table.host.drop(table.piece({ name: 'Exchange' }));
  baton.expectHeldBy(null);
  score.expectName('Alice passed the baton');

  bob.drag(baton, bell);
  score.expectName('Bob finished for Alice');
  table.screenshot('Relay finish');
});

export const test_disconnect_during_relay = scenario(({ createPlayer, createGame }) => {
  const playerA = createPlayer();
  const playerB = createPlayer();
  const game = createGame({ host: playerA });
  const b = playerB.join(game);
  game.load(relay);

  const baton = game.piece({ name: 'Baton' });
  const bell = game.piece({ name: 'Bell' });
  const score = game.piece({ guid: 'c00001' });
  game.expect('Player.White.host', true);
  game.expect('getSeatedPlayers()', ['White']);
  b.takeSeat('Green');
  game.expect('Player.Green.steam_id', playerB.id);
  game.host.drag(bell, game.piece({ name: 'Finish' }));
  b.pickUp(baton);
  baton.expectHeldBy(b);

  game.step('A runner loses connection while holding the baton');
  b.disconnect();
  baton.expectHeldBy(null);
  game.expect('Player.Green.seated', false);
  game.expect('#Player.getPlayers()', 1);
  const reserve = createPlayer().join(game);
  reserve.takeSeat('Green');
  game.expect('Player.Green.steam_id', reserve.id);
  throws(() => b.pickUp(baton), /no longer connected/);

  game.step('Both guests watch until the original runner takes another seat');
  b.reconnect();
  reserve.standUp();
  game.expect('#Player.getSpectators()', 2);
  game.expect('getSeatedPlayers()', ['White']);
  b.takeSeat('Yellow');
  game.expect('Player.Yellow.steam_id', playerB.id);
  reserve.leave();
  game.expect('#Player.getSpectators()', 0);
  equal(game.player('Yellow'), b);

  b.drag(baton, game.piece({ name: 'Exchange' }));
  score.expectName('Player 2 passed the baton');
  game.host.drag(baton, bell);
  score.expectName('Player 1 finished for Player 2');
  game.screenshot('Finish after reconnect');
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
