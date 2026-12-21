import { Box } from '@mantine/core';
import preview from '@sb/preview';
import { waitForFrame } from '@sb/storyWaits';
import { useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';

import type { BackgroundData } from '@game/data/backgrounds';

import { BackgroundComposer, emptyBackgroundModeMemory } from './BackgroundComposer';

/* The fixture owns the mode memory beside the value, which is what every real caller does. */
function BackgroundStudioFixture({ background, disabled }: { background: BackgroundData; disabled?: boolean }) {
  const [value, setValue] = useState<BackgroundData>(() => structuredClone(background));
  const [modeMemory, setModeMemory] = useState(emptyBackgroundModeMemory);
  return (
    <Box w="min(78rem, calc(100vw - 2rem))" p="md">
      <BackgroundComposer
        value={value}
        onChange={setValue}
        usedOn="faction sheet · faction token · leader tokens · troops · alliance card"
        modeMemory={modeMemory}
        onModeMemoryChange={setModeMemory}
        disabled={disabled}
      />
    </Box>
  );
}

/*
 * Opens one color layer's editor, which the composer keeps collapsed until a layer is picked.
 * The editor stays hidden until its opening animation starts a frame later, so this waits for its first field.
 */
async function openLayer(canvasElement: HTMLElement, layer: 'base' | 'pattern') {
  const page = within(canvasElement.ownerDocument.body);
  await userEvent.click(page.getByRole('button', { name: `Edit ${layer} color layer` }));
  await waitForFrame(() => page.getByRole('radio', { name: 'Solid' }));
  return page;
}

const meta = preview.meta({
  title: 'Background Studio',
  component: BackgroundStudioFixture,
  globals: {
    viewport: {
      value: 'appDesktop',
    },
  },
  parameters: {
    layout: 'fullscreen',
  },
});

export const SolidSoftSubtle = meta.story({
  args: {
    background: {
      image: '/image/texture/021.jpg',
      colors: ['#17383d', '#d3ab63'],
      invert: false,
      definition: 0,
      influence: 0.15,
    },
  },
});

/**
 * A background shown to someone who may not change it, such as a Faction's background to a maintainer of one variant.
 * Every control that edits it is disabled;
 * a layer card still opens, to show what the layer holds.
 */
export const ReadOnly = meta.story({
  args: {
    disabled: true,
    background: {
      image: '/image/texture/021.jpg',
      colors: [
        '#17383d',
        {
          type: 'linear',
          angle: 35,
          stops: [
            ['#e7c66d', 0],
            ['#874b2a', 1],
          ],
        },
      ],
      invert: false,
      definition: 0.4,
      influence: 0.6,
    },
  },
  play: async ({ canvasElement }) => {
    const page = await openLayer(canvasElement, 'pattern');
    const disabled = [
      page.getByRole('button', { name: 'Random pattern' }),
      page.getByRole('button', { name: 'Random treatment' }),
      page.getByRole('button', { name: 'Random colors' }),
      page.getByRole('switch', { name: 'Invert' }),
      page.getByRole('radio', { name: 'Solid' }),
      await page.findByRole('textbox', { name: 'Gradient angle' }),
      page.getByRole('textbox', { name: 'Stop 1 color' }),
      page.getByRole('button', { name: 'Add stop' }),
      page.getByRole('button', { name: 'Remove last stop' }),
    ];
    for (const control of disabled) {
      await expect(control).toBeDisabled();
    }
    /* A labelled action stays focusable so it can say why; it reports itself disabled instead. */
    for (const name of ['Browse', 'Random all']) {
      await expect(page.getByRole('button', { name })).toHaveAttribute('aria-disabled', 'true');
    }
  },
});

export const LinearLayers = meta.story({
  args: {
    background: {
      image: '/image/texture/052.jpg',
      colors: [
        {
          type: 'linear',
          angle: 135,
          stops: [
            ['#15233f', 0],
            ['#557f8c', 0.55],
            ['#d8c49d', 1],
          ],
        },
        {
          type: 'linear',
          angle: 35,
          stops: [
            ['#e7c66d', 0],
            ['#874b2a', 1],
          ],
        },
      ],
      invert: false,
      definition: 0.68,
      influence: 0.62,
    },
  },
  play: async ({ canvasElement }) => {
    for (const [layer, angle] of [
      ['base', '135°'],
      ['pattern', '35°'],
    ] as const) {
      const page = await openLayer(canvasElement, layer);
      await expect(await waitForFrame(() => page.getByRole('textbox', { name: 'Gradient angle' }))).toHaveValue(angle);
    }
  },
});

export const RadialLayers = meta.story({
  args: {
    background: {
      image: '/image/texture/075.jpg',
      colors: [
        {
          type: 'radial',
          x: 68,
          y: 30,
          r: 82,
          stops: [
            ['#dce3ca', 0],
            ['#55786c', 0.52],
            ['#243741', 1],
          ],
        },
        {
          type: 'radial',
          x: 35,
          y: 65,
          r: 76,
          stops: [
            ['#f2d78a', 0],
            ['#6f3d31', 1],
          ],
        },
      ],
      invert: true,
      definition: 0.48,
      influence: 0.7,
    },
  },
  play: async ({ canvasElement }) => {
    for (const [layer, center] of [
      ['base', ['68', '30', '82']],
      ['pattern', ['35', '65', '76']],
    ] as const) {
      const page = await openLayer(canvasElement, layer);
      await expect(await waitForFrame(() => page.getByRole('textbox', { name: 'Center X (optional)' }))).toHaveValue(
        center[0]
      );
      await expect(page.getByRole('textbox', { name: 'Center Y (optional)' })).toHaveValue(center[1]);
      await expect(page.getByRole('textbox', { name: 'Radius (optional)' })).toHaveValue(center[2]);
      await expect(page.queryByRole('textbox', { name: 'Gradient angle' })).toBeNull();
    }
  },
});
