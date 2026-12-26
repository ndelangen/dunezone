import { TextInput } from '@mantine/core';
import preview from '@sb/preview';
import { expect, fn, within } from 'storybook/test';

import { BoardSkinEditor, EMPTY_SKIN_DRAFT, skinDraftOf } from './BoardSkinEditor';
import type { SkinDraft } from './BoardSkinEditor';
import { storySkin } from './BoardSkinEditor.stories.fixture';

const { polar, ...withoutPolar } = storySkin().textures;
const filled = skinDraftOf({ name: 'Deep desert', textures: withoutPolar });

function withSand(update: Partial<SkinDraft['textures']['sand']>): SkinDraft {
  return {
    ...filled,
    textures: { ...filled.textures, sand: { ...filled.textures.sand, stored: null, ...update } },
  };
}

function nameField(name: string) {
  return <TextInput aria-label="Name" value={name} readOnly />;
}

const meta = preview.meta({
  component: BoardSkinEditor,
  parameters: { layout: 'padded' },
  args: {
    nameField: nameField('Deep desert'),
    draft: filled,
    chapter: 'textures' as const,
    onChapterChange: fn(),
    onSettle: fn(),
    onAddressChange: fn(),
    onAddressSettle: fn(),
  },
});

/** A saved skin: sand, rock and stronghold each wear their image, and the empty polar slot wears the sand. */
export const PolarUsesSand = meta.story({
  play: async ({ canvasElement }) => {
    const page = within(canvasElement);
    await expect(page.getByRole('img', { name: 'Deep desert on the Arrakis board' })).toBeVisible();
    await expect(page.getByRole('textbox', { name: 'Sand' })).toHaveValue('https://textures.example/sand-ripples.jpg');
    await expect(page.getByRole('textbox', { name: 'Polar' })).toHaveValue('');
  },
});

/** The Identity chapter, where the skin is named; the board stays beside it. */
export const Identity = meta.story({
  args: { chapter: 'identity' as const },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement);
    await expect(page.getByRole('tab', { name: 'Identity' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue('Deep desert');
    await expect(page.queryByRole('textbox', { name: 'Sand' })).toBeNull();
  },
});

/** A new skin: no name and no textures, each terrain a flat grey so the board's shape still reads, under the kit's four examples and its download. */
export const NewSkin = meta.story({
  args: { nameField: nameField(''), draft: EMPTY_SKIN_DRAFT },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement);
    await expect(page.getByRole('list', { name: 'Example textures in the skin kit' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Download the skin kit' })).toHaveAttribute(
      'href',
      '/downloads/custom-skin-kit.zip'
    );
  },
});

/** Every slot filled, the polar sink with an image of its own. */
export const OwnPolarTexture = meta.story({
  args: { draft: skinDraftOf({ name: 'Deep desert', textures: { ...withoutPolar, polar } }) },
});

/** A pasted sand address whose copy is being stored: the board waits in grey and the field says so. */
export const StoringSand = meta.story({
  args: { draft: withSand({ storing: true }) },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByRole('status')).toHaveTextContent('Storing a copy');
  },
});

/** A sand address whose image could not be stored: the refusal sits under its field. */
export const SandRefused = meta.story({
  args: { draft: withSand({ failure: 'The texture image could not be fetched' }) },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('The texture image could not be fetched')).toBeVisible();
  },
});
