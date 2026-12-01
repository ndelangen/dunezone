import { testingPreview } from '@sb/preview';
import { expect, userEvent, within } from 'storybook/test';

import { SharedInventoryPanel } from './SharedInventoryPanel';
import { discoveryArgs, inventoryArgs, inPanel } from './SharedInventoryPanel.stories.fixture';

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

/** Requests stay at the top while the game box's shelves scroll. */
export const RequestsStayVisible = meta.story({
  args: { requests: <div data-test-request>Pending approval</div> },
  play: async ({ canvasElement }) => {
    const request = canvasElement.querySelector<HTMLElement>('[data-test-request]')!;
    const scroll = request.closest<HTMLElement>('[class*="body_"]')!;
    scroll.style.maxHeight = '180px';
    const before = request.getBoundingClientRect().top;
    scroll.scrollTop = 200;
    await expect(scroll.scrollTop).toBeGreaterThan(0);
    await expect(Math.abs(request.getBoundingClientRect().top - before)).toBeLessThan(2);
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
