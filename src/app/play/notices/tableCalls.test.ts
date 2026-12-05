import { SPECTATOR_SEAT } from '@shared/play/schema';
import { expect, test } from 'vite-plus/test';

import type { TableProjection } from '../../db/tabletop/TableSession';
import { tableCalls } from './tableCalls';

type Vote = { id: string; target: string; remove?: string[] };

/* A three-seat game in play with seat 3 open, seen from seat 1 unless a test names another viewer. */
function tableWith(
  calls: { requests?: { id: string; requesterName: string; seat: string | null }[]; votes?: Vote[] },
  overrides: { stage?: string; viewerSeat?: string; playback?: boolean } = {}
) {
  const players = [
    { seat: 'seat-1', name: 'Alia' },
    { seat: 'seat-2', name: 'Feyd' },
  ];
  return {
    viewer: { viewerSeat: overrides.viewerSeat ?? 'seat-1' },
    snapshot: {
      stage: overrides.stage ?? 'play',
      roster: {
        seatCount: 3,
        seats: [
          { id: 'seat-1', position: 0, faction: { id: 'atreides', name: 'Atreides' } },
          { id: 'seat-2', position: 1, faction: { id: 'harkonnen', name: 'Harkonnen' } },
          { id: 'seat-3', position: 2, faction: null },
        ],
      },
      controls: { seats: ['seat-1', 'seat-2'], players, seatRequests: calls.requests ?? [], spectators: [], guests: 0 },
      removalVotes: (calls.votes ?? []).map((vote) => ({
        id: vote.id,
        target: { seat: vote.target, name: players.find((player) => player.seat === vote.target)!.name },
        openedAt: 0,
        threshold: 2,
        ballots: players
          .filter((player) => player.seat !== vote.target)
          .map((player) => ({ ...player, choice: vote.remove?.includes(player.seat) ? 'remove' : null })),
      })),
    },
    playback: overrides.playback ? {} : null,
    seatCommandPending: false,
  } as unknown as TableProjection;
}

const REQUEST = { id: 'request-1', requesterName: 'Pinecone', seat: 'seat-3' };

test('a spectator asking for an open seat calls on every seated player', () => {
  expect(tableCalls(tableWith({ requests: [REQUEST] }))).toEqual([
    {
      key: 'seat-request:request-1',
      kind: 'seat',
      text: 'Pinecone asks to sit at the table',
      factionId: null,
      own: false,
    },
  ]);
});

test('a request for a seat taken since calls on nobody, as nobody can approve it', () => {
  expect(tableCalls(tableWith({ requests: [{ ...REQUEST, seat: 'seat-2' }] }))).toEqual([]);
});

test('a vote names the player it would remove, by the faction they play, after any seat request', () => {
  const calls = tableCalls(tableWith({ requests: [REQUEST], votes: [{ id: 'vote-1', target: 'seat-2' }] }));
  expect(calls.map((call) => call.key)).toEqual(['seat-request:request-1', 'removal-vote:vote-1']);
  expect(calls[1]).toMatchObject({
    kind: 'vote',
    text: 'A vote to remove Feyd has started',
    factionId: 'harkonnen',
    own: false,
  });
});

test('the player a vote would remove reads it as a vote on themselves', () => {
  const [call] = tableCalls(tableWith({ votes: [{ id: 'vote-1', target: 'seat-1' }] }));
  expect(call).toMatchObject({ text: 'A vote to remove you has started', own: false });
});

test('a vote that carries the viewer’s Remove is their own doing', () => {
  const [call] = tableCalls(tableWith({ votes: [{ id: 'vote-1', target: 'seat-2', remove: ['seat-1'] }] }));
  expect(call).toMatchObject({ own: true });
});

test('a spectator, a past table and a finished game hear no calls', () => {
  const calls = { requests: [REQUEST], votes: [{ id: 'vote-1', target: 'seat-2' }] };
  expect(tableCalls(tableWith(calls, { viewerSeat: SPECTATOR_SEAT }))).toEqual([]);
  expect(tableCalls(tableWith(calls, { playback: true }))).toEqual([]);
  expect(tableCalls(tableWith(calls, { stage: 'finished' }))).toEqual([]);
});
