import { testingPreview } from '@sb/preview';
import { expect, userEvent, within } from 'storybook/test';

import { SharedInventoryPanel } from './SharedInventoryPanel';
import {
  addToBox,
  directLoadArgs,
  discoveryArgs,
  hiddenArgs,
  hideShelf,
  inventoryArgs,
  inPanel,
} from './SharedInventoryPanel.stories.fixture';

const meta = testingPreview.meta({
  title: 'Play/Panels/Game box',
  component: SharedInventoryPanel,
  decorators: [inPanel],
  args: inventoryArgs(),
});

/** A shelf's + asks for the catalogue on that shelf alone, and the tech token shelf's draw asks for a random token. */
export const ShelfActions = meta.story({
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Add tech tokens from the catalogue' }));
    await expect(args.inventory.catalogue?.toggleShelf).toHaveBeenCalledWith(
      expect.objectContaining({ key: 'token-tech', spawnType: 'token-tech' })
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Draw random tech token' }));
    await expect(args.inventory.draw.run).toHaveBeenCalledOnce();
  },
});

/** Each back the Discovery tokens share has its own draw on the disc token shelf, named by which back it is; without such tokens the shelf has none. */
export const DiscoveryDraws = meta.story({
  args: discoveryArgs(),
  play: async ({ args, canvasElement }) => {
    const shelf = within(within(canvasElement).getByRole('region', { name: 'Disc tokens' }));
    await userEvent.click(shelf.getByRole('button', { name: 'Draw random discovery token, back 2 of 2' }));
    await expect(args.inventory.discoveryDraws[1]!.run).toHaveBeenCalledOnce();
    await expect(args.inventory.discoveryDraws[0]!.run).not.toHaveBeenCalled();
    await expect(shelf.getAllByRole('button', { name: /^Draw random discovery token/ })).toHaveLength(2);
  },
});

/** A token returned face down is not named in the game box (it shows its back there), so the box never reveals a secret draw. */
export const FaceDownTokenShowsBack = meta.story({
  args: discoveryArgs(['discovery-shrine']),
  play: async ({ canvasElement }) => {
    const shelf = within(within(canvasElement).getByRole('region', { name: 'Disc tokens' }));
    await expect(shelf.getByRole('button', { name: 'Drag Disc token onto the table' })).toBeVisible();
    await expect(shelf.queryByRole('button', { name: 'Drag Shrine onto the table' })).toBeNull();
    await expect(shelf.getByRole('button', { name: 'Drag Cistern onto the table' })).toBeVisible();
  },
});

/** Copies of one token are no random draw: the faction tokens alone leave the disc token shelf without one. */
export const NoDiscoveryDrawForCopies = meta.story({
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('region', { name: 'Disc tokens' })).toBeVisible();
    await expect(within(canvasElement).queryByRole('button', { name: /^Draw random discovery token/ })).toBeNull();
  },
});

/** Add loads the checked asset at once: one press, and nothing to request, approve or dismiss. */
export const AddsWithoutApproval = meta.story({
  args: directLoadArgs(),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    addToBox.mockClear();
    await expect(canvas.queryByRole('button', { name: /Request|Approve|Dismiss/ })).toBeNull();
    await userEvent.click(canvas.getByRole('button', { name: 'Add to the game box' }));
    await expect(addToBox).toHaveBeenCalledOnce();
  },
});

/** An observer only looks: the shelves and their pieces show, with no add, draw or drag handle, not even greyed. */
export const ObserverSeesNoActions = meta.story({
  args: { inventory: { ...inventoryArgs().inventory, observing: true } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const shelf = canvas.getByRole('region', { name: 'Tech tokens' });
    await expect(shelf).toBeVisible();
    await expect(within(shelf).getAllByRole('group').length).toBeGreaterThan(0);
    await expect(within(shelf).queryAllByRole('button')).toHaveLength(0);
    await expect(canvas.queryByRole('button', { name: /from the catalogue|Draw random|onto the table/ })).toBeNull();
  },
});

/** Hide turns a shelf's tokens face down, and pressed turns them face up again; the faction tokens on the disc shelf are no draw, so they leave it alone. */
export const HideShelves = meta.story({
  args: discoveryArgs(),
  play: async ({ canvasElement }) => {
    hideShelf.mockClear();
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Hide which tech tokens are left' }));
    await expect(hideShelf).toHaveBeenLastCalledWith('token-tech', true);
    await userEvent.click(canvas.getByRole('button', { name: 'Hide which discovery tokens are left' }));
    await expect(hideShelf).toHaveBeenLastCalledWith('token-disc', true);
  },
});

/** Once hidden, Hide reads pressed and turns them back; the draws are still there. */
export const HiddenShelfShowsAgain = meta.story({
  args: hiddenArgs('token-disc'),
  play: async ({ canvasElement }) => {
    hideShelf.mockClear();
    const shelf = within(within(canvasElement).getByRole('region', { name: 'Disc tokens' }));
    const hide = shelf.getByRole('button', { name: 'Hide which discovery tokens are left' });
    await expect(hide).toHaveAttribute('aria-pressed', 'true');
    await expect(shelf.queryByRole('button', { name: 'Drag Shrine onto the table' })).toBeNull();
    await expect(shelf.getAllByRole('button', { name: /^Draw random discovery token/ })).toHaveLength(2);
    await userEvent.click(hide);
    await expect(hideShelf).toHaveBeenLastCalledWith('token-disc', false);
  },
});
