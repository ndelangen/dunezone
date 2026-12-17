import preview from '@sb/preview';
import { expect, fn } from 'storybook/test';

import { InterfaceSizeSlider } from './InterfaceSize';
import { AtInterfaceSize } from './InterfaceSize.stories.fixture';

/*
 * The game menu's "Interface size" setting on its own, drawn at the size it stands at.
 * Each story is one size: the setting itself grows and shrinks with the rest of the Play interface.
 */
const meta = preview.meta({
  title: 'Play/Game menu/Interface size',
  component: InterfaceSizeSlider,
  decorators: [
    (Story, { args }) => (
      <AtInterfaceSize size={args.size}>
        <Story />
      </AtInterfaceSize>
    ),
  ],
  parameters: { layout: 'padded' },
  args: { size: 1, onCommit: fn() },
});

/** The screen's own size: 100%, the mark in the slider every other size is measured from. */
export const Default = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('slider', { name: 'Interface size' })).toHaveAttribute('aria-valuetext', '100%');
  },
});

/** The largest size, 150%: the thumb at the far end, and the setting itself half as large again. */
export const Largest = meta.story({
  args: { size: 1.5 },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('slider', { name: 'Interface size' })).toHaveAttribute('aria-valuetext', '150%');
  },
});

/** The smallest size, 80%. */
export const Smallest = meta.story({
  args: { size: 0.8 },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('slider', { name: 'Interface size' })).toHaveAttribute('aria-valuetext', '80%');
  },
});
