import { seatSubject } from '@shared/play/participation';
import { removalNeeded } from '@shared/play/removal';
import { useContext } from 'react';

import type { TableProjection, TableSession } from '../../../db/tabletop/TableSession';
import { CompassPanelsContext } from '../../compass/compassPanels';
import { approvable, openSeats, seatLocked, seatWords, useSpectatorSeat } from '../../seats/SeatRequests';
import { publicControlsOf } from '../../table/publicControls';
import { SeatsPanel } from './SeatsPanel';
import type { RemovalVoteRow, SeatRequestRow, SeatsPanelProps } from './SeatsPanel';

type Props = Readonly<{ client: TableSession; table: TableProjection }>;

/** How the seats stand: the players drafting, or the seats taken of the table's seats. */
function seatsLine(table: TableProjection): string {
  const seated = publicControlsOf(table).seats.length;
  if (table.snapshot.stage === 'drafting') {
    return `${seated} ${seated === 1 ? 'player is' : 'players are'} drafting`;
  }
  const total = table.snapshot.roster?.seatCount ?? seated;
  return `${seated} of ${total} seats taken`;
}

/** The open requests for a seat, each with why it cannot be approved right now, if it cannot. */
function seatRequestRows(table: TableProjection): SeatRequestRow[] {
  const drafting = table.snapshot.stage === 'drafting';
  const open = openSeats(table);
  return publicControlsOf(table).seatRequests.map((request) => {
    /* The table keeps a request for a seat someone else took, so it can be approved if that seat opens again. */
    const taken = !drafting && request.seat !== null && !open.includes(request.seat);
    return {
      id: request.id,
      name: request.requesterName,
      asks: drafting || request.seat === null ? 'a place in the draft' : seatWords(table, request.seat),
      own: Boolean(request.own),
      ...(taken && request.seat !== null ? { closed: `${seatSubject(request.seat)} is taken now.` } : {}),
    };
  });
}

/** The requests waiting on this viewer: a player at the live table, and a request for a seat still open. */
export function waitingSeatRequests(table: TableProjection): SeatRequestRow[] {
  return approvable(table) ? seatRequestRows(table).filter((row) => !row.own && !row.closed) : [];
}

/** How many requests wait on this viewer. */
export function seatRequestsWaiting(table: TableProjection): number {
  return waitingSeatRequests(table).length;
}

/** The votes to remove a player open now, each by who it would remove; the viewer reads as "you" in a vote on themselves. */
function removalVoteRows(table: TableProjection): RemovalVoteRow[] {
  return (table.snapshot.removalVotes ?? []).map((vote) => ({
    id: vote.id,
    seat: vote.target.seat,
    name: vote.target.seat === table.viewer.viewerSeat ? 'you' : vote.target.name,
    needed: removalNeeded(vote),
  }));
}

/** The Seats & spectators panel's props from the table. */
export function seatsPanelProps(
  table: TableProjection,
  onApprove: (requestId: string) => void,
  onOpenVote: SeatsPanelProps['onOpenVote'] = null
): SeatsPanelProps {
  const controls = publicControlsOf(table);
  return {
    seats: seatsLine(table),
    requests: seatRequestRows(table),
    votes: removalVoteRows(table),
    onOpenVote,
    spectators: controls.spectators,
    guests: controls.guests,
    approve: approvable(table)
      ? {
          disabledReason: seatLocked(table) ? 'Waiting for the table.' : undefined,
          onApprove,
        }
      : null,
  };
}

/** The Seats & spectators panel's content at a live table. */
export function ConnectedSeatsPanel({ client, table }: Props) {
  const panels = useContext(CompassPanelsContext);
  const seat = useSpectatorSeat(client, table);
  return (
    <SeatsPanel
      seat={seat}
      {...seatsPanelProps(
        table,
        (requestId) => client.command({ kind: 'seat-approve', requestId }),
        panels?.factionInfo ?? null
      )}
    />
  );
}
