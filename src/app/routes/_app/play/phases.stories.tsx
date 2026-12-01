import preview from '@sb/preview';
import { expect, waitFor, within } from 'storybook/test';

import { openPanel, WAIT } from './controls.stories.fixture';
import { gameMeta, install } from './game.stories.fixture';
import { factionPhaseSnapshot, spiceBlowSnapshot } from './phases.stories.fixture';
import { productTransport } from './product.stories.fixture';

const meta = preview.meta({
  ...gameMeta,
  title: 'Play/Phases',
  /* The stories load the table chunk before they render, so its cold first load falls outside their first wait (#1302). */
  loaders: [
    async () => {
      await import('../../../play/table/HostedTable');
    },
  ],
});

export const FactionPhaseReadiness = meta.story({
  beforeEach: install(() => productTransport('seat-2', factionPhaseSnapshot(true))),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await waitFor(() => expect(page.getByRole('button', { name: /^Ready$/ })).toBeVisible(), { timeout: 30_000 });
    const header = canvasElement.ownerDocument.querySelector('.seated-header') as HTMLElement;
    await expect(within(header).getByText('Guild negotiations')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Next phase' })).toBeDisabled();
  },
});

/**
 * Spice Blow with a spice card face up: the Phase panel offers "Spawn spice of open cards", which places the spice of every face-up spice card.
 * The panel opens by itself when the game moves into Spice Blow;
 * a table loaded mid-phase, as here, leaves the panels alone, so the story opens it.
 */
export const SpiceBlowCardFaceUp = meta.story({
  beforeEach: install(() => productTransport('seat-2', spiceBlowSnapshot(true))),
  play: async ({ canvasElement }) => {
    const page = await openPanel(canvasElement, 'Phase');
    const spawn = await page.findByRole('button', { name: 'Spawn spice of open cards' }, WAIT);
    await expect(spawn).not.toHaveAttribute('aria-disabled');
  },
});

/** Spice Blow with no spice card face up: the button is there, disabled, and says a card has to be turned up first. */
export const SpiceBlowNoCardFaceUp = meta.story({
  beforeEach: install(() => productTransport('seat-2', spiceBlowSnapshot(false))),
  play: async ({ canvasElement }) => {
    const page = await openPanel(canvasElement, 'Phase');
    const spawn = await page.findByRole('button', { name: 'Spawn spice of open cards' }, WAIT);
    await expect(spawn).toHaveAttribute('aria-disabled', 'true');
    await expect(spawn).toHaveAccessibleDescription('Turn a spice card face up first.');
  },
});
