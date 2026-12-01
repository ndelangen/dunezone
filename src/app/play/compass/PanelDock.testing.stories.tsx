import { testingPreview } from '@sb/preview';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import { panelNamed } from '../../routes/_app/play/controls.stories.fixture';
import { gameMeta, install } from '../../routes/_app/play/game.stories.fixture';
import { productTransport } from '../../routes/_app/play/product.stories.fixture';

const meta = testingPreview.meta({
  ...gameMeta,
  title: 'Play/Panel dock',
  globals: { motion: 'reduce' },
  beforeEach: [
    () => {
      const previous = localStorage.getItem('dunezone-compass:slots');
      localStorage.removeItem('dunezone-compass:slots');
      return () => {
        if (previous === null) {
          localStorage.removeItem('dunezone-compass:slots');
        } else {
          localStorage.setItem('dunezone-compass:slots', previous);
        }
      };
    },
  ],
});

async function dock(canvasElement: HTMLElement) {
  const page = within(canvasElement.ownerDocument.body);
  const nav = await page.findByRole('navigation', { name: 'Panels' }, { timeout: 30_000 });
  return { page, icons: within(nav) };
}

/** An icon opens its Panel and shows as open; pressed again it closes the Panel. */
export const IconTogglesItsPanel = meta.story({
  beforeEach: install(() => productTransport('seat-2')),
  play: async ({ canvasElement }) => {
    const { page, icons } = await dock(canvasElement);
    const hand = icons.getByRole('button', { name: 'Show Hand & spice' });
    await expect(hand).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(hand);
    await waitFor(() => expect(panelNamed(page, 'Hand & spice')).not.toBeNull());
    await expect(hand).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(hand);
    await waitFor(() => expect(panelNamed(page, 'Hand & spice')).toBeNull());
    await expect(hand).toHaveAttribute('aria-pressed', 'false');
  },
});

/** A spectator's dock leaves out the Panels only a seated player has. */
export const SpectatorHasNoPrivatePanels = meta.story({
  beforeEach: install(() => productTransport('neutral')),
  play: async ({ canvasElement }) => {
    const { icons } = await dock(canvasElement);
    await expect(icons.getByRole('button', { name: 'Show Game log' })).toBeVisible();
    await expect(icons.queryByRole('button', { name: 'Show Hand & spice' })).toBeNull();
    await expect(icons.queryByRole('button', { name: 'Show Private side-table' })).toBeNull();
  },
});
