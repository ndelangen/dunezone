import preview from '@sb/preview';
import { snapshotFactionLabels } from '@shared/play/factionLabels';
import type { Decorator } from '@storybook/tanstack-react';
import { DarkSchemeIsland, darkSchemeIslandAttributes } from '@ui/surface/DarkSchemeIsland';
import type { CSSProperties } from 'react';
import { expect, fn, waitFor } from 'storybook/test';

import { playingSnapshot } from '../../routes/_app/play/product.stories.fixture';
import { snapshotFactionToken } from '../seats/FactionTokenFace';
import '../table/dune-play.css';
import { NoticeLifetime } from './noticeLifetime';
import { SoftNotices } from './SoftNotices';
import type { SoftNotice } from './SoftNotices';

/*
 * The toasts on their own, without the table under them: what every player is told when someone loads into the game box (#3052),
 * and when a spectator asks for a seat or a vote to remove a player starts (#3053).
 * What raises each at a live table, and what opening one does, is in the page stories under Play/Soft notifications.
 */

/* The six-seat story game: seat 4's faction is the one that loads, and the one the vote would remove. */
const snapshot = playingSnapshot('seat-2');
const names = snapshotFactionLabels(snapshot);
const faction = snapshot.roster!.seats.find((seat) => seat.id === 'seat-4')!.faction!;
const player = snapshot.controls!.players.find((entry) => entry.seat === 'seat-4')!.name;
const token = snapshotFactionToken(snapshot, faction.id, names);

const notice = (kind: SoftNotice['kind'], text: string, from: SoftNotice['from']): SoftNotice => ({
  id: kind,
  kind,
  text,
  from,
  at: 0,
});

/* A strip of the play shell's ground with no header above it, tall enough for a stack of toasts; they are held, so a capture never catches one fading. */
const onTheTableGround: Decorator = (Story) => (
  <DarkSchemeIsland>
    <div
      className="dune-play-shell"
      {...darkSchemeIslandAttributes}
      style={{ position: 'relative', height: '14rem', '--play-header-height': '0px' } as CSSProperties}
    >
      <NoticeLifetime value={Number.POSITIVE_INFINITY}>
        <Story />
      </NoticeLifetime>
    </div>
  </DarkSchemeIsland>
);

const meta = preview.meta({
  title: 'Play/Notices/Toasts',
  component: SoftNotices,
  decorators: [onTheTableGround],
  parameters: { layout: 'fullscreen' },
  args: { inert: false, onOpen: fn() },
});

/** Another player added to the game box: a soft toast with their faction's token says who added what. Opening it opens the game box. */
export const GameBoxAddition = meta.story({
  args: { notices: [notice('box', `${token.name} added HMS to the game box`, token)] },
  play: async ({ canvas }) => {
    await waitFor(() =>
      expect(canvas.getByRole('button', { name: `${token.name} added HMS to the game box` })).toBeVisible()
    );
  },
});

/** A spectator asks for a seat: the toast wears the brand edge of something that waits on the player. Opening it opens Seats & spectators. */
export const SeatRequested = meta.story({
  args: { notices: [notice('seat', 'IHasPinecone asks to sit at the table', null)] },
  play: async ({ canvas }) => {
    await waitFor(() =>
      expect(canvas.getByRole('button', { name: 'IHasPinecone asks to sit at the table' })).toBeVisible()
    );
  },
});

/** A vote to remove a player started: the toast names the player, beside the token of the faction they play. Opening it opens Seats & spectators. */
export const RemovalVoteStarted = meta.story({
  args: { notices: [notice('vote', `A vote to remove ${player} has started`, token)] },
  play: async ({ canvas }) => {
    await waitFor(() =>
      expect(canvas.getByRole('button', { name: `A vote to remove ${player} has started` })).toBeVisible()
    );
  },
});

/** The player the vote would remove is told it is about them. */
export const RemovalVoteOnYou = meta.story({
  args: { notices: [notice('vote', 'A vote to remove you has started', token)] },
  play: async ({ canvas }) => {
    await waitFor(() => expect(canvas.getByRole('button', { name: 'A vote to remove you has started' })).toBeVisible());
  },
});

/** Another player sent a bug report: the toast says who, and under it that the report shares the game's hidden cards publicly. */
export const BugReported = meta.story({
  args: {
    notices: [
      {
        ...notice('report', `${token.name} sent a bug report`, token),
        quote: "It shares this game's hidden cards publicly.",
      },
    ],
  },
  play: async ({ canvas }) => {
    await waitFor(() =>
      expect(canvas.getByRole('button', { name: new RegExp(`^${token.name} sent a bug report`, 'u') })).toBeVisible()
    );
    await expect(canvas.getByText("It shares this game's hidden cards publicly.")).toBeVisible();
  },
});
