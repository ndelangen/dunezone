import type { Table } from 'tts-simulator';

import { smokeCatalogue } from './catalogue.ts';

function responses() {
  const data = smokeCatalogue(6);
  const api = 'https://dune.zone/api/tts/v1/';
  return {
    ...Object.fromEntries(Object.entries(data).map(([path, body]) => [api + path + '.json?files=1', body])),
    [api + 'rulebooks/kiss.json']: { books: [] },
  };
}

export function startOpening(game: Table) {
  const players = game.seat('White', 'Red', 'Orange', 'Green', 'Blue', 'Purple');
  const host = players[0];
  const piece = (notes: string) => game.piece({ notes: 'dz:' + notes });
  game.step('Six players choose KISS and draft a faction each');
  game.load(undefined, { responses: responses() });
  game.settle();
  game.expect('JSON.decode(onSave()).stage', 'welcome');
  host.flip(game.piece({ name: 'KISS' }));
  game.settle();
  game.expect('JSON.decode(onSave()).stage', 'draft');
  piece('hand').expectCount(players.length);
  for (const [i, player] of players.entries()) {
    player.flip(piece('draft:crest:' + (i + 1)));
    game.settle();
  }
  host.click(piece('draft:start'));
  game.settle();
  game.expect('JSON.decode(onSave()).stage', 'swap');
  game.expect(
    'JSON.decode(onSave()).seats',
    players.map((player) => player.color)
  );
  game.step('Each player confirms their seat');
  for (const [i, player] of players.entries()) {
    player.flip(piece('swap:crest:' + (i + 1)));
    game.settle();
  }
  game.expect('#JSON.decode(onSave()).order', players.length);
  return { players, host, piece };
}
