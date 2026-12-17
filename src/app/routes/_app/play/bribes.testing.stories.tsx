import { testingPreview } from '@sb/preview';
import { waitForFrame } from '@sb/storyWaits';
import { factionTokenOf } from '@shared/play/factionToken';
import { FACTION_TOKEN_SCALE, stackTopHeight, TROOP_TOP_RADIUS } from '@shared/play/tableGeometry';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import { dropSpiceFromReserve } from '../../../play/spice/spiceReserveDrop';
import { carryOnto, giftPoints, looseSpiceSnapshot } from './bribes.stories.fixture';
import { gameMeta, install, session } from './game.stories.fixture';
import { mapViewPoint } from './mapView.stories.fixture';
import { tablePage } from './playing.stories.fixture';
import { productTransport } from './product.stories.fixture';

const meta = testingPreview.meta({
  ...gameMeta,
  title: 'Play/Bribes',
  loaders: [
    async () => {
      await import('../../../play/table/HostedTable');
    },
  ],
});

const drops = () => session.transport.messages.filter((message) => message.type === 'drop');

async function giftRing(canvasElement: HTMLElement) {
  const { document, page } = await tablePage(canvasElement);
  const { spice, token } = giftPoints(looseSpiceSnapshot());
  await carryOnto(document, spice, token);
  const ring = await waitFor(() => page.getByRole('menu', { name: /^Give 1 spice to / }), { timeout: 30_000 });
  return { page, ring };
}

/* Picking an item of the ring lets the spice go over the token as that gift, the one drop the carry sends, and closes the ring. */
const picks = (item: RegExp, give: 'bribe' | 'payment') => ({
  beforeEach: install(() => productTransport('seat-2', looseSpiceSnapshot())),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const { page, ring } = await giftRing(canvasElement);
    await expect(drops()).toEqual([]);
    await userEvent.click(within(ring).getByRole('menuitem', { name: item }));
    await waitFor(() =>
      expect(drops()).toEqual([expect.objectContaining({ give: { as: give, factionId: 'emperor' } })])
    );
    await waitFor(() => expect(page.queryByRole('menu')).toBeNull());
  },
});

/** Picking Bribe lets the spice go over the token as a bribe. */
export const BribeSendsTheDrop = meta.story(picks(/^Bribe /, 'bribe'));

/** Picking Payment lets the spice go over the token as a payment. */
export const PaymentSendsTheDrop = meta.story(picks(/^Pay /, 'payment'));

/** Escape closes the ring and puts the spice back where it came from: the carry is cancelled and nothing is dropped. */
export const EscapePutsTheSpiceBack = meta.story({
  beforeEach: install(() => productTransport('seat-2', looseSpiceSnapshot())),
  play: async ({ canvasElement }) => {
    const { page } = await giftRing(canvasElement);
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(page.queryByRole('menu')).toBeNull());
    await waitFor(() => expect(session.transport.messages.some((message) => message.type === 'cancel')).toBe(true));
    await expect(drops()).toEqual([]);
  },
});

/* Just inside the drawn face's rim. */
const RIM = TROOP_TOP_RADIUS * FACTION_TOKEN_SCALE * 0.9;

/**
 * The whole token counts: spice let go with the pointer over any edge of another faction's face, seen from the tilted map view, asks Bribe or Payment.
 * Escape puts it back between tries.
 */
export const WholeTokenCounts = meta.story({
  beforeEach: install(() => productTransport('seat-2', looseSpiceSnapshot())),
  play: async ({ canvasElement }) => {
    const { document, page } = await tablePage(canvasElement);
    const { spice, token } = giftPoints(looseSpiceSnapshot());
    for (const [dx, dz] of [
      [RIM, 0],
      [-RIM, 0],
      [0, RIM],
      [0, -RIM],
    ]) {
      await carryOnto(document, spice, [token[0] + dx, token[1], token[2] + dz]);
      await waitFor(() => page.getByRole('menu', { name: /^Give 1 spice to / }), { timeout: 30_000 });
      await userEvent.keyboard('{Escape}');
      await waitFor(() => expect(page.queryByRole('menu')).toBeNull());
    }
    await expect(drops()).toEqual([]);
  },
});

/** Spice let go over the viewer's own faction token asks the same question in "your" words, and Payment sends it into the viewer's own reserve. */
export const OwnTokenAsksToo = meta.story({
  beforeEach: install(() => productTransport('seat-2', looseSpiceSnapshot())),
  play: async ({ canvasElement }) => {
    const { document, page } = await tablePage(canvasElement);
    const snapshot = looseSpiceSnapshot();
    const own = snapshot.roster!.seats.find((seat) => seat.id === 'seat-2')!.faction!.id;
    const token = factionTokenOf(snapshot.table.pieces, own)!;
    await carryOnto(document, giftPoints(snapshot).spice, [
      token.position[0],
      token.position[1] + stackTopHeight(token),
      token.position[2],
    ]);
    const ring = await waitFor(() => page.getByRole('menu', { name: /^Keep 1 spice/ }), { timeout: 30_000 });
    await expect(drops()).toEqual([]);
    await userEvent.click(within(ring).getByRole('menuitem', { name: 'Payment: into your spice reserve' }));
    await waitFor(() =>
      expect(drops()).toEqual([expect.objectContaining({ give: { as: 'payment', factionId: own } })])
    );
    await waitFor(() => expect(page.queryByRole('menu')).toBeNull());
  },
});

const reserveWithdrawals = () =>
  session.transport.messages.flatMap((message) =>
    message.type === 'command' && message.action.kind === 'reserve-withdraw' ? [message.action] : []
  );

/**
 * Spice dragged straight from the spice reserve onto another faction's token asks Bribe or Payment too, and nothing leaves the reserve until a pick.
 * Picking Bribe gives it from the reserve onto that faction's bribe pile.
 */
export const FromTheReserveAsksToo = meta.story({
  beforeEach: [
    () => {
      /* Remembered panels can cover the token that the mouse must reach. */
      const key = 'dunezone-compass:slots';
      const previous = localStorage.getItem(key);
      localStorage.removeItem(key);
      return () => {
        if (previous === null) {
          localStorage.removeItem(key);
        } else {
          localStorage.setItem(key, previous);
        }
      };
    },
    install(() => productTransport('seat-2', looseSpiceSnapshot())),
  ],
  play: async ({ canvasElement }) => {
    const { document, page } = await tablePage(canvasElement);
    const { token, factionId } = giftPoints(looseSpiceSnapshot());
    const scene = document.querySelector('canvas')!;
    const pointer = { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse' };
    /* The reserve drop uses browser hit testing, so the token and the canvas must both answer at this point. */
    const point = await waitForFrame(
      async () => {
        const [x, y] = mapViewPoint(document, token);
        await expect(document.elementFromPoint(x, y)).toBe(scene);
        scene.dispatchEvent(new PointerEvent('pointermove', { ...pointer, clientX: x, clientY: y }));
        await expect(scene.style.cursor).toBe('grab');
        return { x, y };
      },
      { timeout: 30_000 }
    );
    dropSpiceFromReserve(2, point);
    const ring = await waitForFrame(() => page.getByRole('menu', { name: /^Give 2 spice to / }), { timeout: 30_000 });
    await expect(reserveWithdrawals()).toEqual([]);
    await userEvent.click(within(ring).getByRole('menuitem', { name: /^Bribe / }));
    await waitFor(() =>
      expect(reserveWithdrawals()).toEqual([
        expect.objectContaining({ kind: 'reserve-withdraw', amount: 2, give: { as: 'bribe', factionId } }),
      ])
    );
    await waitFor(() => expect(page.queryByRole('menu')).toBeNull());
  },
});
