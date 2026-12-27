import preview from '@sb/preview';
import { expect, within } from 'storybook/test';

import { EIGHT_SKINS, onTheTable, SkinMenu } from './BoardSkinMenu.stories.fixture';

/*
 * The game menu's board skins, on two levels: one line naming the current skin, and behind it the skins as a list.
 * Each story is the menu open on one level, with only the skin entries in it.
 */
const meta = preview.meta({
  title: 'Play/Game menu/Board skin',
  component: SkinMenu,
  decorators: [onTheTable],
  parameters: { layout: 'fullscreen' },
  args: { initial: 'fancy', level: 'skins' },
});

/** The list for a game with no skins of its own: None and the three built-in ones, the current one marked. */
export const BuiltInSkins = meta.story({
  play: async ({ canvasElement }) => {
    const menu = within(canvasElement);
    await expect(await menu.findAllByRole('menuitemradio')).toHaveLength(4);
    await expect(menu.getByRole('menuitemradio', { name: 'Fancy' })).toBeChecked();
    await expect(menu.queryByText("This game's skins")).toBeNull();
  },
});

/**
 * The list for a game whose ruleset offers eight skins, the most it may: they follow under their own label, each with who made it.
 * The current skin is one of the game's own, and a long name wraps rather than being cut.
 */
export const GameSkins = meta.story({
  args: { offered: EIGHT_SKINS, initial: 'custom:salusa' },
  play: async ({ canvasElement }) => {
    const menu = within(canvasElement);
    await expect(await menu.findAllByRole('menuitemradio')).toHaveLength(12);
    await expect(menu.getByRole('menuitemradio', { name: 'Salusa Secundus by Count Fenring' })).toBeChecked();
    await expect(menu.getByText("This game's skins")).toBeVisible();
    const long = menu.getByText(/^The long shadows/);
    await expect(long.scrollWidth).toBeLessThanOrEqual(long.clientWidth);
  },
});

/** The first level: the menu's one Board skin line, showing the current skin's picture and name. */
export const MenuLine = meta.story({
  args: { offered: EIGHT_SKINS, initial: 'custom:salusa', level: 'settings' },
  play: async ({ canvasElement }) => {
    const line = await within(canvasElement).findByRole('menuitem', { name: /Board skin/ });
    await expect(line).toHaveTextContent('Salusa Secundus');
  },
});

const blogSkin = (id: string, name: string) => {
  const t = (terrain: string) => ({ url: `${location.origin}/user-images/${id}-${terrain}.jpg` });
  return { id, name, creator: null, textures: { sand: t('sand'), rock: t('rock'), stronghold: t('stronghold'), polar: t('polar') } };
};
export const BlogSkins = meta.story({
  args: {
    offered: [
      blogSkin('water', 'Waterworld'),
      blogSkin('hex', 'Battlemap'),
      blogSkin('space', 'Deep space'),
      blogSkin('synthwave', 'Synthwave'),
      blogSkin('blueprint', 'Blueprint'),
      blogSkin('forge', 'Giedi forge'),
      blogSkin('quilt', 'Knitted quilt'),
    ],
    initial: 'custom:space',
  },
});
