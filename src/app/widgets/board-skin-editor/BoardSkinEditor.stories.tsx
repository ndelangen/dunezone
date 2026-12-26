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

/** A new skin: no name and no textures, each terrain a flat grey so the board's shape still reads. */
export const NewSkin = meta.story({ args: { nameField: nameField(''), draft: EMPTY_SKIN_DRAFT } });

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

/* PROTOTYPE: three places the editor could offer the skin kit. Small copies of the kit's examples sit under `.storybook/static/skin-kit`. */
const kitExamples = {
  sand: '/skin-kit/sand.jpg',
  rock: '/skin-kit/rock.jpg',
  stronghold: '/skin-kit/stronghold.jpg',
  polar: '/skin-kit/polar.jpg',
};

/** Kit A: the Textures chapter opens with the kit's four example pictures and its download, above the fields they fill. */
export const KitA = meta.story({
  args: { nameField: nameField(''), draft: EMPTY_SKIN_DRAFT, kitPlacement: 'examples' as const, kitExamples },
});

/** Kit B: the download is a worded action under the board, with a line saying what is in the kit. */
export const KitB = meta.story({
  args: { nameField: nameField(''), draft: EMPTY_SKIN_DRAFT, kitPlacement: 'rail' as const },
});

/** Kit C: a new skin opens with a notice that offers the kit, which leaves once the required textures are in. */
export const KitC = meta.story({
  args: { nameField: nameField(''), draft: EMPTY_SKIN_DRAFT, kitPlacement: 'starter' as const },
});
