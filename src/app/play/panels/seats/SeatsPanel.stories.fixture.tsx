import type { GameSnapshot } from '@shared/play/protocol';
import { removalThreshold } from '@shared/play/removal';
import { SPECTATOR_SEAT } from '@shared/play/schema';
import { LabeledAction } from '@ui/control/LabeledAction';
import { Armchair, LogIn, X } from 'lucide-react';
import { fn } from 'storybook/test';

import { storyPlayer } from '../../../routes/_app/play/drafting.stories.fixture';
import { playingSnapshot } from '../../../routes/_app/play/product.stories.fixture';
import { panelMeta, tableOf } from '../PanelFrame.stories.fixture';
import { PANEL_INFO } from '../panelInfo';
import { SeatsPanel } from './SeatsPanel';
import type { SeatsPanelProps } from './SeatsPanel';
import { seatsPanelProps } from './useSeatsPanel';

/*
 * The six-seat game mid-play, seen from seat 2, with seat 3 given up, so a spectator has a seat to ask for.
 * The spectators are the two public profiles the stories keep beside the six players.
 */
const VACATED = 'seat-3';
const PINECONE = storyPlayer(SPECTATOR_SEAT, 'ihaspinecone');
const COOKIE = storyPlayer(SPECTATOR_SEAT, 'cookiemasher');
const watcher = ({ name, avatar, slug }: typeof PINECONE) => ({ name, avatar, slug });

function withWatchers(
  build: (controls: NonNullable<GameSnapshot['controls']>) => Partial<NonNullable<GameSnapshot['controls']>>
): GameSnapshot {
  const snapshot = playingSnapshot('seat-2');
  const controls = snapshot.controls!;
  controls.seats = controls.seats.filter((seat) => seat !== VACATED);
  controls.players = controls.players.filter((player) => player.seat !== VACATED);
  snapshot.controls = { ...controls, seatRequests: [], spectators: [], guests: 0, ...build(controls) };
  return snapshot;
}

/** Nobody watches and nobody asks: five of six seats are taken. */
export const emptySnapshot = () => withWatchers(() => ({}));

/** Two signed-in spectators and three watching signed out, with no request. */
const watchedSnapshot = () => withWatchers(() => ({ spectators: [watcher(PINECONE), watcher(COOKIE)], guests: 3 }));

/** Only signed-out watchers: the panel counts them and names nobody. */
export const guestsSnapshot = () => withWatchers(() => ({ guests: 2 }));

/** IHasPinecone, watching, asks for the open seat 3. */
export const requestSnapshot = () =>
  withWatchers(() => ({
    spectators: [watcher(PINECONE), watcher(COOKIE)],
    guests: 1,
    seatRequests: [{ id: 'seat-request-1', requesterName: PINECONE.name, seat: VACATED }],
  }));

/* The seat whose player the story's vote would remove, and the seat that started it. */
const VOTED_ON = 'seat-4';
const STARTER = 'seat-1';

/** Adds a running vote to remove seat 4's player: seat 1 started it, so its Remove is cast, and nobody else has voted. */
function withVote(snapshot: GameSnapshot): GameSnapshot {
  const players = snapshot.controls!.players;
  const target = players.find((player) => player.seat === VOTED_ON)!;
  snapshot.removalVotes = [
    {
      id: 'removal-vote-1',
      target: { name: target.name, seat: target.seat },
      openedAt: 0,
      threshold: removalThreshold(players.length),
      ballots: players
        .filter((player) => player.seat !== VOTED_ON)
        .map((player) => ({ name: player.name, seat: player.seat, choice: player.seat === STARTER ? 'remove' : null })),
    },
  ];
  return snapshot;
}

/** A vote to remove seat 4's player is running, and nobody asks for a seat. */
export const voteSnapshot = () => withVote(watchedSnapshot());

/** Both at once: IHasPinecone asks for the open seat 3 while a vote to remove seat 4's player runs. */
export const requestAndVoteSnapshot = () => withVote(requestSnapshot());

/** The running vote as the player it would remove sees it. */
export const votedOnProps = () => seatsProps(voteSnapshot(), VOTED_ON);

/** The panel's props as the table hands them for this snapshot, seen from the given seat, with a spied Approve and a spied opening of a vote. */
export function seatsProps(snapshot: GameSnapshot = watchedSnapshot(), seat = 'seat-2'): SeatsPanelProps {
  return seatsPanelProps(tableOf(snapshot, seat), fn(), fn());
}

/** The request as an observer sees it: who asks for what, and no action at all. */
export const observerProps = () => seatsProps(requestSnapshot(), SPECTATOR_SEAT);

/** The request as the spectator who sent it sees it. */
export function ownRequestProps(): SeatsPanelProps {
  const snapshot = requestSnapshot();
  snapshot.controls!.seatRequests = snapshot.controls!.seatRequests.map((request) => ({ ...request, own: true }));
  /* The table marks the watcher's own row, as it marks their own request. */
  snapshot.controls!.spectators = snapshot.controls!.spectators.map((spectator) =>
    spectator.name === PINECONE.name ? { ...spectator, own: true } : spectator
  );
  return seatsProps(snapshot, SPECTATOR_SEAT);
}

export const seatsPanelMeta = {
  ...panelMeta(PANEL_INFO.seats),
  component: SeatsPanel,
  args: seatsProps(),
};

/** A watcher of the game with seat 3 open: the Panel leads with their own way to ask for it, as the header's armchair opens it. */
export function spectatorOfferProps(): SeatsPanelProps {
  return {
    ...seatsProps(watchedSnapshot(), SPECTATOR_SEAT),
    seat: {
      eyebrow: 'You are watching',
      title: 'Take a seat in this game?',
      context: "One current player's approval seats you; until then you watch.",
      action: (
        <LabeledAction emphasis="strong" icon={<Armchair size={16} />} onClick={fn()}>
          Request seat 3
        </LabeledAction>
      ),
    },
  };
}

/** The watcher who asked: the Panel says their request waits, with Withdraw, above the request itself. */
export function spectatorRequestedProps(): SeatsPanelProps {
  return {
    ...ownRequestProps(),
    seat: {
      eyebrow: 'Seat requested',
      title: 'Waiting for a player to approve you',
      context: 'You asked for seat 3. Any current player can approve; until then you keep watching.',
      action: (
        <LabeledAction icon={<X size={16} />} onClick={fn()}>
          Withdraw
        </LabeledAction>
      ),
    },
  };
}

/** A watcher who is signed out, with seat 3 open: a seat needs an account, so the Panel asks them to log in, and counts them among those watching signed out. */
export function guestOfferProps(): SeatsPanelProps {
  return {
    ...seatsProps(watchedSnapshot(), SPECTATOR_SEAT),
    seat: {
      eyebrow: 'You are watching',
      title: 'Take a seat in this game?',
      context: "Log in to ask for one. One current player's approval then seats you.",
      action: (
        <LabeledAction emphasis="strong" icon={<LogIn size={16} />} onClick={fn()}>
          Log in
        </LabeledAction>
      ),
    },
  };
}
