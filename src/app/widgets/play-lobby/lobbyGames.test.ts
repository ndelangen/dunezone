import { expect, test } from 'vite-plus/test';

import { gamesFor, lobbyGamesAt, QUIET_GAME_MS, shownGames } from './lobbyGames';
import type { LobbyEntry } from './lobbyGames';

const NOW = Date.parse('2026-12-21T21:00:00Z');

function game(name: string, change: Partial<LobbyEntry> = {}): LobbyEntry {
  return {
    gameId: name,
    name,
    slug: name,
    rulesetName: 'GF9',
    stage: 'drafting',
    seatsFilled: 1,
    seatCount: 6,
    viewerSeated: false,
    players: [],
    phase: null,
    lastActivityAt: NOW - QUIET_GAME_MS,
    result: null,
    ...change,
  };
}

const names = (entries: LobbyEntry[]) => entries.map((entry) => entry.name);

test('a game nobody joined leaves the ongoing list after two days without activity', () => {
  const games = lobbyGamesAt(
    {
      ongoing: [
        game('fresh', { lastActivityAt: NOW - QUIET_GAME_MS + 1 }),
        game('two players', { seatsFilled: 2 }),
        game('in play', { stage: 'play', phase: 3 }),
        game('drafting'),
        game('setup', { stage: 'setup' }),
      ],
      past: [game('finished', { stage: 'finished' })],
    },
    NOW
  );
  expect(names(games.ongoing)).toEqual(['fresh', 'two players', 'in play']);
  expect(names(games.quiet)).toEqual(['drafting', 'setup']);
  expect(names(games.past)).toEqual(['finished']);
});

test('a quiet game stays under Yours for the player who holds its seat', () => {
  const games = lobbyGamesAt({ ongoing: [game('mine', { viewerSeated: true }), game('theirs')], past: [] }, NOW);
  expect(names(gamesFor('ongoing', games))).toEqual([]);
  expect(names(gamesFor('yours', games))).toEqual(['mine']);
});

test('a search finds ongoing, quiet and finished games from any view', () => {
  const games = lobbyGamesAt(
    {
      ongoing: [game('Spice quiet'), game('Spice busy', { seatsFilled: 4 }), game('Other')],
      past: [game('Spice finished', { stage: 'finished' })],
    },
    NOW
  );
  for (const view of ['ongoing', 'yours', 'finished'] as const) {
    expect(names(shownGames(games, view, ' SPICE '))).toEqual(['Spice busy', 'Spice quiet', 'Spice finished']);
  }
  expect(names(shownGames(games, 'ongoing', ' '))).toEqual(['Spice busy']);
});
