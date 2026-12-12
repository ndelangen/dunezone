import { testingPreview } from '@sb/preview';
import { waitForFrame } from '@sb/storyWaits';
import { expect } from 'storybook/test';

import { gameMeta } from './game.stories.fixture';
import {
  holdNotices,
  liveSnapshot,
  noticeSetup,
  otherFactions,
  ownFaction,
  spectatorSetup,
  spectatorTableShown,
  tableShown,
  whisperAtTable,
} from './softNotices.stories.fixture';

/* What a private message shows the table along the bottom bar, in a game created to announce private messages. */
const meta = testingPreview.meta({
  ...gameMeta,
  title: 'Play/Whisper notices',
  loaders: [
    async () => {
      await import('../../../play/table/HostedTable');
    },
  ],
  decorators: [...gameMeta.decorators, holdNotices],
  beforeEach: noticeSetup((snapshot) => {
    snapshot.announceWhispers = true;
  }),
});

const threads = (canvasElement: HTMLElement) =>
  canvasElement.ownerDocument.querySelectorAll<SVGPathElement>('[data-whisper-threads] [data-whisper-thread]');

/* The viewer writes to another faction: one thread runs between their tokens in the bar, then goes. */
export const PrivateMessageDrawsAThread = meta.story({
  play: async ({ canvasElement }) => {
    await tableShown(canvasElement);
    const snapshot = liveSnapshot();
    await whisperAtTable(ownFaction(snapshot).id, otherFactions(snapshot)[0]!.id);
    const [thread] = await waitForFrame(
      () => {
        const shown = threads(canvasElement);
        if (shown.length !== 1) {
          throw new Error(`${shown.length} threads drawn.`);
        }
        return shown;
      },
      { timeout: 10_000 }
    );
    await expect(thread!.getAttribute('d')).toMatch(/^M .+ Q .+/);
    await waitForFrame(
      () => {
        if (threads(canvasElement).length) {
          throw new Error('The thread is still drawn.');
        }
      },
      { timeout: 10_000 }
    );
  },
});

/* A game that does not announce private messages draws nothing for them. */
export const NotAnnouncedDrawsNothing = meta.story({
  beforeEach: noticeSetup(),
  play: async ({ canvasElement }) => {
    await tableShown(canvasElement);
    const snapshot = liveSnapshot();
    await whisperAtTable(otherFactions(snapshot)[0]!.id, ownFaction(snapshot).id);
    await new Promise((resolve) => setTimeout(resolve, 500));
    await expect(threads(canvasElement)).toHaveLength(0);
  },
});

/* A spectator sees a thread between two seats too, and the notice in the table's chat, which has no composer for them. */
export const SpectatorSeesThreadAndNotice = meta.story({
  beforeEach: spectatorSetup((snapshot) => {
    snapshot.announceWhispers = true;
  }),
  play: async ({ canvasElement }) => {
    const page = await spectatorTableShown(canvasElement);
    const [from, to] = liveSnapshot().roster!.seats.flatMap((seat) => (seat.faction ? [seat.faction.id] : []));
    page.getByRole('button', { name: /^Table chat/ }).click();
    await page.findByText('You are watching. Only seated players write here.', undefined, { timeout: 10_000 });
    await whisperAtTable(from!, to!);
    await waitForFrame(
      () => {
        if (threads(canvasElement).length !== 1) {
          throw new Error('No thread drawn.');
        }
      },
      { timeout: 10_000 }
    );
    await waitForFrame(
      () => {
        if (!canvasElement.ownerDocument.querySelector('[data-whisper-line]')) {
          throw new Error('No whisper notice in the table chat.');
        }
      },
      { timeout: 10_000 }
    );
  },
});
