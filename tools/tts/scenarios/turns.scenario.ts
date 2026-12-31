import assert from 'node:assert/strict';

import type { Table } from 'tts-simulator';
import { scenario } from 'tts-simulator';

import { observe } from './observe.ts';
import { confirmStorm, faction, startOpening } from './opening.ts';

function startAuction(game: Table) {
  const table = startOpening(game);
  const { host, players, piece } = table;
  host.click(piece('opening:deal'));
  game.settle();
  for (const player of players) {
    for (const card of player.hand().slice(0, 3)) {
      player.flip(card);
    }
  }
  game.settle();
  const coin = piece('setup:coin');
  host.flip(coin);
  game.settle();
  host.click(piece('opening:treachery'));
  game.settle();
  for (const player of players) {
    player.expectHand(2);
  }
  host.flip(coin);
  game.settle();
  for (const [i, player] of players.entries()) {
    player.flip(piece('order:' + (i + 1)));
    game.settle();
  }
  host.flip(coin);
  game.settle();
  confirmStorm(game, table);
  for (const step of [2, 3]) {
    host.rotate(piece('phase:' + step), 30);
    game.settle();
    game.expect('JSON.decode(onSave()).phaseStep', step);
  }
  return table;
}

export const test_opening_auction = scenario((game) => {
  const { players, host, piece } = startAuction(game);
  game.step('Start the first auction');
  const dial = piece('auction:face');
  host.click(dial, 'Lay out cards');
  game.settle();
  host.click(dial, 'Start bidding');
  game.advance(36);
  game.expect('JSON.decode(onSave()).auction.number', 1);
  const opener = game.run('return JSON.decode(onSave()).bidder.turn');
  assert.ok(typeof opener === 'number');
  const bidder = players[opener - 1]!;
  game.step('Offer one spice and have the five other players pass');
  bidder.click(dial, '+');
  game.advance(36);
  bidder.click(dial, 'Confirm');
  game.advance(36);
  for (let i = 1; i < players.length; i++) {
    const index = (opener - 1 + i) % players.length;
    game.expect('JSON.decode(onSave()).bidder.turn', index + 1);
    players[index]!.click(dial, 'Pass');
    game.advance(36);
  }
  game.expect('JSON.decode(onSave()).auction.history[1].amount', 1);
  game.expect('JSON.decode(onSave()).auction.history[1].winner', opener);
  bidder.click(dial, 'Take');
  game.advance(160);
  for (const player of players) {
    player.expectHand(player === bidder ? 3 : 2);
  }
});

function checkTimer(game: Table, { piece, host, players }: ReturnType<typeof startAuction>) {
  const elapsed = observe + '.movementElapsed()';
  game.step('A guest pauses the active movement timer');
  piece('movement:stroke').expectCount(1);
  players[1]!.rightClick(piece('phase:6'), 'Pause timer');
  game.expect('JSON.decode(onSave()).turns.paused', true);
  const paused = game.run('return ' + elapsed);
  assert.ok(typeof paused === 'number' && paused > 0);
  game.advance(36);
  game.expect(elapsed, paused, { label: 'The clock stays paused' });
  game.step('Reload the paused game and resume the same clock as host');
  game.reload();
  game.settle();
  piece('movement:stroke').expectCount(1);
  piece('movement:rim').expectCount(1);
  piece('movement:active').expectCount(1);
  game.expect(elapsed, paused, { label: 'The paused clock survives a reload' });
  host.rightClick(piece('phase:6'), 'Resume timer');
  game.advance(36);
  game.expect(elapsed + ' > ' + paused, true, { label: 'The clock advances after the host resumes play' });
}

function finishRound(game: Table, { players, host, piece }: ReturnType<typeof startAuction>) {
  game.step('Declare an alliance victory during Mentat Pause');
  host.rotate(piece('phase:8'), 30);
  game.settle();
  game.expect('JSON.decode(onSave()).phaseStep', 8);
  const wreath = piece('result:coin');
  const red = players[1];
  const first = faction(game, piece('faction:2'));
  const second = faction(game, piece('faction:1'));
  host.drag(piece('order:2'), wreath);
  game.settle();
  red.drag(piece('order:1'), wreath);
  game.settle();
  red.flip(wreath);
  game.settle();
  const announcement = `${first} and ${second} won as an alliance. Red declared the result.`;
  assert.equal(host.chatHistory().at(-1), announcement);
  const description = announcement + ' Flip to continue playing.';
  wreath.expectDescription(description);

  game.step('Reload the result and continue into turn two');
  game.reload();
  game.settle();
  game.expect('JSON.decode(onSave()).result.seats', [2, 1]);
  wreath.expectName('Alliance won');
  wreath.expectDescription(description);
  host.flip(wreath);
  game.settle();
  game.expect('JSON.decode(onSave()).result == nil', true);
  for (const [i, player] of players.entries()) {
    player.flip(piece('order:' + (i + 1)));
    game.settle();
  }
  host.rotate(piece('phase:9'), 30);
  game.settle();
  game.expect('JSON.decode(onSave()).phaseStep', 9);
  wreath.expectAbsent();
}

export const test_movement_and_battle_passes = scenario((game) => {
  const table = startAuction(game);
  const { players, host, piece } = table;
  for (const step of [4, 5]) {
    host.rotate(piece('phase:' + step), 30);
    game.settle();
    game.expect('JSON.decode(onSave()).phaseStep', step);
  }
  checkTimer(game, table);
  for (const step of [6, 7]) {
    game.step(step === 6 ? 'Pass in Shipment and Movement' : 'Pass in Battle');
    for (const [i, player] of players.entries()) {
      player.flip(piece('faction:' + (i + 1)));
      game.advance(36);
    }
    game.advance(120);
    game.expect('JSON.decode(onSave()).phaseStep', step);
    piece('movement:stroke').expectAbsent();
    if (step === 6) {
      piece('battleTurn:rim').expectCount(1);
      game.expect('JSON.decode(onSave()).turns.elapsed == nil', true);
    } else {
      piece('battleTurn:rim').expectAbsent();
    }
    for (const i of players.keys()) {
      piece('faction:' + (i + 1)).expectFaceDown(false);
    }
  }
  finishRound(game, table);
});
