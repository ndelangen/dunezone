import { testingPreview } from '@sb/preview';
import { DarkSchemeIsland } from '@ui/surface/DarkSchemeIsland';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { SpiceBankMenu } from './SpiceBankMenu';

/* Behaviour only: the menu looks as it does in its visual story. */
const meta = testingPreview.meta({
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

/** Escape closes the menu without spawning. */
export const EscapeCloses = meta.story({
  play: async ({ canvasElement, args }) => {
    const page = within(canvasElement.ownerDocument.body);
    await page.findByRole('menu', { name: 'Spice Bank' });
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(args.onClose).toHaveBeenCalled());
    await expect(args.onSpawn).not.toHaveBeenCalled();
  },
});
