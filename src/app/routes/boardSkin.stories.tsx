import preview from '@sb/preview';
import { expect } from 'storybook/test';

import { asset, db } from '@db/storybook';
import { storySkin } from '@app/widgets/board-skin-editor/BoardSkinEditor.stories.fixture';

import { findDetailFace, storyPage } from './assets.stories.fixture';
import { expectFieldValue } from './pagePlay';
import { pageStoryMeta } from './storybookConfig';

/*
 * The seed checks the skin as a save would, so its textures must sit on a delivery origin.
 * A local Storybook is one, and serves the images itself, so the board wears them there and in the test run.
 * A published Storybook is not, so there the skin names the public site, which has no such images, and the board stays grey; the editor's own stories show the textures everywhere.
 */
const withSkin = db((baseline) => {
  const local = ['localhost', '127.0.0.1'].includes(window.location.hostname);
  baseline.assets.push(asset({ type: 'skin', data: storySkin(local ? window.location.origin : 'https://dune.zone') }));
});

const meta = preview.meta({
  title: 'Assets/Board skin',
  ...pageStoryMeta,
  parameters: { ...pageStoryMeta.parameters, database: withSkin },
});

/** A skin's own page: its textures on the Arrakis board, with which image paints which terrain beside it. */
export const Skin = meta.story({
  args: { path: '/assets/skin/deep-desert' },
  play: async ({ canvasElement }) => {
    await expect(findDetailFace(canvasElement, 'Deep desert')).resolves.toBeVisible();
    const page = storyPage(canvasElement);
    await expect(page.getByRole('region', { name: 'Preview' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Textures' })).toBeVisible();
  },
});

/** The list of skins, each tile the skin on the board, with the skin kit's download beside Create in the header. */
export const Skins = meta.story({
  args: { path: '/assets/skin' },
  play: async ({ canvasElement }) => {
    const page = storyPage(canvasElement);
    await expect(page.findByRole('link', { name: /Deep desert/ }, { timeout: 30_000 })).resolves.toHaveAttribute(
      'href',
      '/assets/skin/deep-desert'
    );
    await expect(page.getByRole('link', { name: 'Download the skin kit' })).toHaveAttribute(
      'href',
      '/downloads/custom-skin-kit.zip'
    );
  },
});

/** A new skin on the workbench: the Identity chapter open with an empty name, the Textures chapter beside it and the board in grey. */
export const CreateSkin = meta.story({
  args: { path: '/assets/skin/create' },
  play: async ({ canvasElement }) => {
    await expectFieldValue(canvasElement, 'Name', '');
    const page = storyPage(canvasElement);
    await expect(page.getByRole('tab', { name: 'Textures' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'New skin on the Arrakis board' })).toBeVisible();
  },
});
