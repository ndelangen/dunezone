import preview from '@sb/preview';
import { expect, fn, waitFor, within } from 'storybook/test';

import { SpiceGiftRing } from './SpiceGiftRing';

const meta = preview.meta({
  title: 'Play/Spice gift ring',
  component: SpiceGiftRing,
  parameters: { layout: 'fullscreen' },
  args: {
    gift: { factionId: 'atreides', own: false, name: 'Atreides', amount: 2, x: 360, y: 260 },
    onGive: fn(),
    onClose: fn(),
  },
  render: (args) => (
    <div style={{ height: '100vh', background: '#2a1d12' }}>
      <SpiceGiftRing {...args} />
    </div>
  ),
});

/** Spice let go over another faction's token: bribe that faction, or pay it. */
export const OtherFaction = meta.story({
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const ring = await page.findByRole('menu', { name: 'Give 2 spice to Atreides' });
    await waitFor(() =>
      expect(within(ring).getByRole('menuitem', { name: 'Bribe Atreides: onto its bribe pile' })).toBeVisible()
    );
    await expect(within(ring).getByRole('menuitem', { name: 'Pay Atreides: into its spice reserve' })).toBeVisible();
  },
});

/** Spice let go over the viewer's own token asks the same question: onto your own bribe pile, or into your own spice reserve. */
export const OwnToken = meta.story({
  args: { gift: { factionId: 'harkonnen', own: true, name: 'Harkonnen', amount: 2, x: 360, y: 260 } },
  play: async ({ canvasElement, args }) => {
    const page = within(canvasElement.ownerDocument.body);
    const ring = await page.findByRole('menu', { name: 'Keep 2 spice' });
    const payment = within(ring).getByRole('menuitem', { name: 'Payment: into your spice reserve' });
    await waitFor(() => expect(payment).toBeVisible());
    await expect(within(ring).getByRole('menuitem', { name: 'Bribe: onto your bribe pile' })).toBeVisible();
    payment.click();
    await expect(args.onGive).toHaveBeenCalledWith('payment');
  },
});
