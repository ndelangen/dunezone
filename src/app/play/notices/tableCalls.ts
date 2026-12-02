import type { TableProjection } from '../../db/tabletop/TableSession';
import { waitingSeatRequests } from '../panels/seats/useSeatsPanel';
import { approvable } from '../seats/SeatRequests';
import { seatFaction } from '../table/tableFactions';

/**
 * Something at the table that calls on every seated player at once (#3053): a spectator asking for a seat, or a vote to remove a player.
 * Each opens Seats & spectators once for every player, and tells them in a toast.
 */
export type TableCall = Readonly<{
  /** Names the request or the vote, so each calls once: answered, withdrawn or decided, it is gone. */
  key: string;
  kind: 'seat' | 'vote';
  /** One line, as the viewer reads it. */
  text: string;
  /** The faction it is about: the one whose player the vote would remove; a spectator asking has none. */
  factionId: string | null;
  /** The viewer's own doing, a vote they started: the Panel still opens for them, but nobody needs telling what they did. */
  own: boolean;
}>;

/**
 * The calls standing at the live table for this viewer, seat requests first.
 * Only a seated player hears them: a spectator, a past table and a finished game can answer neither.
 * A request for a seat taken since calls on nobody, as nobody can approve it.
 */
export function tableCalls(table: TableProjection): TableCall[] {
  if (!approvable(table)) {
    return [];
  }
  const seat = table.viewer.viewerSeat;
  const requests = waitingSeatRequests(table).map((row): TableCall => ({
    key: `seat-request:${row.id}`,
    kind: 'seat',
    text: `${row.name} asks to sit at the table`,
    factionId: null,
    own: false,
  }));
  const votes = (table.snapshot.removalVotes ?? []).map((vote): TableCall => ({
    key: `removal-vote:${vote.id}`,
    kind: 'vote',
    text: `A vote to remove ${vote.target.seat === seat ? 'you' : vote.target.name} has started`,
    factionId: seatFaction(table, vote.target.seat) ?? null,
    /* Starting a vote casts the starter's Remove with it, so a vote that arrives with the viewer's Remove is their own. */
    own: vote.ballots.some((ballot) => ballot.seat === seat && ballot.choice === 'remove'),
  }));
  return [...requests, ...votes];
}
