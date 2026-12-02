import preview from '@sb/preview';
import { DarkSchemeIsland } from '@ui/surface/DarkSchemeIsland';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { SPICE_BANK_MENU_VARIANT, SpiceBankMenu } from './SpiceBankMenu';

/* The menu alone at a fixed point of the table's dark ground, without the table. */
const meta = preview.meta({
  component: SpiceBankMenu,
  title: 'Spice Bank menu',
  parameters: { layout: 'fullscreen' },
  args: { x: 360, y: 240, onSpawn: fn(), onClose: fn() },
  decorators: [
    (Story) => (
      <DarkSchemeIsland>
        <div style={{ height: '100vh', background: 'var(--table-top)' }}>
          <Story />
        </div>
      </DarkSchemeIsland>
    ),
  ],
});

type Spies = { onSpawn: ReturnType<typeof fn>; onClose: ReturnType<typeof fn> };

/* A pick reports its count once and closes the menu. */
async function expectSpawned({ onSpawn, onClose }: Spies, count: number) {
  await waitFor(() => expect(onSpawn).toHaveBeenCalledWith(count));
  await expect(onSpawn).toHaveBeenCalledTimes(1);
  await expect(onClose).toHaveBeenCalled();
}

/** Every count as a button, in reading order: one click spawns. */
export const Grid = meta.story({
  args: { variant: 'grid' },
  play: async ({ canvasElement, args }) => {
    const page = within(canvasElement.ownerDocument.body);
    const pane = await page.findByRole('dialog', { name: 'Spice Bank' });
    await expect(within(pane).getAllByRole('button', { name: /^Spawn \d+ spice$/ })).toHaveLength(14);
    await userEvent.click(within(pane).getByRole('button', { name: 'Spawn 14 spice' }));
    await expectSpawned(args as Spies, 14);
  },
});

/** The counts as a ring round the pointer, as a piece's menu is: one flick spawns. The variant the live table opens (Norbert, 2026-12-02). */
export const Ring = meta.story({
  args: { variant: 'ring' },
  play: async ({ canvasElement, args }) => {
    const page = within(canvasElement.ownerDocument.body);
    await expect(SPICE_BANK_MENU_VARIANT).toBe('ring');
    const menu = await page.findByRole('menu', { name: 'Spice Bank' });
    await expect(within(menu).getAllByRole('menuitem', { name: /^Spawn \d+ spice$/ })).toHaveLength(14);
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Spawn 14 spice' }));
    await expectSpawned(args as Spies, 14);
  },
});

/** A count stepped, wheeled or typed, then spawned with the button. */
export const StepperAndSpawn = meta.story({
  args: { variant: 'stepper' },
  play: async ({ canvasElement, args }) => {
    const page = within(canvasElement.ownerDocument.body);
    const pane = await page.findByRole('dialog', { name: 'Spice Bank' });
    const field = within(pane).getByRole('textbox', { name: 'Spice to spawn' });
    /* A count past the most one spawn takes holds the button. */
    await userEvent.clear(field);
    await userEvent.type(field, '15');
    await expect(within(pane).getByRole('button', { name: /^Spawn \d+ spice$/ })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
    await userEvent.clear(field);
    await userEvent.type(field, '14{Enter}');
    await userEvent.click(within(pane).getByRole('button', { name: 'Spawn 14 spice' }));
    await expectSpawned(args as Spies, 14);
  },
});

/** A count dragged to on a slider and spawned, with a few counts one click away. */
export const SliderAndQuickPicks = meta.story({
  args: { variant: 'slider' },
  play: async ({ canvasElement, args }) => {
    const page = within(canvasElement.ownerDocument.body);
    const pane = await page.findByRole('dialog', { name: 'Spice Bank' });
    within(pane).getByRole('slider', { name: 'Spice to spawn' }).focus();
    await userEvent.keyboard('{End}');
    await userEvent.click(await within(pane).findByRole('button', { name: 'Spawn 14 spice' }));
    await expectSpawned(args as Spies, 14);
    await userEvent.click(within(pane).getByRole('button', { name: 'Spawn 5 spice at once' }));
    await expect(args.onSpawn).toHaveBeenLastCalledWith(5);
  },
});

/** Escape closes the menu without spawning. */
export const EscapeCloses = meta.story({
  args: { variant: 'grid' },
  play: async ({ canvasElement, args }) => {
    const page = within(canvasElement.ownerDocument.body);
    await page.findByRole('dialog', { name: 'Spice Bank' });
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(args.onClose).toHaveBeenCalled());
    await expect(args.onSpawn).not.toHaveBeenCalled();
  },
});
