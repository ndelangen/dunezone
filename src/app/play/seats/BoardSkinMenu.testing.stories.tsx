import { testingPreview } from '@sb/preview';
import { expect, userEvent, within } from 'storybook/test';

import { EIGHT_SKINS, onTheTable, SkinMenu, THREE_SKINS } from './BoardSkinMenu.stories.fixture';

const meta = testingPreview.meta({
  title: 'Play/Game menu/Board skin',
  component: SkinMenu,
  decorators: [onTheTable],
  parameters: { layout: 'fullscreen' },
  args: { offered: THREE_SKINS, initial: 'gf9', level: 'settings' },
});

/** The line opens the list, a pick moves the mark, and the way back shows the line naming the new skin. */
export const PicksAGameSkin = meta.story({
  play: async ({ canvasElement }) => {
    const menu = within(canvasElement);
    await userEvent.click(await menu.findByRole('menuitem', { name: /Board skin/ }));
    await expect(await menu.findByRole('menuitemradio', { name: 'GF9' })).toBeChecked();
    await userEvent.click(menu.getByRole('menuitemradio', { name: 'Caladan tides by Gurney' }));
    await expect(menu.getByRole('menuitemradio', { name: 'Caladan tides by Gurney' })).toBeChecked();
    await expect(menu.getByRole('menuitemradio', { name: 'GF9' })).not.toBeChecked();
    /* A skin whose creator has no name shows none. */
    await expect(menu.getByRole('menuitemradio', { name: 'Old parchment' })).toBeVisible();
    await userEvent.click(menu.getByRole('menuitem', { name: 'Board skin' }));
    await expect(await menu.findByRole('menuitem', { name: /Board skin/ })).toHaveTextContent('Caladan tides');
  },
});

/** A viewer whose last skin this game does not offer sees the default, no skin, marked. */
export const LastSkinNotOffered = meta.story({
  args: { initial: 'custom:elsewhere', level: 'skins' },
  play: async ({ canvasElement }) => {
    await expect(await within(canvasElement).findByRole('menuitemradio', { name: 'None' })).toBeChecked();
  },
});

/** A current skin with a long name wraps on the menu's line, inside the window, rather than being cut. */
export const LongNameOnTheLine = meta.story({
  args: { offered: EIGHT_SKINS, initial: 'custom:long' },
  play: async ({ canvasElement }) => {
    const name = await within(canvasElement).findByText(/^The long shadows/);
    await expect(name.scrollWidth).toBeLessThanOrEqual(name.clientWidth);
    await expect(name.getBoundingClientRect().right).toBeLessThanOrEqual(
      canvasElement.ownerDocument.documentElement.clientWidth
    );
  },
});
