import preview from '@sb/preview';
import { expect } from 'storybook/test';

import {
  emptySnapshot,
  guestOfferProps,
  guestsSnapshot,
  observerProps,
  ownRequestProps,
  requestAndVoteSnapshot,
  requestSnapshot,
  seatsPanelMeta,
  seatsProps,
  spectatorOfferProps,
  spectatorRequestedProps,
  votedOnProps,
  voteSnapshot,
} from './SeatsPanel.stories.fixture';

/*
 * The Seats & spectators panel on its own, as seat 2 sees a six-seat game mid-play with seat 3 given up:
 * how the seats stand, any spectator's request for the open seat, any vote to remove a player, and who is watching. Each story shows one state.
 */
const meta = preview.meta({ ...seatsPanelMeta, title: 'Play/Panels/Seats & spectators' });

/** Two signed-in spectators by name and avatar, and three more watching signed out, only counted. */
export const Watched = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Spectators · 5')).toBeVisible();
    await expect(canvas.getByText('3 more watching signed out')).toBeVisible();
  },
});

/** IHasPinecone asks for seat 3: the request leads the panel, with the one Approve a player needs. */
export const SeatRequested = meta.story({
  args: seatsProps(requestSnapshot()),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('region', { name: 'Seat requests' })).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Approve IHasPinecone' })).toBeVisible();
  },
});

/** A vote to remove a player is running (#3053): the panel names who, says how far the vote is from a decision, and opens their faction information, where the ballots are cast. */
export const VoteRunning = meta.story({
  args: seatsProps(voteSnapshot()),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('region', { name: 'Removal votes' })).toBeVisible();
    await expect(canvas.getByText('2 more Remove or 2 more Keep to decide.')).toBeVisible();
  },
});

/** A pending seat request and a running vote together, as the panel shows them when it opens by itself for every player: the request first, then the vote. */
export const RequestAndVote = meta.story({
  args: seatsProps(requestAndVoteSnapshot()),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Approve IHasPinecone' })).toBeVisible();
    await expect(canvas.getByRole('region', { name: 'Removal votes' })).toBeVisible();
  },
});

/** The player a vote would remove reads it as a vote on themselves. */
export const VoteOnYou = meta.story({
  args: votedOnProps(),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Open the vote on you' })).toBeVisible();
  },
});

/** An observer sees the same request and who is watching, and no buttons at all, not even greyed-out ones. */
export const Observer = meta.story({
  args: observerProps(),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('region', { name: 'Seat requests' })).toBeVisible();
    await expect(canvas.queryByRole('button', { name: /Approve/ })).toBeNull();
  },
});

/** The spectator who asked sees their own request marked as theirs, with nothing to approve. */
export const OwnRequest = meta.story({
  args: ownRequestProps(),
  play: async ({ canvas }) => {
    await expect(canvas.getAllByText(/\(you\)/)).toHaveLength(2);
    await expect(canvas.queryByRole('button', { name: /Approve/ })).toBeNull();
  },
});

/** A watcher with a seat open: the Panel leads with their own request, which the header's armchair opens it on. */
export const SpectatorTakesASeat = meta.story({
  args: spectatorOfferProps(),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('region', { name: 'You are watching' })).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Request seat 3' })).toBeVisible();
  },
});

/** The watcher who asked reads that their request waits, and can withdraw it. */
export const SpectatorRequested = meta.story({
  args: spectatorRequestedProps(),
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Waiting for a player to approve you')).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Withdraw' })).toBeVisible();
  },
});

/** A watcher who is signed out sees what any watcher sees; a seat needs an account, so their way to one is to log in (Norbert, 2026-12-14). */
export const SignedOutWatcher = meta.story({
  args: guestOfferProps(),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('region', { name: 'You are watching' })).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Log in' })).toBeVisible();
    await expect(canvas.queryByRole('button', { name: /Request/ })).toBeNull();
  },
});

/** Only signed-out watchers: they are counted, and nobody is named. */
export const SignedOutOnly = meta.story({
  args: seatsProps(guestsSnapshot()),
  play: async ({ canvas }) => {
    await expect(canvas.getByText('2 watching signed out')).toBeVisible();
  },
});

/** Nobody is watching. */
export const NobodyWatching = meta.story({
  args: seatsProps(emptySnapshot()),
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Nobody is watching.')).toBeVisible();
  },
});
