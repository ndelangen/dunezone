import { Group, Stack, Text } from '@mantine/core';
import type { PublicControls } from '@shared/play/inventory';
import { Section } from '@ui/block/Section';
import { EmptyNote } from '@ui/content/EmptyNote';
import { Eyebrow } from '@ui/content/Eyebrow';
import { NameDisc } from '@ui/content/NameDisc';
import { ProfileLink } from '@ui/content/ProfileLink';
import { IconAction } from '@ui/control/IconAction';
import { Armchair, Vote } from 'lucide-react';
import { useId } from 'react';
import type { ReactNode } from 'react';

import { SEATS_HELP } from '../panelGuidance';

/** One spectator's open request for a seat, as every viewer sees it. */
export type SeatRequestRow = Readonly<{
  id: string;
  name: string;
  /** What is asked for, such as "seat 3 (Fremen)", or "a place in the draft". */
  asks: string;
  /** The viewer's own request. */
  own: boolean;
  /** Why it cannot be approved right now, such as the seat being taken since; undefined while it can. */
  closed?: string;
}>;

/** One open vote to remove a player, as every viewer sees it here; its ballots are cast in that player's faction information. */
export type RemovalVoteRow = Readonly<{
  id: string;
  /** The seat of the player the vote would remove. */
  seat: string;
  /** That player, or "you" for the viewer themselves. */
  name: string;
  /** How far the vote is from a decision. */
  needed: Readonly<{ remove: number; keep: number }>;
}>;

/** One signed-in spectator, as the table publishes them; `own` marks the viewer themselves. */
type SpectatorRow = PublicControls['spectators'][number];

/** A spectator's own seat: where it stands, in words, and the one action it offers (request a seat, or withdraw the request). */
export type SpectatorSeatNotice = Readonly<{ eyebrow: string; title: string; context?: string; action?: ReactNode }>;

export type SeatsPanelProps = Readonly<{
  /** The viewer's own seat while they watch, first in the Panel; absent for a player, an observer of a finished game or during drafting. */
  seat?: SpectatorSeatNotice | null;
  /** How the seats stand, such as "5 of 6 seats taken". */
  seats: string;
  requests: readonly SeatRequestRow[];
  /** The votes to remove a player that are open now. */
  votes: readonly RemovalVoteRow[];
  /** Brings up the faction information of the seat a vote is about, where its ballots are; null where nothing can, as in a story of another panel. */
  onOpenVote: ((seat: string) => void) | null;
  spectators: readonly SpectatorRow[];
  /** How many watch signed out; they are counted, never named. */
  guests: number;
  /**
   * A player's approval, or null for an observer or a finished game, who see no action at all.
   * `disabledReason` greys it for a moment, while the table reconnects or a seat command is on its way.
   */
  approve: Readonly<{ disabledReason?: string; onApprove: (requestId: string) => void }> | null;
}>;

/* The size ProfileLink gives its avatar, so a spectator without a profile lines up with one who has one. */
const AVATAR = 24;

/* A spectator by their avatar and name: a link to their profile when they have one, the avatar and name alone otherwise. */
function Spectator({ spectator }: Readonly<{ spectator: SpectatorRow }>) {
  if (spectator.slug) {
    return (
      <Group gap={4} wrap="nowrap">
        <ProfileLink slug={spectator.slug} name={spectator.name} image={spectator.avatar} underline="hover" />
        {spectator.own && (
          <Text size="sm" c="dimmed">
            (you)
          </Text>
        )}
      </Group>
    );
  }
  return (
    <Group gap="xs" wrap="nowrap">
      <NameDisc src={spectator.avatar} name={spectator.name} size={AVATAR} />
      <Text size="sm">{spectator.own ? `${spectator.name} (you)` : spectator.name}</Text>
    </Group>
  );
}

/* The signed-out watchers, as one count after the names. */
function guestLine(guests: number, named: number) {
  const more = named > 0 ? ' more' : '';
  return guests === 1 ? `1${more} watching signed out` : `${guests}${more} watching signed out`;
}

function Requests({ requests, approve }: Pick<SeatsPanelProps, 'requests' | 'approve'>) {
  return (
    <Stack gap="xs" component="section" aria-label="Seat requests">
      <Eyebrow>Seat requests</Eyebrow>
      {requests.map((request) => (
        /* Keyed by the request, so a press that began on one request never approves the next. */
        <Group key={request.id} gap="sm" justify="space-between" wrap="nowrap">
          <Stack gap={0} style={{ minWidth: 0 }}>
            <Text size="sm" truncate>
              <strong>{request.own ? `${request.name} (you)` : request.name}</strong> asks for {request.asks}
            </Text>
            {request.closed && (
              <Text size="xs" c="dimmed">
                {request.closed}
              </Text>
            )}
          </Stack>
          {approve && !request.own && !request.closed && (
            <IconAction
              label={`Approve ${request.name}`}
              tooltip={`Seat ${request.name} at ${request.asks}. One player's approval is enough.`}
              icon={<Armchair size={16} aria-hidden />}
              intent="positive"
              emphasis="standard"
              disabledReason={approve.disabledReason}
              onClick={() => approve.onApprove(request.id)}
            />
          )}
        </Group>
      ))}
    </Stack>
  );
}

function Votes({ votes, onOpenVote }: Pick<SeatsPanelProps, 'votes' | 'onOpenVote'>) {
  return (
    <Stack gap="xs" component="section" aria-label="Removal votes">
      <Eyebrow>Removal votes</Eyebrow>
      {votes.map((vote) => (
        <Group key={vote.id} gap="sm" justify="space-between" wrap="nowrap">
          <Stack gap={0} style={{ minWidth: 0 }}>
            <Text size="sm" truncate>
              A vote to remove <strong>{vote.name}</strong> is open
            </Text>
            <Text size="xs" c="dimmed">
              {vote.needed.remove} more Remove or {vote.needed.keep} more Keep to decide.
            </Text>
          </Stack>
          {onOpenVote && (
            <IconAction
              label={`Open the vote on ${vote.name}`}
              tooltip="Open their faction information, where the ballots are and where you cast yours."
              icon={<Vote size={16} aria-hidden />}
              intent="neutral"
              emphasis="standard"
              onClick={() => onOpenVote(vote.seat)}
            />
          )}
        </Group>
      ))}
    </Stack>
  );
}

function Spectators({ spectators, guests }: Pick<SeatsPanelProps, 'spectators' | 'guests'>) {
  const count = spectators.length + guests;
  return (
    <Stack gap="xs" component="section" aria-label="Spectators">
      <Eyebrow>{count ? `Spectators · ${count}` : 'Spectators'}</Eyebrow>
      {spectators.map((spectator, index) => (
        /* The slug names one person; without one, the name and place stand in. */
        <Spectator key={spectator.slug ?? `${spectator.name}:${index}`} spectator={spectator} />
      ))}
      {guests > 0 && (
        <Text size="sm" c="dimmed">
          {guestLine(guests, spectators.length)}
        </Text>
      )}
      {count === 0 && <EmptyNote>Nobody is watching.</EmptyNote>}
    </Stack>
  );
}

/**
 * The Seats & spectators panel: how the seats stand, the open requests for a seat with a player's Approve beside each, the open votes to remove a player, and everyone watching.
 * It opens for every player when a spectator asks for a seat, and when a vote to remove a player starts.
 */
export function SeatsPanel({ seat, seats, requests, votes, onOpenVote, spectators, guests, approve }: SeatsPanelProps) {
  return (
    <Section hiddenHeading title="Seats & spectators" help={SEATS_HELP}>
      <Stack gap="md">
        {seat && <OwnSeat seat={seat} />}
        <Text size="sm" fw={700}>
          {seats}
        </Text>
        {requests.length > 0 && <Requests requests={requests} approve={approve} />}
        {votes.length > 0 && <Votes votes={votes} onOpenVote={onOpenVote} />}
        <Spectators spectators={spectators} guests={guests} />
      </Stack>
    </Section>
  );
}

/* A spectator's own seat, at the top of the Panel: the header's Seats button opens the Panel on it. */
function OwnSeat({ seat }: Readonly<{ seat: SpectatorSeatNotice }>) {
  const labelId = useId();
  return (
    <Stack component="section" aria-labelledby={labelId} gap="sm">
      {/* The copy is a polite status, so a change while the Panel is open is heard, not only seen. */}
      <Stack gap={2} role="status">
        <Eyebrow id={labelId}>{seat.eyebrow}</Eyebrow>
        <Text fw={700}>{seat.title}</Text>
        {seat.context && (
          <Text size="sm" c="dimmed">
            {seat.context}
          </Text>
        )}
      </Stack>
      {seat.action}
    </Stack>
  );
}
