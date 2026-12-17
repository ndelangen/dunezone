import preview from '@sb/preview';
import { DarkSchemeIsland } from '@ui/surface/DarkSchemeIsland';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { SpiceBankMenu } from './SpiceBankMenu';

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

/* The meta's `fn()` spies, as the args type them. */
type Spies = { onSpawn: (count: number) => void; onClose: () => void };

/* A pick reports its count once and closes the menu. */
async function expectSpawned({ onSpawn, onClose }: Spies, count: number) {
  await waitFor(() => expect(onSpawn).toHaveBeenCalledWith(count));
  await expect(onSpawn).toHaveBeenCalledTimes(1);
  await expect(onClose).toHaveBeenCalled();
}

/** The counts as a ring round the pointer, as a piece's menu is: one click spawns. */
export const Ring = meta.story({
  play: async ({ canvasElement, args }) => {
    const page = within(canvasElement.ownerDocument.body);
    const menu = await page.findByRole('menu', { name: 'Spice Bank' });
    await expect(within(menu).getAllByRole('menuitem', { name: /^Spawn \d+ spice$/ })).toHaveLength(14);
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Spawn 14 spice' }));
    await expectSpawned(args, 14);
  },
});
