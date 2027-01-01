import type { playLobbyEntrySchema } from '@shared/play/directory';
import { useState } from 'react';
import type { z } from 'zod';

export type LobbyEntry = z.infer<typeof playLobbyEntrySchema>;
/** Which games the lobby lists: those under way, the viewer's own, or the finished ones. */
export type LobbyView = 'ongoing' | 'yours' | 'finished';
/** The games the lobby knows: those under way, those nobody joined, and those past. */
export type LobbyGames = Readonly<{ ongoing: LobbyEntry[]; quiet: LobbyEntry[]; past: LobbyEntry[] }>;

/** How long a game nobody joined stays listed after its last activity (Norbert, 2026-12-21). */
export const QUIET_GAME_MS = 2 * 24 * 60 * 60_000;

const BEFORE_PLAY: readonly LobbyEntry['stage'][] = ['drafting', 'swapping', 'setup'];

/** A game that never started, holds one player at most and saw no activity for two days. */
function isQuiet(entry: LobbyEntry, now: number): boolean {
  if (!BEFORE_PLAY.includes(entry.stage)) {
    return false;
  }
  if (entry.seatsFilled > 1) {
    return false;
  }
  return now - entry.lastActivityAt >= QUIET_GAME_MS;
}

/** Sets the games nobody joined apart from the ones under way; any new activity brings a game back. */
export function lobbyGamesAt({ ongoing, past }: Omit<LobbyGames, 'quiet'>, now: number): LobbyGames {
  return {
    ongoing: ongoing.filter((entry) => !isQuiet(entry, now)),
    quiet: ongoing.filter((entry) => isQuiet(entry, now)),
    past,
  };
}

/** The clock the lobby measures quiet days on: the visit's start, which is close enough for a rule in days. */
export function useLobbyClock(): number {
  const [now] = useState(() => Date.now());
  return now;
}

/** The games a view lists: a quiet game shows only to the player who holds its seat, under Yours. */
export function gamesFor(view: LobbyView, { ongoing, quiet, past }: LobbyGames): LobbyEntry[] {
  switch (view) {
    case 'ongoing':
      /* Your own games first; the directory already sorts by activity within each. */
      return [...ongoing.filter((entry) => entry.viewerSeated), ...ongoing.filter((entry) => !entry.viewerSeated)];
    case 'yours':
      return [...ongoing, ...quiet].filter((entry) => entry.viewerSeated);
    case 'finished':
      return past;
  }
  throw new Error('Unreachable');
}

function matches(entry: LobbyEntry, needle: string): boolean {
  return [entry.name, entry.rulesetName ?? '', ...entry.players.map((player) => player.displayName)].some((words) =>
    words.toLowerCase().includes(needle)
  );
}

/** The games to show: a search looks through every game whatever the view, quiet and finished ones included. */
export function shownGames(games: LobbyGames, view: LobbyView, query: string): LobbyEntry[] {
  const needle = query.trim().toLowerCase();
  if (needle.length === 0) {
    return gamesFor(view, games);
  }
  return [...gamesFor('ongoing', games), ...games.quiet, ...games.past].filter((entry) => matches(entry, needle));
}
