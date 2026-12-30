import assert from 'node:assert/strict';

import { z } from 'zod';

import type { Player, Table } from '../../runner/api.ts';
import { type Edition, loadDune } from './load.ts';

type Players = ReturnType<typeof draft>;

export function draft(table: Table, edition: Edition) {
  table.step(`Open the six-player ${edition} draft`);
  const players = table.seat('White', 'Red', 'Orange', 'Green', 'Blue', 'Purple');
  loadDune(table, edition);
  table.settle();
  players[0].flip(table.piece({ name: edition }));
  table.settle();
  table.expect('JSON.decode(onSave()).stage', 'draft');
  table.expect(
    'JSON.decode(onSave()).seats',
    players.map((player) => player.color)
  );
  table.piece({ notes: 'dz:hand' }).expectCount(6);
  return players;
}

export function selectFactions(table: Table, players: Players, count: number = players.length) {
  for (const [index, player] of players.slice(0, count).entries()) {
    player.flip(table.piece({ notes: `dz:draft:crest:${index + 1}` }));
    table.settle();
  }
  players[0].click(table.piece({ notes: 'dz:draft:start' }));
  table.settle();
}

export function atSeat(players: Players, seat: number): Player {
  const player = players[seat - 1];
  assert.ok(player, `No player in seat ${seat}`);
  return player;
}

export function beginPlay(table: Table, edition: Edition) {
  const players = draft(table, edition);
  table.step('Each player picks a faction and confirms their own seat');
  /* The first faction in the draft gets the extra card, wherever it lands. */
  const bonus = table.read('JSON.decode(onSave()).draft[1].id', z.string());
  selectFactions(table, players);
  table.expect('JSON.decode(onSave()).stage', 'swap');
  for (const [index, player] of players.entries()) {
    player.flip(table.piece({ notes: `dz:swap:crest:${index + 1}` }));
    table.settle();
  }
  table.expect('#JSON.decode(onSave()).order', 6);
  table.screenshot('traitor-deal');
  chooseTraitors(table, players);
  dealAndPlace(table, players, edition, bonus);
  setStorm(table);
  return players;
}

function chooseTraitors(table: Table, players: Players) {
  table.step('Deal four traitors per player');
  players[0].click(table.piece({ notes: 'dz:opening:deal' }));
  table.settle();
  for (const player of players) player.expectHand(4);

  table.step('Everyone returns three traitors by flipping them in hand');
  for (const player of players) {
    for (const card of player.hand().slice(0, 3)) player.flip(card);
  }
  table.settle();
  for (const player of players) player.expectHand(1);
  table.screenshot('traitor-returns');
}

function dealAndPlace(table: Table, players: Players, edition: Edition, bonus: string) {
  const [host] = players;
  if (edition === 'GF9') {
    table.step('Deal two additional skills per player');
    host.click(table.piece({ notes: 'dz:opening:skills' }));
    table.settle();
    for (const player of players) player.expectHand(3);
  }

  table.step('Deal seven treachery cards and confirm placement at every seat');
  const coin = table.piece({ notes: 'dz:setup:coin' });
  host.flip(coin);
  table.settle();
  host.click(table.piece({ notes: 'dz:opening:treachery' }));
  table.settle();
  const count = edition === 'GF9' ? 4 : 2;
  const order = table.read(
    'JSON.decode(onSave()).order',
    z.array(z.object({ seat: z.int(), id: z.string() })).length(players.length)
  );
  for (const faction of order) {
    atSeat(players, faction.seat).expectHand(faction.id === bonus ? count + 1 : count);
  }
  host.flip(coin);
  table.settle();
  for (const [index, player] of players.entries()) {
    player.flip(table.piece({ notes: `dz:order:${index + 1}` }));
    table.settle();
  }
  host.flip(coin);
  table.settle();
}

function setStorm(table: Table) {
  table.step('The two players beside the storm confirm their private choices');
  const answers = table.uiIds().flatMap((button) => {
    const color = /^storm_\d+_(\w+)_confirm$/.exec(button)?.[1];
    return color ? [{ button, color }] : [];
  });
  assert.equal(answers.length, 2);
  for (const { button, color } of answers) {
    table.player(color).clickUi(button);
    table.settle();
  }
  table.expect('JSON.decode(onSave()).phaseStep', 1);
  table.screenshot('first-turn');
}
