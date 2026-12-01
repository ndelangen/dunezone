import { testingPreview } from '@sb/preview';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import { openControl, panelNamed } from '../../routes/_app/play/controls.stories.fixture';
import { gameMeta, install } from '../../routes/_app/play/game.stories.fixture';
import { productTransport } from '../../routes/_app/play/product.stories.fixture';
import { openTableSettings } from '../../routes/_app/play/table.stories.fixture';
import { setPanelDock } from './panelDockChoice';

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
    /* A count follows the name while the hand has changes the viewer has not seen. */
    const hand = icons.getByRole('button', { name: /^Show Hand & spice/ });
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
    await expect(icons.getByRole('button', { name: 'Show Logs' })).toBeVisible();
    await expect(icons.queryByRole('button', { name: /^Show Hand & spice/ })).toBeNull();
    await expect(icons.queryByRole('button', { name: 'Show Private side-table' })).toBeNull();
  },
});

/** The chats and the keyboard shortcuts keep their own ways in, so the dock has no icon for either. */
export const NoChatOrShortcutsIcon = meta.story({
  beforeEach: install(() => productTransport('seat-2')),
  play: async ({ canvasElement }) => {
    const { icons } = await dock(canvasElement);
    await expect(icons.getByRole('button', { name: /^Show Hand & spice/ })).toBeVisible();
    await expect(icons.queryByRole('button', { name: /Table chat/ })).toBeNull();
    await expect(icons.queryByRole('button', { name: /Keyboard shortcuts/ })).toBeNull();
  },
});

/** One Logs icon opens the one Logs Panel, and its select moves between the logs. */
export const LogsIconOpensTheLogs = meta.story({
  beforeEach: install(() => productTransport('seat-2')),
  play: async ({ canvasElement }) => {
    const { page, icons } = await dock(canvasElement);
    await expect(icons.queryByRole('button', { name: 'Show Game log' })).toBeNull();
    await userEvent.click(icons.getByRole('button', { name: 'Show Logs' }));
    const frame = within(await waitFor(() => panelNamed(page, 'Logs') ?? Promise.reject(new Error('No Logs.'))));
    await expect(await frame.findByRole('region', { name: 'Game log' })).toBeVisible();
    await userEvent.click(frame.getByRole('combobox', { name: 'Log on show' }));
    await userEvent.click(await page.findByRole('option', { name: 'Audit' }));
    await expect(await frame.findByRole('region', { name: 'Audit log' })).toBeVisible();
  },
});

/** A log found by its own name in the compass opens the Logs Panel at that log, and another name moves the open Panel there. */
export const SearchOpensLogsAtALog = meta.story({
  beforeEach: install(() => productTransport('seat-2')),
  play: async ({ canvasElement }) => {
    const { page } = await dock(canvasElement);
    await openControl(page, 'Battles');
    const frame = within(panelNamed(page, 'Logs')!);
    await expect(await frame.findByRole('region', { name: 'Battle results' })).toBeVisible();
    await expect(frame.getByRole('combobox', { name: 'Log on show' })).toHaveValue('Battles');
    await openControl(page, 'Spice transfers');
    await expect(await frame.findByRole('region', { name: 'Public spice transfers' })).toBeVisible();
  },
});

/** Panel dock unchecked in the game menu takes the dock off the table, and checked again brings it back. */
export const GameMenuTurnsItOff = meta.story({
  beforeEach: [
    install(() => productTransport('seat-2')),
    () => {
      setPanelDock(true);
      return () => setPanelDock(true);
    },
  ],
  play: async ({ canvasElement }) => {
    const { page } = await dock(canvasElement);
    await openTableSettings(canvasElement);
    const item = page.getByRole('menuitemcheckbox', { name: 'Panel dock' });
    await expect(item).toBeChecked();
    await userEvent.click(item);
    await waitFor(() => expect(page.queryByRole('navigation', { name: 'Panels' })).toBeNull());
    await expect(canvasElement.ownerDocument.querySelector('[data-panel-dock]')).toBeNull();
    await userEvent.click(item);
    await expect(await page.findByRole('navigation', { name: 'Panels' })).toBeVisible();
  },
});
