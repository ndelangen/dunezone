import preview from '@sb/preview';
import { expect, fn } from 'storybook/test';

import { CameraTiltSetting } from './CameraTiltControl';

/*
 * The "Camera tilt" setting on its own, as the camera button in the table's top right opens it.
 * Each story is one tilt: the named ones at the ends and in the middle, and one in between that has no name.
 */
const meta = preview.meta({
  title: 'Play/Header/Camera tilt',
  component: CameraTiltSetting,
  parameters: { layout: 'padded' },
  args: { tilt: 0, onChange: fn() },
});

/** The approved table angle, where a table opens. */
export const Tilted = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('slider', { name: 'Camera tilt' })).toHaveAttribute('aria-valuetext', 'Tilted');
  },
});

/** Halfway between tilted and straight down. */
export const Halfway = meta.story({
  args: { tilt: 0.5 },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('slider', { name: 'Camera tilt' })).toHaveAttribute('aria-valuetext', 'Halfway');
  },
});

/** A tilt between the named ones reads as how far toward top-down it is. */
export const InBetween = meta.story({
  args: { tilt: 0.35 },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('slider', { name: 'Camera tilt' })).toHaveAttribute('aria-valuetext', '35%');
  },
});

/** Straight down on the table. */
export const TopDown = meta.story({
  args: { tilt: 1 },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('slider', { name: 'Camera tilt' })).toHaveAttribute('aria-valuetext', 'Top-down');
  },
});
