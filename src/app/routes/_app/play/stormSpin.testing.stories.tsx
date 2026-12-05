import { testingPreview } from '@sb/preview';
import { STORM_SPIN_MS } from '@shared/play/stormSpin';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import { gameMeta, install } from './game.stories.fixture';
import { chapter } from './journey.stories.fixture';
import { openTab, waitForPlayCamera } from './playing.stories.fixture';
import { sandbox, sandboxReady, sandboxTransport } from './sandbox.stories.fixture';

const meta = testingPreview.meta({
  ...gameMeta,
  title: 'Play/Storm spin',
  globals: { motion: 'on' },
  beforeEach: install(() => sandboxTransport({ start: chapter('Turn 1: Storm') - 1, seat: 'seat-1' })),
  /* The stories load the table chunk before they render, so its cold first load falls outside their first wait (#1302). */
  loaders: [
    async () => {
      await import('../../../play/table/HostedTable');
    },
  ],
});

async function readyTable(canvasElement: HTMLElement) {
  const document = canvasElement.ownerDocument;
  await sandboxReady(within(document.body));
  await waitFor(() => expect(document.querySelector('[data-scene-ready="true"] canvas')).not.toBeNull(), {
    timeout: 30_000,
  });
  await waitForPlayCamera(document);
  return sandbox.table!;
}

const newestEvent = () => sandbox.table!.frame().snapshot.table.events[0];

/* A beat longer than the spin, so the marker rests on its sector before the next placement. */
const PLACE_EVERY_MS = STORM_SPIN_MS + 1500;
let placing: ReturnType<typeof setInterval> | undefined;
let placements = 0;

/* The room draws a sector as it does for the Place storm randomly action. */
function placeStormRandomly() {
  const table = sandbox.table;
  if (!sandbox.transport?.connected() || !table) {
    return;
  }
  table.receive({
    type: 'command',
    commandId: `storm-spin-${++placements}`,
    expectedRevision: table.room.snapshot.revision,
    action: { kind: 'storm-random' },
  });
}

/**
 * The room places the storm at random again and again, as the Place storm randomly action does.
 * Each time the storm marker spins around the board like a roulette wheel for two seconds, fast and then easing out, and settles on the drawn sector;
 * with sound on, each sector it passes ticks softly.
 * Every viewer sees the spin, since the drawn sector is the table's own state (#3049).
 * By hand: set Motion to reduce in the toolbar and the marker moves straight to its sector, as every storm move does.
 */
export const Spinning = meta.story({
  beforeEach: () => () => {
    clearInterval(placing);
    placing = undefined;
  },
  play: async ({ canvasElement }) => {
    const table = await readyTable(canvasElement);
    placeStormRandomly();
    await waitFor(() => expect(newestEvent()?.command).toBe('storm-random'));
    await expect(table.refusal).toBeUndefined();
    clearInterval(placing);
    placing = setInterval(placeStormRandomly, PLACE_EVERY_MS);
  },
});

/**
 * Seat 1 presses Place storm randomly in the Phase panel.
 * While the marker spins the action cannot be used and says why, and after two seconds it can be used again.
 */
export const ActionCoolsDown = meta.story({
  play: async ({ canvasElement }) => {
    await readyTable(canvasElement);
    const page = within(canvasElement.ownerDocument.body);
    await openTab(page, 'Phase');
    const action = await page.findByRole('button', { name: 'Place storm randomly' }, { timeout: 30_000 });
    await expect(action).not.toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(action);
    await expect(action).toHaveAttribute('aria-disabled', 'true');
    await expect(action).toHaveAccessibleDescription('The storm is still settling from the last random placement.');
    await waitFor(() => expect(newestEvent()?.command).toBe('storm-random'));
    await waitFor(() => expect(action).not.toHaveAttribute('aria-disabled', 'true'), {
      timeout: STORM_SPIN_MS + 3000,
    });
  },
});
