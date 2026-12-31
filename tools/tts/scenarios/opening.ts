import { readFileSync } from 'node:fs';

import type { Table } from 'tts-simulator';

/*
 * Keep the smoke catalogue's board and supplies. Six factions with five leaders
 * each leave six traitors in the draw pile after the opening deal.
 */
function responses() {
  const data: Record<string, unknown> = JSON.parse(readFileSync(new URL('./smoke.json', import.meta.url), 'utf8'));
  const treachery = data['assets/deck/treachery'] as { members: { count: number }[] };
  treachery.members[0]!.count = 18;
  const rules = data['rulesets/r'] as { board: { skins: unknown[] }; factions: { id: string }[] };
  const base = rules.factions[0]!;
  const faction = data['factions/' + base.id] as { data: { rules: Record<string, unknown> } };
  rules.board.skins = [];
  rules.factions = ['Amber', 'Blue', 'Coral', 'Dove', 'Ebony', 'Fern'].map((name) => {
    const slug = name.toLowerCase();
    const id = slug.charAt(0).repeat(32);
    const token = `/published/faction-tokens/${name}/token.jpg`;
    const leaders = Array.from({ length: 5 }, (_, i) => ({ memberId: name + i, name: name + i }));
    const prints = (role: string) =>
      leaders.map(({ memberId }) => ({
        memberId,
        front: `/published/${role}/${name}/${memberId}.jpg`,
      }));
    data['factions/' + id] = {
      ...faction,
      token,
      tokenBack: token,
      data: { ...faction.data, rules: { ...faction.data.rules, treacheryCount: 1 }, leaders, extraPhases: [] },
      cardbacks: { traitor: '/published/cards/test/back.jpg' },
      leaders: prints('leaders'),
      traitors: prints('traitors'),
    };
    return { ...base, id, slug, name, familyId: name, token };
  });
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
