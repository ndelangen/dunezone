import preview from '@sb/preview';
import { expect, waitFor, within } from 'storybook/test';

import { RadialMenu } from './RadialMenu';
import { closeRing, DECK_ACTIONS, LOOSE_CARD_ACTIONS } from './RadialMenu.stories.fixture';

const meta = preview.meta({
  component: RadialMenu,
  parameters: { layout: 'fullscreen' },
  args: {
    name: 'Deck actions',
    hub: '12 cards',
    x: 360,
    y: 260,
    onClose: closeRing,
    actions: DECK_ACTIONS,
  },
  render: (args) => (
    <div style={{ height: '100vh', background: '#2a1d12' }}>
      <RadialMenu {...args} />
    </div>
  ),
});

/** A deck's ring: one round action per direction, the card count beside it, and delete held top left. */
export const Deck = meta.story({
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const menu = await page.findByRole('menu', { name: 'Deck actions' });
    await expect(menu).toHaveFocus();
    /* The ring opens with a short scale-in, so its items read as visible once that settles. */
    await waitFor(() => expect(page.getByRole('menuitem', { name: 'Shuffle' })).toBeVisible());
  },
});

/**
 * A loose card's ring with seven actions: the ring makes a seventh place instead of laying one item over another.
 * "Return to the game box" sits beside the held delete, which stays last, top left.
 */
export const SevenActions = meta.story({
  args: { hub: '1 card', actions: LOOSE_CARD_ACTIONS },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const back = await page.findByRole('menuitem', { name: 'Return to the game box' });
    await waitFor(() => expect(back).toBeVisible());
    const remove = page.getByRole('menuitem', { name: 'Hold to delete permanently' });
    const centre = (item: HTMLElement) => {
      const rect = item.getBoundingClientRect();
      return [rect.left + rect.width / 2, rect.top + rect.height / 2] as const;
    };
    const [backX, backY] = centre(back);
    const [removeX, removeY] = centre(remove);
    /* The two never share a place: their centres are at least an item's width apart. */
    await expect(Math.hypot(backX - removeX, backY - removeY)).toBeGreaterThan(50);
  },
});
