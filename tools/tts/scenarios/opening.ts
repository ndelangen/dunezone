import assert from 'node:assert/strict';

import type { Piece, Player, Table } from 'tts-simulator';

import { smokeCatalogue } from './catalogue.ts';

function responses() {
  const data = smokeCatalogue(6);
  const api = 'https://dune.zone/api/tts/v1/';
  return {
    ...Object.fromEntries(
      Object.entries(data).map(([path, body]) => [
        api + path + '.json?files=1' + (path.startsWith('boards/') ? '&paths=csv' : ''),
        body,
      ])
    ),
    [api + 'rulebooks/kiss.json']: { books: [] },
  };
}

export function draft(game: Table, players: readonly [Player, ...Player[]], seats = players.length) {
  const host = players[0];
  const piece = (notes: string) => game.piece({ notes: 'dz:' + notes });
  game.step('Choose KISS and draft one faction per seat');
  game.load(undefined, { responses: responses() });
  game.settle();
  game.expect('JSON.decode(onSave()).stage', 'welcome');
  host.flip(game.piece({ name: 'KISS' }));
  game.settle();
  game.expect('JSON.decode(onSave()).stage', 'draft');
  if (seats !== players.length) {
    /* Upgrade scenarios start with the previous save and its separate seat control. */
    const control = game.run('return setupOption ~= nil') ? 'draft:options' : 'draft:count';
    host.number(piece(control), seats);
    game.settle();
  }
  piece('hand').expectCount(seats);
  const drafters = Array.from({ length: seats }, (_, i) => players[i] ?? host);
  for (const [i, player] of drafters.entries()) {
    const crest = piece('draft:crest:' + (i + 1));
    if (player === host) {
      player.click(crest);
    } else {
      player.flip(crest);
    }
    game.settle();
  }
  host.click(piece('draft:start'));
  game.settle();
  game.expect('JSON.decode(onSave()).stage', 'swap');
  function confirm() {
    game.step('Confirm every seat');
    /* Empty seats never hold up setup, so the host confirms its own seat last. */
    for (const [i, player] of [...drafters.entries()].reverse()) {
      player.flip(piece('swap:crest:' + (i + 1)));
      game.settle();
    }
    game.expect('#JSON.decode(onSave()).order', seats);
  }
  return { piece, host, confirm };
}

export function startOpening(game: Table) {
  const players = game.seat('White', 'Red', 'Orange', 'Green', 'Blue', 'Purple');
  const { host, piece, confirm } = draft(game, players);
  game.expect(
    'JSON.decode(onSave()).seats',
    players.map((player) => player.color)
  );
  confirm();
  return { players, host, piece };
}

export function confirmStorm(game: Table, { players }: ReturnType<typeof startOpening>) {
  game.step('Both storm players confirm the initial placement');
  const buttons = game.uiIds().filter((id) => /^storm_\d+_\w+_confirm$/.test(id));
  assert.equal(buttons.length, 2);
  for (const id of buttons) {
    const player = players.find((p) => p.color === id.split('_')[2]);
    assert.ok(player);
    player.clickUi(id);
    game.settle();
  }
}

// The draft shuffles factions. Read the name printed on the player's crest.
export function faction(game: Table, crest: Piece) {
  const name = game.run(`return getObjectFromGUID('${crest.guid}').getName()`);
  assert.ok(typeof name === 'string');
  return name.split(' / ')[0]!;
}
