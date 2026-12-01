import { PLAY_DEBUGGER_EVENTS } from '@sb/playDebugger/events';
import { testingPreview } from '@sb/preview';
import { waitForFrame } from '@sb/storyWaits';
import { factionTokenOf, isFactionToken } from '@shared/play/factionToken';
import { arrakisBoardCapture } from '@shared/play/fixtures/board';
import { factionSupplyLayout, seatAngleOf } from '@shared/play/setupLayout';
import { SIDE_SHELF_CENTER_X } from '@shared/play/tableFurnitureLayout';
import { planarDistance, troopScale } from '@shared/play/tableGeometry';
import { footprintReach } from '@shared/play/tablePhysics';
import { TABLE_SECTOR_COUNT } from '@shared/play/tableSettings';
import { TANKS_PAD } from '@shared/play/tanksShelf';
import { drawableTechTokens, isTechToken } from '@shared/play/techToken';
import {
  restingPart,
  restsInside,
  tableSectorAt,
  tableTerritories,
  territoryBounds,
  territoryContains,
  territoryShapeAt,
} from '@shared/play/territoryFit';
import { packsInTerritory } from '@shared/play/territoryPlacement';
import { troopFactionOf } from '@shared/play/troopReserves';
import { addons } from 'storybook/preview-api';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import { setCameraFollowsPhase } from '../../../widgets/tabletop/cameraFollowsPhase';
import { HOVER_TAG_GRACE_MS } from '../../../widgets/tabletop/hoverTag';
import { PING_MS } from '../../../widgets/tabletop/pingLife';
import { setPingLook } from '../../../widgets/tabletop/pingLook';
import type { PingLook } from '../../../widgets/tabletop/pingLook';
import { tableChromeInsets, tableChromeObstacles } from '../../../widgets/tabletop/seatedHeader';
import { gameMeta, install } from './game.stories.fixture';
import { chapter, journeyViewers, JourneyPage } from './journey.stories.fixture';
import { waitForTableOpen } from './mapView.stories.fixture';
import { expectHeaderPhase, openTab, phaseControls, waitForPlayCamera } from './playing.stories.fixture';
import {
  messyReservesSandbox,
  piece,
  sandbox,
  sandboxReady,
  sandboxSteps,
  sandboxTransport,
  shown,
  withDiscoveryTokensInBox,
  withTechTokens,
  carryWhole,
  discoverySandbox,
} from './sandbox.stories.fixture';

const meta = testingPreview.meta({
  ...gameMeta,
  title: 'Play/Sandbox',
  component: JourneyPage,
  args: { ...gameMeta.args, step: chapter('Bidding'), seat: 'seat-1' },
  argTypes: {
    step: {
      control: { type: 'range', min: sandboxSteps()[0]! + 1, max: sandboxSteps().at(-1)! + 1, step: 1 },
    },
    seat: { control: 'select', options: journeyViewers() },
  },
  parameters: {
    ...gameMeta.parameters,
    docs: {
      description: {
        component:
          "The game Worker's own table running in the browser, started from the room's stored state at a step of Play/Journey (J13 onwards). Drag pieces, draw cards, change phases and fight battles as any seat; the Play debugger panel switches seats and restarts the table. Drafting, seats, votes, the result and the log stay as recorded.",
      },
    },
  },
  beforeEach: ({ args }) =>
    install(() => sandboxTransport({ start: Number(args.step ?? 1) - 1, seat: String(args.seat ?? 'seat-1') }))(),
  /* The stories load the table chunk before they render, so its cold first load falls outside their first wait (#1302). */
  loaders: [
    async () => {
      await import('../../../play/table/HostedTable');
    },
  ],
});

/**
 * Opens at Bidding as seat 1, then plays on the live table: draws a Treachery card into the hand, carries a troop stack across the board, and moves to Revival from the page's own phase control.
 * Restarts at the end, so the story opens where the step does.
 */
export const Sandbox = meta.story({
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await expect(
      page.findByRole('heading', { name: 'Dreamrules', level: 1 }, { timeout: 30_000 })
    ).resolves.toBeVisible();
    const table = sandbox.table!;
    const { room } = table;
    const faction = shown().bank!.factionId;

    /* A card from the Treachery deck lands in seat 1's hand. */
    const deck = piece((candidate) => candidate.stackKey === 'deck:treachery-deck');
    const handSize = shown().hand?.length ?? 0;
    table.receive({
      type: 'command',
      commandId: 'sandbox-draw',
      expectedRevision: room.snapshot.revision,
      action: { kind: 'deck-draw', pieceId: deck.id, recipient: faction },
    });
    await expect(table.refusal).toBeUndefined();
    await expect(shown().hand).toHaveLength(handSize + 1);
    await expect(piece((candidate) => candidate.stackKey === 'deck:treachery-deck').items).toHaveLength(
      deck.items.length - 1
    );

    /* Seat 1 carries one of its troop stacks across the board. */
    const troop = piece(
      (candidate) => candidate.kind === 'force' && !!candidate.stackKey?.startsWith(`troops:${faction}:`)
    );
    const target: [number, number, number] = [0, 0.4, 1.5];
    const versionBefore = shown().versions[troop.id]!;
    table.receive({
      type: 'begin',
      carryId: 'sandbox-carry',
      sourcePieceId: troop.id,
      expectedVersion: versionBefore,
      pickup: 'whole',
    });
    table.receive({
      type: 'drop',
      commandId: 'sandbox-drop',
      carryId: 'sandbox-carry',
      position: target,
      orientation: 0,
    });
    await expect(table.refusal).toBeUndefined();
    const moved = shown().table.pieces.find((candidate) => candidate.id === troop.id)!;
    await expect(moved.position).not.toEqual(troop.position);
    await expect(shown().versions[troop.id]).toBeGreaterThan(versionBefore);
    await expect(room.carries.size).toBe(0);

    /* The page's own Next phase reaches the room, which moves from Bidding to Revival. */
    const { controls, waitForPhase } = phaseControls(canvasElement);
    await openTab(page, 'Phase');
    await waitForPhase(() => expectHeaderPhase(canvasElement, 3));
    await userEvent.click(controls().getByRole('button', { name: 'Next phase' }));
    await waitFor(() => expect(room.snapshot.phase).toBe(4));
    await waitForPhase(() => expectHeaderPhase(canvasElement, 4));

    /* Restart, from the Play debugger panel, puts the table back at Bidding. */
    addons.getChannel().emit(PLAY_DEBUGGER_EVENTS.act, 'restart');
    await waitForPhase(() => expectHeaderPhase(canvasElement, 3));
    await expect(sandbox.table).not.toBe(table);
    await expect(shown().hand ?? []).toHaveLength(handSize);
  },
});

/**
 * Hovering a stack shows its count and its name, as Alt and Control would, for that stack alone (#2988).
 * The pointer rests on a troop stack: its tag shows the count and the name, every other count stays hidden, and leaving the stack hides them again.
 */
export const HoverShowsNameAndCount = meta.story({
  play: async ({ canvasElement }) => {
    await hoverShowsNameAndCount(canvasElement);
  },
});

/**
 * A stack carried away from under a still pointer takes no hover tag along, since the table looks again only when the pointer moves.
 * Where it lands, the stack shows its name and count once the pointer comes back to it.
 */
export const HoverTagStaysBehindAMovedStack = meta.story({
  play: async ({ canvasElement }) => {
    const { count, tag } = await hoverShowsNameAndCount(canvasElement, { leave: false });
    const table = sandbox.table!;
    const stackId = count.dataset.pieceId!;
    table.receive({
      type: 'begin',
      carryId: 'hover-carry',
      sourcePieceId: stackId,
      expectedVersion: shown().versions[stackId]!,
      pickup: 'whole',
    });
    table.receive({
      type: 'drop',
      commandId: 'hover-drop',
      carryId: 'hover-carry',
      position: [0, 0.4, 1.5],
      orientation: 0,
    });
    await expect(table.refusal).toBeUndefined();
    await waitFor(() => expect(tag).not.toHaveAttribute('data-hovered'), { timeout: 10_000 });
    await waitFor(() => expect(count).not.toBeVisible());
  },
});

/**
 * A camera that moves under a still pointer takes the hover with it: the stack that slides away loses its tag.
 * The camera turns from its toggle without a pointer event on the table, as a pan key would.
 */
export const HoverFollowsTheCamera = meta.story({
  play: async ({ canvasElement }) => {
    const { tag } = await hoverShowsNameAndCount(canvasElement, { leave: false });
    within(canvasElement.ownerDocument.body).getByRole('button', { name: 'Top-down camera' }).click();
    await waitFor(() => expect(tag).not.toHaveAttribute('data-hovered'), { timeout: 10_000 });
  },
});

/**
 * A wheel zoom looks again with the pointer's own last move, so no second piece stays hovered.
 * The wheel turns over another stack, and once the pointer moves off the pieces no tag stays shown.
 */
export const HoverSurvivesAWheelZoom = meta.story({
  play: async ({ canvasElement }) => {
    const document = canvasElement.ownerDocument;
    const { count } = await hoverShowsNameAndCount(canvasElement, { leave: false });
    const canvas = document.querySelector('canvas')!;
    const edge = canvas.getBoundingClientRect();
    const inView = (candidate: HTMLElement) => {
      const box = candidate.getBoundingClientRect();
      return (
        box.top > edge.top + 120 &&
        box.bottom < edge.bottom - 120 &&
        box.left > edge.left + 80 &&
        box.right < edge.right - 80
      );
    };
    const other = Array.from(document.querySelectorAll<HTMLElement>('.scene-piece-count')).find(
      (candidate) => candidate !== count && inView(candidate)
    )!;
    const spot = other.getBoundingClientRect();
    const before = where(count);
    canvas.dispatchEvent(
      new WheelEvent('wheel', {
        bubbles: true,
        cancelable: true,
        deltaY: -240,
        clientX: spot.left + spot.width / 2,
        clientY: spot.bottom + 12,
      })
    );
    /* The zoom eases over several frames: wait until the camera has moved, then until it has come to rest. */
    await waitForFrame(() => expect(where(count)).not.toBe(before));
    await waitForFrame(() => cameraAtRest(count), { timeout: 30_000 });
    await expect(document.querySelectorAll('.scene-piece-tag[data-hovered]').length).toBeLessThanOrEqual(1);
    canvas.dispatchEvent(
      new PointerEvent('pointermove', {
        bubbles: true,
        pointerId: 1,
        pointerType: 'mouse',
        clientX: edge.left + 4,
        clientY: edge.top + 4,
      })
    );
    await waitFor(() => expect(document.querySelector('.scene-piece-tag[data-hovered]')).toBeNull());
  },
});

/** Where a badge sits on screen, to see the camera move. */
function where(element: HTMLElement) {
  const box = element.getBoundingClientRect();
  return `${Math.round(box.left)},${Math.round(box.top)}`;
}

/**
 * Resolves once a badge has held still for ten drawn frames in a row.
 * Counted in animation frames, not time, so a runner that draws no frames cannot pass it early.
 * Run inside `waitForFrame`, which keeps frames coming and bounds the wait.
 */
async function cameraAtRest(element: HTMLElement) {
  let last = where(element);
  let still = 0;
  while (still < 10) {
    await new Promise((next) => requestAnimationFrame(next));
    const now = where(element);
    still = now === last ? still + 1 : 0;
    last = now;
  }
}

/** A spectator, who may not move pieces, sees a hovered stack's name and count too. */
export const HoverShowsNameAndCountToSpectators = meta.story({
  args: { seat: 'neutral' },
  play: async ({ canvasElement }) => {
    await hoverShowsNameAndCount(canvasElement);
  },
});

/**
 * A pointer that slips off a stack for a moment, across a seam between its layers or the gap to a neighbour, keeps the tag up.
 * The tag stays through the slip and never blinks.
 */
export const HoverTagHoldsThroughASlip = meta.story({
  play: async ({ canvasElement }) => {
    const { tag, spot: onStack } = await hoverShowsNameAndCount(canvasElement, { leave: false });
    const document = canvasElement.ownerDocument;
    const canvas = document.querySelector('canvas')!;
    const blinks: string[] = [];
    /* Records arrive after the events that made them, so a tag taken off and put back in one go shows only in the records. */
    const watch = new MutationObserver((records) => {
      if (records.some((record) => record.oldValue === null) || tag.dataset.hovered === undefined) {
        blinks.push('hidden');
      }
    });
    watch.observe(tag, { attributes: true, attributeFilter: ['data-hovered'], attributeOldValue: true });
    const edge = canvas.getBoundingClientRect();
    const pointAt = (clientX: number, clientY: number) =>
      canvas.dispatchEvent(
        new PointerEvent('pointermove', { bubbles: true, pointerId: 1, pointerType: 'mouse', clientX, clientY })
      );
    /* Off and straight back, with no wait between: the grace is longer than any gap, however slow the runner (createHoverTag's tests time it). */
    for (let slip = 0; slip < 5; slip++) {
      pointAt(edge.left + 4, edge.top + 4);
      pointAt(onStack.x, onStack.y);
      await new Promise((next) => requestAnimationFrame(next));
    }
    watch.disconnect();
    await expect(blinks).toEqual([]);
    /* The tag paints in its own root, which can lag a slow frame behind the hover itself. */
    await waitFor(() => expect(tag.querySelector('.scene-piece-name')).toBeVisible());
    /* Off the stack for good, the tag goes after its moment. */
    pointAt(edge.left + 4, edge.top + 4);
    await waitFor(() => expect(tag).not.toHaveAttribute('data-hovered'));
  },
});

/**
 * Pressing the button on a stack hides its tooltip at once, and none shows for as long as the button is held, so the tooltip never sits in the way of a stack being moved (Norbert, 2026-11-22).
 * Let go, the tooltip comes back when the pointer moves again.
 */
export const HoverTagHidesOnPress = meta.story({
  play: async ({ canvasElement }) => {
    const { tag, spot } = await hoverShowsNameAndCount(canvasElement, { leave: false });
    const document = canvasElement.ownerDocument;
    const canvas = document.querySelector('canvas')!;
    const shownTags = () => document.querySelectorAll('.scene-piece-tag[data-hovered]').length;
    const pointer = (type: 'pointerdown' | 'pointermove' | 'pointerup', x: number, y: number) =>
      canvas.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          pointerId: 1,
          pointerType: 'mouse',
          button: 0,
          buttons: type === 'pointerup' ? 0 : 1,
          clientX: x,
          clientY: y,
        })
      );
    const frame = () => new Promise((next) => requestAnimationFrame(next));
    pointer('pointerdown', spot.x, spot.y);
    await waitFor(() => expect(shownTags()).toBe(0));
    /* Held still past the hold time, the stack is lifted, and still shows no tooltip. */
    await waitFor(() => expect(canvas.style.cursor).toBe('grabbing'));
    for (let step = 0; step < 30; step++) {
      await frame();
      await expect(shownTags()).toBe(0);
    }
    /* Dragged, it shows none for any step of the drag. */
    for (let step = 1; step <= 20; step++) {
      pointer('pointermove', spot.x + step * 3, spot.y);
      await frame();
      await expect(shownTags()).toBe(0);
    }
    /* Carried back and set down under the pointer, its tooltip comes back once the pointer moves. */
    pointer('pointermove', spot.x, spot.y);
    pointer('pointerup', spot.x, spot.y);
    await waitFor(() => expect(canvas.style.cursor).not.toBe('grabbing'));
    pointer('pointermove', spot.x + 1, spot.y);
    await waitFor(() => expect(tag).toHaveAttribute('data-hovered'));
  },
});

/** A faction token is one of a kind: hovered, it shows its name, but no count. */
export const HoverFactionTokenShowsNoCount = meta.story({
  play: async ({ canvasElement }) => {
    await hoverShowsNameAndCount(canvasElement, { target: 'faction-token' });
  },
});

async function hoverShowsNameAndCount(
  canvasElement: HTMLElement,
  { leave = true, target = 'troops' }: { leave?: boolean; target?: 'troops' | 'faction-token' } = {}
) {
  await sandboxReady(within(canvasElement.ownerDocument.body));
  const document = canvasElement.ownerDocument;
  await waitForPlayCamera(document);
  await waitForTableOpen(document);
  const view = document.defaultView!;
  const counts = () => Array.from(document.querySelectorAll<HTMLElement>('.scene-piece-count'));
  /* A troop stack of several, in view, so the pointer can rest on it. */
  const onScreen = (count: HTMLElement) => {
    const box = count.getBoundingClientRect();
    return box.top > 120 && box.bottom < view.innerHeight - 120 && box.left > 80 && box.right < view.innerWidth - 80;
  };
  const targetIds = new Set(
    shown()
      .table.pieces.filter((candidate) =>
        target === 'faction-token'
          ? isFactionToken(candidate)
          : candidate.stackKey?.startsWith('troops:') && candidate.items.length > 1
      )
      .map((candidate) => candidate.id)
  );
  const count = await waitFor(async () => {
    const found = counts().find((candidate) => targetIds.has(candidate.dataset.pieceId ?? '') && onScreen(candidate));
    await expect(found).toBeDefined();
    return found!;
  });
  const tag = count.closest<HTMLElement>('.scene-piece-tag')!;
  const name = tag.querySelector<HTMLElement>('.scene-piece-name')!;
  await expect(count).not.toBeVisible();
  await expect(name).not.toBeVisible();

  /* The table hears the pointer on its canvas, whatever page chrome lies over the spot. */
  const canvas = document.querySelector('canvas')!;
  let spot = { x: 0, y: 0 };
  const pointAt = (clientX: number, clientY: number) => {
    spot = { x: clientX, y: clientY };
    canvas.dispatchEvent(
      new PointerEvent('pointermove', { bubbles: true, pointerId: 1, pointerType: 'mouse', clientX, clientY })
    );
  };
  /* The tag floats over the stack, so the stack lies a little under it on screen; how far depends on the camera. */
  let tries = 0;
  const pointAtStack = async () => {
    const box = count.getBoundingClientRect();
    pointAt(box.left + box.width / 2, box.bottom + 6 + (tries++ % 7) * 6);
    /*
     * The table answers a move at once, but the tag paints in its own root, which on a busy runner commits frames later:
     * the answer to one spot can show only after the pointer has moved on to the next, which may miss the stack.
     * So each spot is held past the hover's grace and for a few frames, and the tag read afterwards answers the spot the pointer rests on.
     */
    const until = performance.now() + HOVER_TAG_GRACE_MS * 2.5;
    for (let frame = 0; frame < 3 || performance.now() < until; frame++) {
      await new Promise((next) => requestAnimationFrame(next));
    }
  };
  const piece = shown().table.pieces.find((candidate) => candidate.id === count.dataset.pieceId)!;
  const shownLabel = name.querySelector<HTMLElement>('.scene-piece-name__label')!;
  /*
   * The pointer steps down the stack until the table hears it. A tag that shows and then goes, because it answered a spot
   * the pointer had left or a slow runner moved the camera from under the pointer, sends the pointer on down the stack.
   * The wait keeps frames coming, so a runner that stops drawing still lets each spot be held.
   */
  await waitForFrame(
    async () => {
      if (!tag.hasAttribute('data-hovered')) {
        await pointAtStack();
      }
      await expect(tag).toHaveAttribute('data-hovered', 'true');
      /* Name and count read as one tooltip, "Harkonnen Troop ×10"; a faction token, one of a kind, shows its name alone. */
      await expect(name).toBeVisible();
      await expect(count).not.toBeVisible();
      await expect(shownLabel.innerText.trim()).toBe(
        target === 'faction-token'
          ? piece.label
          : piece.kind === 'card'
            ? `${piece.label.trim()}, ${count.textContent} cards`
            : `${piece.label.trim()} ×${count.textContent}`
      );
    },
    { timeout: 30_000 }
  );
  for (const other of counts().filter((candidate) => candidate !== count)) {
    await expect(other).not.toBeVisible();
  }

  if (!leave) {
    return { count, tag, spot };
  }
  /* Off the stack, in the table's empty corner, no tag shows. */
  const edge = canvas.getBoundingClientRect();
  pointAt(edge.left + 4, edge.top + 4);
  await waitFor(() => expect(document.querySelector('.scene-piece-tag[data-hovered]')).toBeNull());
  await waitFor(() => expect(name).not.toBeVisible());
  await expect(count).not.toBeVisible();
  return { count, tag, spot };
}

/**
 * Seat 1 turns "Camera follows phase" off in the game menu and moves on to Revival: the camera stays over the whole table instead of moving to the bottom shelf.
 */
export const KeepCameraOnPhaseChange = meta.story({
  /* The choice outlives the page, so the story starts from the default and puts it back. */
  beforeEach: () => {
    setCameraFollowsPhase(true);
    return () => setCameraFollowsPhase(true);
  },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await sandboxReady(page);
    const { room } = sandbox.table!;
    const shell = () => canvasElement.ownerDocument.querySelector('.dune-play-shell');

    /* The header's controls arrive with the table chunk, after the heading. */
    await userEvent.click(await page.findByRole('button', { name: 'Game menu' }, { timeout: 30_000 }));
    const follows = await page.findByRole('menuitemcheckbox', { name: 'Camera follows phase' });
    await expect(follows).toBeChecked();
    await userEvent.click(follows);
    await waitFor(() => expect(follows).not.toBeChecked());
    await userEvent.keyboard('{Escape}');

    await expect(shell()).toHaveAttribute('data-camera-place', 'table');

    const { controls, waitForPhase } = phaseControls(canvasElement);
    await openTab(page, 'Phase');
    await waitForPhase(() => expectHeaderPhase(canvasElement, 3));
    await userEvent.click(controls().getByRole('button', { name: 'Next phase' }));
    await waitFor(() => expect(room.snapshot.phase).toBe(4));
    await waitForPhase(() => expectHeaderPhase(canvasElement, 4));
    await expect(shell()).toHaveAttribute('data-camera-place', 'table');

    /* Restart, from the Play debugger panel, puts the table back at Bidding. */
    addons.getChannel().emit(PLAY_DEBUGGER_EVENTS.act, 'restart');
    await waitForPhase(() => expectHeaderPhase(canvasElement, 3));
  },
});

/**
 * Seat 1 peeks at the Treachery deck: its cards open top first, to it alone, for rearranging or pulling one out.
 * Every other seat's frame carries no peek and none of the deck's faces, only who peeked, under the deck's name.
 */
export const PeekAtTheDeck = meta.story({
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await sandboxReady(page);
    const table = sandbox.table!;
    const faction = shown().bank!.factionId;
    const deck = piece((candidate) => candidate.stackKey === 'deck:treachery-deck');
    table.receive({
      type: 'command',
      commandId: 'sandbox-peek',
      expectedRevision: table.room.snapshot.revision,
      action: { kind: 'peek', pieceId: deck.id },
    });
    await expect(table.refusal).toBeUndefined();
    const view = await page.findByRole('dialog', { name: /^Peeking at / }, { timeout: 30_000 });
    await expect(within(view).getAllByRole('button', { name: 'Pull out' })).toHaveLength(deck.items.length);

    const other = journeyViewers().find((seat) => seat !== table.seat)!;
    const seen = table.frame(other).snapshot;
    await expect(seen.peek ?? null).toBeNull();
    const otherDeck = seen.table.pieces.find((candidate) => candidate.id === deck.id)!;
    await expect(otherDeck.items.every((item) => !item.artwork || !('front' in item.artwork))).toBe(true);
    await expect(otherDeck.items.every((item) => item.peekedBy?.includes(faction))).toBe(true);
  },
});

/**
 * Seat 1 pulls a card out of the Treachery deck while looking through it, closes the deck, and peeks at that one card: its face opens large, to seat 1 alone.
 */
export const PeekAtACard = meta.story({
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await sandboxReady(page);
    const table = sandbox.table!;
    const deck = piece((candidate) => candidate.stackKey === 'deck:treachery-deck');
    const command = (
      commandId: string,
      action: Extract<Parameters<typeof table.receive>[0], { type: 'command' }>['action']
    ) => table.receive({ type: 'command', commandId, expectedRevision: table.room.snapshot.revision, action });
    command('sandbox-peek-deck', { kind: 'peek', pieceId: deck.id });
    command('sandbox-pull', { kind: 'peek-pull', pieceId: deck.id, index: deck.items.length - 1 });
    command('sandbox-close', { kind: 'peek-close' });
    const pulled = shown().table.pieces.find((candidate) => candidate.id.startsWith('pulled-'))!;
    command('sandbox-peek-card', { kind: 'peek', pieceId: pulled.id });
    await expect(table.refusal).toBeUndefined();
    const view = await page.findByRole('dialog', { name: /^Peeking at / }, { timeout: 30_000 });
    await expect(within(view).queryByRole('button', { name: 'Pull out' })).toBeNull();
  },
});

/**
 * Seat 1 deals a Treachery card onto the table, turns it face up and deletes it for good: it leaves the table for every seat and the log names it.
 * Right-click a card, token or stack and hold its "Hold to delete…" item to try it by hand;
 * faction tokens, markers and locked pieces cannot be deleted.
 */
export const DeleteACard = meta.story({
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await sandboxReady(page);
    const table = sandbox.table!;
    const deck = piece((candidate) => candidate.stackKey === 'deck:treachery-deck');
    const command = (
      commandId: string,
      action: Extract<Parameters<typeof table.receive>[0], { type: 'command' }>['action']
    ) => table.receive({ type: 'command', commandId, expectedRevision: table.room.snapshot.revision, action });
    const before = new Set(shown().table.pieces.map((candidate) => candidate.id));
    command('sandbox-split', { kind: 'split', pieceId: deck.id, count: 1 });
    const card = shown().table.pieces.find((candidate) => !before.has(candidate.id))!;
    await expect(card.kind).toBe('card');
    command('sandbox-flip', { kind: 'flip', pieceId: card.id });
    command('sandbox-delete', { kind: 'delete', pieceId: card.id });
    await expect(table.refusal).toBeUndefined();
    const other = journeyViewers().find((seat) => seat !== table.seat)!;
    for (const seat of [table.seat, other]) {
      await expect(table.frame(seat).snapshot.table.pieces.some((candidate) => candidate.id === card.id)).toBe(false);
    }
    await expect(shown().table.events[0]?.message).toMatch(/deleted .* card from the game\.$/);
  },
});

/**
 * Seat 1 deals a Treachery card onto the table and returns it to the game box: it leaves the table for every seat, lies in the Game box Panel instead, and the log says who returned it.
 * Right-click a card, token or stack and pick "Return to the game box" to try it by hand;
 * drag it out of the Game box Panel to bring it back.
 */
export const ReturnACardToTheGameBox = meta.story({
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await sandboxReady(page);
    const table = sandbox.table!;
    const deck = piece((candidate) => candidate.stackKey === 'deck:treachery-deck');
    const command = (
      commandId: string,
      action: Extract<Parameters<typeof table.receive>[0], { type: 'command' }>['action']
    ) => table.receive({ type: 'command', commandId, expectedRevision: table.room.snapshot.revision, action });
    const before = new Set(shown().table.pieces.map((candidate) => candidate.id));
    command('sandbox-split', { kind: 'split', pieceId: deck.id, count: 1 });
    const card = shown().table.pieces.find((candidate) => !before.has(candidate.id))!;
    command('sandbox-box-return', { kind: 'box-return', pieceId: card.id });
    await expect(table.refusal).toBeUndefined();
    const other = journeyViewers().find((seat) => seat !== table.seat)!;
    for (const seat of [table.seat, other]) {
      await expect(
        table.frame(seat).snapshot.table.pieces.find((candidate) => candidate.id === card.id)?.inventory
      ).toBe('shared');
    }
    await expect(shown().table.events[0]?.message).toMatch(/returned .* to the game box\.$/);
    await openTab(page, 'Game box');
    await expect(
      page.findByRole('button', { name: /^Drag .* onto the table$/ }, { timeout: 30_000 })
    ).resolves.toBeVisible();
  },
});

/**
 * Seat 1 lays a card from its hand in its hidden zone and a leader on top of it, as a token sits on a tracker card's track.
 * The zone is part of the hand, so no other seat's frame carries it.
 * Right-click a piece in the Hand tab and choose "Move to private side-table" to try it by hand;
 * carry pieces about on the Private side-table, or onto the table to play them.
 * Hold Alt over a piece in either tab to see it close up.
 */
export const HiddenZone = meta.story({
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await sandboxReady(page);
    const table = sandbox.table!;
    const command = (
      commandId: string,
      action: Extract<Parameters<typeof table.receive>[0], { type: 'command' }>['action']
    ) => table.receive({ type: 'command', commandId, expectedRevision: table.room.snapshot.revision, action });
    const hand = shown().hand!;
    const card = hand.find((candidate) => candidate.stackKey === 'cards:traitor')!;
    const leader = hand.find((candidate) => candidate.kind === 'force')!;
    /* The leader stands in for a tracker marker: a token its author set to 35% of the standard size. */
    const faction = shown().bank!.factionId;
    const stored = table.room.snapshot.factionInventories[faction]!.find((candidate) => candidate.id === leader.id)!;
    stored.items[0]!.artwork = { ...stored.items[0]!.artwork!, size: 0.35 };
    command('sandbox-zone-card', { kind: 'hand-zone', pieceId: card.id, at: { x: 0.3, y: 0.5 } });
    command('sandbox-zone-leader', { kind: 'hand-zone', pieceId: leader.id, at: { x: 0.316, y: 0.36 } });
    await expect(table.refusal).toBeUndefined();
    await expect(shown().hand!.filter((candidate) => candidate.hiddenZone)).toHaveLength(2);
    const other = journeyViewers().find((seat) => seat !== table.seat)!;
    await expect(JSON.stringify(table.frame(other).snapshot)).not.toContain('hiddenZone');
    await openTab(page, 'Private side-table');
    const zonePieces = await page.findAllByRole('button', { name: /on private side-table$/ }, { timeout: 30_000 });
    await expect(zonePieces).toHaveLength(2);

    /* Carrying the leader moves the piece itself under the pointer, and letting go lays it there. */
    const leaderName = `Move ${leader.items[0]?.artwork?.name ?? leader.label} on private side-table`;
    let zoneLeader = page.getByRole('button', { name: leaderName });
    const press = (type: string, clientX: number, clientY: number) =>
      zoneLeader.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          pointerId: 1,
          pointerType: 'mouse',
          button: 0,
          buttons: 1,
          clientX,
          clientY,
        })
      );
    const before = zoneLeader.getBoundingClientRect();
    const fromX = before.left + before.width / 2;
    const fromY = before.top + before.height / 2;
    const carried = () => canvasElement.ownerDocument.body.querySelector<HTMLElement>('[class*="carried"]');
    press('pointerdown', fromX, fromY);
    press('pointermove', fromX + 30, fromY);
    await waitFor(() => expect(carried()).not.toBeNull());
    const first = carried()!.getBoundingClientRect().left;
    press('pointermove', fromX + 60, fromY + 10);
    await waitFor(() => expect(carried()!.getBoundingClientRect().left).toBeCloseTo(first + 30, 0));
    const spotBefore = shown().hand!.find((candidate) => candidate.id === leader.id)!.hiddenZone!;
    press('pointerup', fromX + 60, fromY + 10);
    /* It lands where it is let go at once: no frame draws it back where it was picked up, as a transition on its place would. */
    const landed: number[] = [];
    /* Watched from the change that lays it down, which the wait sees as it happens. */
    await waitFor(() => expect(carried()).toBeNull());
    for (let frame = 0; frame < 6; frame++) {
      landed.push(zoneLeader.getBoundingClientRect().left);
      await new Promise((settle) => requestAnimationFrame(settle));
    }
    await expect(landed.map((left) => Math.round(left - before.left))).toEqual(landed.map(() => 60));
    await waitFor(() =>
      expect(shown().hand!.find((candidate) => candidate.id === leader.id)!.hiddenZone!.x).toBeGreaterThan(spotBefore.x)
    );

    /* Escape puts a carried piece back where it was, and the release that follows sends nothing. */
    const kept = () => shown().hand!.find((candidate) => candidate.id === leader.id)!.hiddenZone!;
    const resting = zoneLeader.getBoundingClientRect();
    const restX = resting.left + resting.width / 2;
    const restY = resting.top + resting.height / 2;
    const keptBefore = kept();
    press('pointerdown', restX, restY);
    press('pointermove', restX + 40, restY);
    await waitFor(() => expect(carried()).not.toBeNull());
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await waitFor(() => expect(carried()).toBeNull());
    press('pointerup', restX + 40, restY);
    await expect(kept()).toEqual(keptBefore);
    await expect(zoneLeader.getBoundingClientRect().left).toBeCloseTo(resting.left, 0);

    /* Leaving the window puts a carried piece back too, so a release it never saw moves nothing. */
    press('pointerdown', restX, restY);
    press('pointermove', restX + 40, restY);
    await waitFor(() => expect(carried()).not.toBeNull());
    window.dispatchEvent(new FocusEvent('blur'));
    await waitFor(() => expect(carried()).toBeNull());
    press('pointerup', restX + 40, restY);
    await expect(kept()).toEqual(keptBefore);

    /* A move the table refuses puts the piece back where the table keeps it. */
    const receive = table.receive.bind(table);
    table.receive = (message, seat) => {
      if (message.type === 'command' && message.action.kind === 'hand-zone') {
        table.deliver({ type: 'rejected', requestId: message.commandId, message: 'Refused for the story.' });
        return true;
      }
      return receive(message, seat);
    };
    press('pointerdown', restX, restY);
    press('pointermove', restX + 40, restY);
    press('pointerup', restX + 40, restY);
    await waitFor(() => expect(zoneLeader.getBoundingClientRect().left).toBeCloseTo(resting.left, 0));
    table.receive = receive;
    await expect(kept()).toEqual(keptBefore);

    /* E turns the piece under the pointer clockwise in 15° steps, and the turn is kept once the key comes up. */
    const over = (type: string) =>
      zoneLeader.dispatchEvent(
        new PointerEvent(type, { bubbles: true, pointerType: 'mouse', clientX: restX, clientY: restY })
      );
    over('pointerover');
    over('pointermove');
    /* A pointer reaches the piece a frame or more before a key goes down. */
    await new Promise((settle) => requestAnimationFrame(settle));
    for (const type of ['keydown', 'keydown', 'keyup']) {
      window.dispatchEvent(new KeyboardEvent(type, { key: 'e', bubbles: true }));
    }
    await waitFor(() => expect(kept().turn).toBe(2));
    await waitFor(() => expect(zoneLeader.style.transform).toBe('rotate(30deg)'));
    /* The turn is kept even when the pointer leaves the piece before the key comes up. */
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'q', bubbles: true }));
    over('pointerout');
    await new Promise((settle) => requestAnimationFrame(settle));
    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'q', bubbles: true }));
    await waitFor(() => expect(kept().turn).toBe(1));

    /* A turned piece is lifted from where it lies and laid where it is let go, without a jump. */
    const turnedBox = zoneLeader.getBoundingClientRect();
    const turnedX = turnedBox.left + turnedBox.width / 2;
    const turnedY = turnedBox.top + turnedBox.height / 2;
    press('pointerdown', turnedX, turnedY);
    press('pointermove', turnedX + 60, turnedY);
    await waitFor(() => expect(carried()).not.toBeNull());
    const liftedBox = carried()!.getBoundingClientRect();
    await expect(liftedBox.left + liftedBox.width / 2).toBeCloseTo(turnedX + 60, 0);
    press('pointerup', turnedX + 60, turnedY);
    const centreX = () => {
      const box = zoneLeader.getBoundingClientRect();
      return box.left + box.width / 2;
    };
    await waitFor(() => expect(centreX()).toBeCloseTo(turnedX + 60, 0));
    await expect(kept().turn).toBe(1);

    /* A turn's key that comes up while Alt is held for a close look still sends the turn. */
    over('pointerover');
    over('pointermove');
    await new Promise((settle) => requestAnimationFrame(settle));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', code: 'KeyE', bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keyup', { key: '´', code: 'KeyE', altKey: true, bubbles: true }));
    await waitFor(() => expect(kept().turn).toBe(2));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'q', bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'q', bubbles: true }));
    await waitFor(() => expect(kept().turn).toBe(1));

    /* Picking a piece up takes focus from a text field, so Q and E turn the carried piece instead of typing. */
    const field = canvasElement.ownerDocument.createElement('textarea');
    canvasElement.ownerDocument.body.append(field);
    field.focus();
    const fieldBox = zoneLeader.getBoundingClientRect();
    const fieldX = fieldBox.left + fieldBox.width / 2;
    const fieldY = fieldBox.top + fieldBox.height / 2;
    press('pointerdown', fieldX, fieldY);
    press('pointermove', fieldX + 30, fieldY);
    await waitFor(() => expect(carried()).not.toBeNull());
    await expect(canvasElement.ownerDocument.activeElement).toBe(zoneLeader);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', bubbles: true }));
    press('pointerup', fieldX + 30, fieldY);
    await waitFor(() => expect(kept().turn).toBe(2));
    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'e', bubbles: true }));
    field.remove();
    over('pointerover');
    over('pointermove');
    await new Promise((settle) => requestAnimationFrame(settle));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'q', bubbles: true }));
    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'q', bubbles: true }));
    await waitFor(() => expect(kept().turn).toBe(1));

    /* Leaving the window while Q is held sends the turn it shows, since the key comes up elsewhere. */
    over('pointerover');
    over('pointermove');
    await new Promise((settle) => requestAnimationFrame(settle));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'q', bubbles: true }));
    window.dispatchEvent(new FocusEvent('blur'));
    await waitFor(() => expect(kept().turn).toBeUndefined());
    over('pointerout');

    /* Holding Alt over a piece in the zone, or in the hand, shows its face large beside the pointer, as it does on the table. */
    const closeUp = () => canvasElement.ownerDocument.body.querySelector('[class*="closeUp"]');
    /* The pointer's own events carry Alt, as a real mouse's do while it is held. */
    const point = (target: Element, type: string) => {
      const bounds = target.getBoundingClientRect();
      const at = { clientX: bounds.left + bounds.width / 2, clientY: bounds.top + bounds.height / 2 };
      target.dispatchEvent(new PointerEvent(type, { bubbles: true, altKey: true, pointerType: 'mouse', ...at }));
    };
    for (const zonePiece of zonePieces) {
      point(zonePiece, 'pointerover');
      point(zonePiece, 'pointermove');
      await waitFor(() => expect(closeUp()).not.toBeNull());
      point(zonePiece, 'pointerout');
      await waitFor(() => expect(closeUp()).toBeNull());
    }
    await openTab(page, 'Hand');
    const handPiece = (await page.findAllByRole('button', { name: /from hand$/ }, { timeout: 30_000 }))[0]!;
    point(handPiece, 'pointerover');
    point(handPiece, 'pointermove');
    await waitFor(() => expect(closeUp()).not.toBeNull());
    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Alt', altKey: false }));
    await waitFor(() => expect(closeUp()).toBeNull());

    /* Carried past the zone's edge, the leader stays whole inside it, and is laid at the edge where it was let go. */
    await openTab(page, 'Private side-table');
    /* The zone drew its pieces afresh when its tab came back. */
    zoneLeader = await page.findByRole('button', { name: leaderName }, { timeout: 30_000 });
    const zone = zoneLeader.parentElement!.getBoundingClientRect();
    const insideZone = (box: DOMRect) =>
      box.left >= zone.left - 0.5 &&
      box.right <= zone.right + 0.5 &&
      box.top >= zone.top - 0.5 &&
      box.bottom <= zone.bottom + 0.5;
    const start = zoneLeader.getBoundingClientRect();
    press('pointerdown', start.left + start.width / 2, start.top + start.height / 2);
    press('pointermove', zone.right + 400, zone.top - 300);
    await waitFor(() => expect(carried()).not.toBeNull());
    await expect(insideZone(carried()!.getBoundingClientRect())).toBe(true);
    press('pointerup', zone.right + 400, zone.top - 300);
    await waitFor(() => expect(Math.round(zone.right - zoneLeader.getBoundingClientRect().right)).toBe(0));
    await expect(insideZone(zoneLeader.getBoundingClientRect())).toBe(true);
    await expect(shown().hand!.find((candidate) => candidate.id === leader.id)?.hiddenZone).toBeDefined();

    /* Its menu places it on the table instead, beside the faction's own token, face down as a play from the hand. */
    const edge = zoneLeader.getBoundingClientRect();
    const onTable = new Set(table.room.snapshot.table.pieces.map((candidate) => candidate.id));
    zoneLeader.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, clientX: edge.left, clientY: edge.top }));
    await userEvent.click(await page.findByRole('menuitem', { name: 'Place on table' }));
    await waitFor(() => expect(shown().hand!.some((candidate) => candidate.id === leader.id)).toBe(false));
    /* It leaves the hand under a new id, so nobody can tell which leader was played. */
    const placed = table.room.snapshot.table.pieces.find((candidate) => !onTable.has(candidate.id))!;
    await expect(placed.stackKey).toBe(stored.stackKey);
    const token = factionTokenOf(table.room.snapshot.table.pieces, faction)!;
    await expect(
      Math.hypot(placed.position[0] - token.position[0], placed.position[2] - token.position[2])
    ).toBeLessThan(2);
  },
});

/** The battle beacon at the Battle phase: pick the acrylic disc up over the tracker's Battle disc and drop it on a territory; it lies flat and fades as the battle shows. */
export const BattleBeacon = meta.story({
  args: { step: chapter('Battle') },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await expect(
      page.findByRole('button', { name: 'Drag battle marker onto territory' }, { timeout: 30_000 })
    ).resolves.toBeInTheDocument();
  },
});

/** A card dragged out of the hand and let go over the table is played there, onto the live table. */
export const HandToTable = meta.story({
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await sandboxReady(page);
    const table = sandbox.table!;
    const handSize = shown().hand!.filter((candidate) => !candidate.hiddenZone).length;
    await openTab(page, 'Hand');
    const card = (await page.findAllByRole('button', { name: /from hand$/ }, { timeout: 30_000 }))[0]!;
    const scene = canvasElement.ownerDocument.querySelector('canvas')!.getBoundingClientRect();
    const from = card.getBoundingClientRect();
    const start = { x: from.left + from.width / 2, y: from.top + from.height / 2 };
    const end = { x: scene.left + scene.width / 2, y: scene.top + scene.height / 2 };
    const pointer = (type: string, x: number, y: number, on: EventTarget) =>
      on.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          isPrimary: true,
          pointerId: 1,
          button: 0,
          buttons: 1,
          clientX: x,
          clientY: y,
        })
      );
    pointer('pointerdown', start.x, start.y, card);
    for (let step = 1; step <= 12; step++) {
      pointer(
        'pointermove',
        start.x + ((end.x - start.x) * step) / 12,
        start.y + ((end.y - start.y) * step) / 12,
        canvasElement.ownerDocument
      );
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
    pointer('pointerup', end.x, end.y, canvasElement.ownerDocument);
    await waitFor(() => expect(shown().hand!.filter((candidate) => !candidate.hiddenZone)).toHaveLength(handSize - 1), {
      timeout: 10_000,
    });
    await expect(table.refusal).toBeUndefined();
  },
});

/**
 * Seat 1 draws the seven Dreamrules tech tokens at random from the game box, one press at a time: each lands face up on the table at leader size, and once none are left the button turns off and its tooltip says why.
 */
export const DrawRandomTechToken = meta.story({
  args: { step: chapter('Shipment and Movement'), seat: 'seat-1' },
  beforeEach: ({ args }) =>
    install(() =>
      sandboxTransport({
        start: Number(args.step ?? 1) - 1,
        seat: String(args.seat ?? 'seat-1'),
        prepare: (stored) => withTechTokens(stored),
      })
    )(),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await sandboxReady(page);
    await openTab(page, 'Game box');
    const tokens = () => shown().table.pieces.filter(isTechToken);
    const button = page.getByRole('button', { name: 'Draw random tech token' });
    for (let left = 7; left > 0; left--) {
      await expect(drawableTechTokens(tokens())).toHaveLength(left);
      await userEvent.click(button);
      await waitFor(() => expect(drawableTechTokens(tokens())).toHaveLength(left - 1));
    }
    const drawn = tokens().filter((candidate) => !candidate.inventory);
    await expect(new Set(drawn.map((candidate) => candidate.items[0]!.artwork?.name)).size).toBe(7);
    for (const token of drawn) {
      await expect(token.items[0]!.faceUp).toBe(true);
      await expect(troopScale(token)).toBe(troopScale({ kind: 'force', stackKey: 'leader:any' }));
    }
    /* A page story cannot wait on a tooltip opening, so it checks only that the button is off. */
    await waitFor(() => expect(button).toHaveAttribute('aria-disabled', 'true'));
  },
});

/**
 * Seat 1 draws a Discovery token at random from the game box: one of the three tokens behind the first back leaves the box and lands face down on the table, under a new name the box never showed, and the log says a token was drawn without saying which.
 * Open the Game box Panel and press a "Draw random discovery token" on the Disc tokens shelf to try it by hand.
 */
export const DrawRandomDiscoveryToken = meta.story({
  args: { step: chapter('Shipment and Movement'), seat: 'seat-1' },
  beforeEach: ({ args }) =>
    install(() =>
      sandboxTransport({
        start: Number(args.step ?? 1) - 1,
        seat: String(args.seat ?? 'seat-1'),
        prepare: withDiscoveryTokensInBox,
      })
    )(),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await sandboxReady(page);
    await openTab(page, 'Game box');
    const discovery = () => shown().table.pieces.filter((candidate) => candidate.id.startsWith('discovery-'));
    const boxed = discovery().map((candidate) => candidate.id);
    await expect(boxed).toHaveLength(5);
    await userEvent.click(await page.findByRole('button', { name: 'Draw random discovery token, back 1 of 2' }));
    await waitFor(() => expect(discovery()).toHaveLength(4));
    const drawn = shown().table.pieces.filter((candidate) => !candidate.inventory && candidate.id.startsWith('drawn-'));
    await expect(drawn).toHaveLength(1);
    await expect(drawn[0]!.items).toEqual([expect.objectContaining({ faceUp: false })]);
    await expect(drawn[0]!.items[0]!.artwork?.front).toBeUndefined();
    await expect(shown().table.events[0]?.message).toMatch(/drew a discovery token at random from the game box/);
    await expect(sandbox.table!.refusal).toBeUndefined();
  },
});

/* Where the other seats ping in turn while Seat 1 looks at the left bay: the right bay and the tanks out of view, then the map and the far rim. */
const OUT_OF_VIEW_PINGS: readonly [number, number, number][] = [
  [SIDE_SHELF_CENTER_X, 0.38, 0],
  [0, 0.38, (TANKS_PAD.innerRadius + TANKS_PAD.outerRadius) / 2],
  [0, 0.38, 0],
  [1.5, 0.38, -7],
];
const PING_EVERY_MS = 1600;
/* The other seats' pinging, which starts once the camera has turned and stops when the story leaves. */
let pinging: ReturnType<typeof setInterval> | undefined;

/* Where the other seats ping in view of Seat 1: four spots on the map, clear of the bidding prompt over its middle. */
const IN_VIEW_PINGS: readonly [number, number, number][] = [
  [-0.4, 0.38, 2.2],
  [1.6, 0.38, -1.2],
  [-1.8, 0.38, 0.6],
  [0.6, 0.38, 1.8],
];
/* One spot pinged again a while after its ping has gone, so the whole life shows each time: landing, ripples, hold and fade. */
const PING_AGAIN_MS = PING_MS + 1500;
/* Pings a quarter of a life apart stand side by side at every stage of it. */
const PING_STAGGER_MS = PING_MS / 4;

/* Another seat pings the next of `spots`, each seat in turn. */
function pingFromAnotherSeat(turn: number, spots: readonly [number, number, number][] = OUT_OF_VIEW_PINGS) {
  const transport = sandbox.transport;
  const view = sandbox.table?.frame().snapshot;
  if (!transport?.connected() || !view) {
    return;
  }
  const others = (view.roster?.seats ?? []).filter((seat) => seat.id !== sandbox.table!.seat && seat.faction);
  const seat = others[turn % Math.max(others.length, 1)];
  if (!seat) {
    return;
  }
  transport.deliver({
    type: 'ping',
    ping: {
      connectionId: `ping-${seat.id}`,
      viewerSeat: seat.id,
      displayName: view.controls?.players.find((player) => player.seat === seat.id)?.name ?? seat.id,
      color: seat.faction!.color,
      position: spots[turn % spots.length]!,
    },
  });
}

/* The wheel over the left bay moves in on it, as a player's own scrolling does. */
async function lookCloselyAtLeftBay(document: Document) {
  const canvas = await waitFor(
    () => {
      const ready = document.querySelector<HTMLCanvasElement>('canvas[data-play-camera="ready"]');
      if (!ready) {
        throw new Error('The play camera is not ready yet.');
      }
      return ready;
    },
    { timeout: 30_000 }
  );
  const box = canvas.getBoundingClientRect();
  for (let turn = 0; turn < 6; turn++) {
    canvas.dispatchEvent(
      new WheelEvent('wheel', {
        deltaY: -300,
        bubbles: true,
        cancelable: true,
        clientX: box.left + box.width * 0.12,
        clientY: box.top + box.height * 0.5,
      })
    );
  }
}

/* The other seats start pinging `spots` every `every` ms; the story's cleanup stops them. */
function keepPinging(spots: readonly [number, number, number][], every: number) {
  let turn = 0;
  pingFromAnotherSeat(turn, spots);
  clearInterval(pinging);
  pinging = setInterval(() => pingFromAnotherSeat(++turn, spots), every);
}

function stopPinging() {
  clearInterval(pinging);
  pinging = undefined;
}

/* A ping in view is live on the page and shows no edge marker: its mark stands on the table itself. */
async function expectPingInView(canvasElement: HTMLElement) {
  await waitFor(
    async () => {
      const live = canvasElement.ownerDocument.querySelectorAll('[data-ping-edge]');
      await expect(live.length).toBeGreaterThan(0);
      await expect(canvasElement.ownerDocument.querySelector('[data-ping-edge][data-shown]')).toBeNull();
    },
    { timeout: 20_000 }
  );
}

/**
 * Another seat pings a spot on the map, and again a while after each ping has gone.
 * The ping marks its spot for five seconds: a chip with a dot in the pinger's faction colour inside a ring of that colour, ripples spreading from it for four seconds, then a hold and a fade over the last second (#3046).
 * By hand: zoom in and out, and the mark keeps its size on screen.
 */
export const PingInView = meta.story({
  globals: { motion: 'on' },
  beforeEach: () => stopPinging,
  play: async ({ canvasElement }) => {
    await sandboxReady(within(canvasElement.ownerDocument.body));
    keepPinging(IN_VIEW_PINGS.slice(0, 1), PING_AGAIN_MS);
    await expectPingInView(canvasElement);
  },
});

/**
 * The other seats ping four spots on the map in turn, a quarter of a ping's life apart, so the table always shows a ping at each stage: just landed, rippling, holding and fading out.
 * Each stands in its own faction's colour;
 * the light rims keep a dark faction's ring plain on the board.
 */
export const PingsHoldWhereTheyLanded = meta.story({
  globals: { motion: 'on' },
  beforeEach: () => stopPinging,
  play: async ({ canvasElement }) => {
    await sandboxReady(within(canvasElement.ownerDocument.body));
    keepPinging(IN_VIEW_PINGS, PING_STAGGER_MS);
    await expectPingInView(canvasElement);
    /* A ping outlives the three that follow it, so four stand at once. */
    await waitFor(
      () => expect(canvasElement.ownerDocument.querySelectorAll('[data-ping-edge]').length).toBeGreaterThanOrEqual(3),
      { timeout: 20_000 }
    );
  },
});

/** Seat 1 looks straight down on the whole table while the other seats ping the map in turn: the marks lie flat and are sized for the view, so they read from here as from the seat. */
export const PingsFromTopDown = meta.story({
  globals: { motion: 'on' },
  beforeEach: () => stopPinging,
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await sandboxReady(page);
    await userEvent.click(await page.findByRole('button', { name: 'Top-down camera' }));
    keepPinging(IN_VIEW_PINGS, PING_STAGGER_MS);
    await expectPingInView(canvasElement);
  },
});

/**
 * With Reduce motion on, a ping is the same mark standing still for the same five seconds, without ripples;
 * only its fade remains.
 * The other seats ping the map in turn, so a new mark appears as an old one goes.
 */
export const PingWithReducedMotion = meta.story({
  globals: { motion: 'reduce' },
  beforeEach: () => stopPinging,
  play: async ({ canvasElement }) => {
    await sandboxReady(within(canvasElement.ownerDocument.body));
    keepPinging(IN_VIEW_PINGS, PING_STAGGER_MS * 2);
    await expectPingInView(canvasElement);
  },
});

/* One ping at a time, a second after the last has gone, so a look shows its whole life alone: landing, holding and fading. */
const PING_LOOK_EVERY_MS = PING_MS + 1000;

/* The other seats ping one spot on the map in turn, each in its own faction's colour, with every ping drawn in `look`; the table goes back to its own look when the story leaves. */
function pingLook(
  look: PingLook,
  motion: 'on' | 'reduce' = 'on',
  every = PING_LOOK_EVERY_MS,
  spot = IN_VIEW_PINGS[0]!
) {
  return {
    globals: { motion },
    beforeEach: () => {
      setPingLook(look);
      return () => {
        stopPinging();
        setPingLook();
      };
    },
    play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
      await sandboxReady(within(canvasElement.ownerDocument.body));
      keepPinging([spot], every);
      await expectPingInView(canvasElement);
    },
  };
}

/**
 * Ping look 1 of 5 (#3046): a column of light in the pinger's faction colour rises from a ring on the spot and fades upwards, standing clear of the pieces round it.
 * By hand: switch to the top-down camera, and the beacon is the glowing disc at its foot.
 */
export const PingLookBeacon = meta.story(pingLook('beacon'));

/**
 * Ping look 2 of 5 (#3046): a map pin in the pinger's faction colour drops onto the spot with a small bounce, then bobs gently over a ring on the spot.
 * It always faces the camera.
 */
export const PingLookPin = meta.story(pingLook('pin'));

/** Ping look 3 of 5 (#3046): thin rings in the pinger's faction colour sweep far out from a crisp dot on the spot, again and again, with no chip. */
export const PingLookSonar = meta.story(pingLook('sonar'));

/** Ping look 4 of 5 (#3046): four corner brackets in the pinger's faction colour close in on a dot on the spot and lock, then hold with a slow pulse. */
export const PingLookReticle = meta.story(pingLook('reticle'));

/** Ping look 5 of 5 (#3046): a soft glow in the pinger's faction colour lies on the table round the spot and breathes, inside a thin outline. */
export const PingLookGlow = meta.story(pingLook('glow'));

/** With Reduce motion on, the pin stands on the spot at once, without drop, bounce or bob, for the same five seconds; only its fade remains. */
export const PingLookPinWithReducedMotion = meta.story(pingLook('pin', 'reduce'));

/* The beacon's variations last two and a half seconds; one lands every four, so each shows alone. */
const SHORT_LOOK_EVERY_MS = 4000;
/* Nearer Seat 1 than the other looks' spot, so the whole column stands over the map and none of it runs up behind the bidding prompt. */
const SHORT_LOOK_SPOT: [number, number, number] = [-0.6, 0.38, 3.4];
const shortPingLook = (look: PingLook, motion: 'on' | 'reduce' = 'on') =>
  pingLook(look, motion, SHORT_LOOK_EVERY_MS, SHORT_LOOK_SPOT);

/**
 * Beacon variation 1 of 5 (#3046): a thin bright beam, a narrow core of light inside a soft halo in the pinger's faction colour, over a bright ring on the spot.
 * Like all five it is half the beacon's height and gone in two and a half seconds: up in a third of a second, then a hold, then a fade.
 */
export const PingLookBeam = meta.story(shortPingLook('beam'));

/** Beacon variation 2 of 5 (#3046): a flare shoots up out of the spot, lets go of the ground and goes out from the bottom up; the ring it leaves on the spot fades last. */
export const PingLookFlare = meta.story(shortPingLook('flare'));

/** Beacon variation 3 of 5 (#3046): a spotlight, a cone of light in the pinger's faction colour falling from above onto the spot, comes on wide and closes onto a lit pool on the table. */
export const PingLookSpotlight = meta.story(shortPingLook('spotlight'));

/** Beacon variation 4 of 5 (#3046): a column in the pinger's faction colour flashes twice and settles, and each flash sends a ripple out from the ring at its foot. */
export const PingLookPulse = meta.story(shortPingLook('pulse'));

/** Beacon variation 5 of 5 (#3046): a soft pillar, full in the pinger's faction colour at its foot and thinning to nothing at the top, over a gentle glow and ring; the closest to the beacon. */
export const PingLookPillar = meta.story(shortPingLook('pillar'));

/** With Reduce motion on, a beacon variation stands still in its settled shape for the same two and a half seconds: the flare is its whole shaft on the spot, with nothing rising or leaving. */
export const PingLookFlareWithReducedMotion = meta.story(shortPingLook('flare', 'reduce'));

/**
 * Seat 1 looks closely at the left bay, and the other seats keep pinging elsewhere: on the map, the right bay, the tanks and the far rim.
 * Each ping out of view shows on the edge of the table, pulsing in the pinger's colour with an arrow towards where it landed, for the five seconds the ping lasts (#2672).
 * By hand: scroll back out, or pan with the arrow keys, and the markers follow;
 * once a ping is in view only its mark on the table shows.
 */
export const PingsOutOfView = meta.story({
  /* The meta installs the table; this story owns only the other seats' pinging. */
  beforeEach: () => stopPinging,
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await sandboxReady(page);
    await lookCloselyAtLeftBay(canvasElement.ownerDocument);
    keepPinging(OUT_OF_VIEW_PINGS, PING_EVERY_MS);
    const marker = await waitFor(
      () => {
        const shown = canvasElement.ownerDocument.querySelector<HTMLElement>('[data-ping-edge][data-shown]');
        if (!shown) {
          throw new Error('No edge marker shows yet.');
        }
        return shown;
      },
      { timeout: 20_000 }
    );
    /* The marker stands on the edge of the room the chrome leaves, its arrow pointing outwards, away from the view's centre. */
    const canvas = marker.parentElement!.querySelector('canvas')!;
    const { width, height } = canvas.getBoundingClientRect();
    const chrome = tableChromeInsets(canvas);
    const place = /translate3d\(([-\d.]+)px, ?([-\d.]+)px/.exec(marker.style.transform)!;
    const [x, y] = [Number(place[1]), Number(place[2])];
    /* Or it steps aside from the Panel dock's pill, which covers only part of the right edge. */
    const docks = tableChromeObstacles(canvas).flatMap((rect) => [rect.left - x, y - rect.bottom, rect.top - y]);
    const edges = [x - chrome.left, width - chrome.right - x, y - chrome.top, height - chrome.bottom - y, ...docks];
    await expect(Math.min(...edges.map((gap) => Math.abs(gap - 40)))).toBeLessThan(1);
    /* Two pulse rings, then the heading that turns the arrow. */
    const heading = marker.children[2] as HTMLElement;
    const angle = Number.parseFloat(heading.style.rotate);
    await expect((x - width / 2) * Math.cos(angle) + (y - height / 2) * Math.sin(angle)).toBeGreaterThan(0);
  },
});

/**
 * The Emperor carries its revived troops and then its board troops onto its own faction token: each time they join the Normal reserve face up, and both reserves stand on their setup spots, Normal first, as setup dealt them.
 */
export const TroopsGoBackToTheirReserves = meta.story({
  ...messyReservesSandbox,
  play: async ({ canvasElement }) => {
    await sandboxReady(within(canvasElement.ownerDocument.body));
    const table = sandbox.table!;
    const token = factionTokenOf(shown().table.pieces, 'emperor')!;
    const spots = factionSupplyLayout(seatAngleOf(shown().roster, 'emperor')!, 2).reserves;
    const reserves = () =>
      shown()
        .table.pieces.filter((candidate) => !candidate.inventory && troopFactionOf(candidate) === 'emperor')
        .filter((candidate) => spots.some((spot) => planarDistance(candidate.position, spot) < 0.01));
    const carryHome = async (id: string) => {
      table.receive({
        type: 'begin',
        carryId: id,
        sourcePieceId: id,
        expectedVersion: shown().versions[id]!,
        pickup: 'whole',
      });
      table.receive({ type: 'drop', commandId: `${id}-drop`, carryId: id, position: token.position, orientation: 0 });
      await expect(table.refusal).toBeUndefined();
      await expect(shown().table.events[0]?.command).toBe('troops.reserve');
    };
    const normalKey = shown().table.pieces.find((candidate) => candidate.id === 'sandbox-on-board')!.stackKey;
    await carryHome('sandbox-revived');
    await carryHome('sandbox-on-board');
    /* Which spot each kind takes depends on where the seat sits, so each reserve is found by its kind: the board troops are Normal. */
    const normal = reserves().find((pile) => pile.stackKey === normalKey);
    const sardaukar = reserves().find((pile) => pile.stackKey !== normalKey);
    await expect(normal?.items).toHaveLength(15);
    await expect(normal?.items.every((item) => item.faceUp)).toBe(true);
    await expect(sardaukar?.items).toHaveLength(5);
    await expect(shown().table.pieces.some((candidate) => candidate.id.startsWith('sandbox-'))).toBe(false);
  },
});

type Loose = { inventory?: unknown; kind: string; stackKey?: string | null };
const troopsOf = <Piece extends Loose>(pieces: readonly Piece[], faction: string) =>
  pieces.filter(
    (candidate) =>
      !candidate.inventory && candidate.kind === 'force' && !!candidate.stackKey?.startsWith(`troops:${faction}:`)
  );

/* Where a sector line runs through a territory, by the line's number and how far out from the centre. */
const SECTOR_LINE_DROPS = [
  { line: 8, out: 2.75 },
  { line: 4, out: 2.3 },
  { line: 12, out: 2.65 },
  { line: 14, out: 1.35 },
  { line: 15, out: 3.55 },
  { line: 17, out: 1.05 },
] as const;

/* A point on a sector line, a hair to the clockwise or counterclockwise side of it. */
function onSectorLine({ line, out }: { line: number; out: number }, side: number): [number, number, number] {
  const angle = (line * Math.PI * 2) / TABLE_SECTOR_COUNT;
  return [out * Math.cos(angle) - Math.sin(angle) * side, 0.4, out * Math.sin(angle) + Math.cos(angle) * side];
}

/**
 * Six troops are let go right on sector lines through the Habbanya erg, Cielago depression, Tsimpo, Imperial basin, Old gap and the Minor erg.
 * Each steps into the sector it was let go in: no more than 30% of it hangs over the line, as no more than 30% may hang over a territory's border.
 * By hand: drag troops onto any sector line or border and let go.
 */
export const TroopsSitInOneSector = meta.story({
  args: { step: chapter('Shipment and Movement'), seat: 'seat-1' },
  beforeEach: ({ args }: { args: { step?: number; seat?: string } }) =>
    install(() => sandboxTransport({ start: Number(args.step ?? 1) - 1, seat: String(args.seat ?? 'seat-1') }))(),
  play: async ({ canvasElement }) => {
    await sandboxReady(within(canvasElement.ownerDocument.body));
    const table = sandbox.table!;
    const before = new Set(shown().table.pieces.map((candidate) => candidate.id));
    const factions = shown()
      .roster!.seats.flatMap((seat) => (seat.faction ? [seat.faction.id] : []))
      .filter((faction) => troopsOf(shown().table.pieces, faction).length > 0);
    for (const [index, drop] of SECTOR_LINE_DROPS.entries()) {
      const source = troopsOf(shown().table.pieces, factions[index % factions.length]!)[0]!;
      const carryId = `sector-line-${index}`;
      table.receive({
        type: 'begin',
        carryId,
        sourcePieceId: source.id,
        expectedVersion: shown().versions[source.id]!,
        pickup: 'top',
      });
      table.receive({
        type: 'drop',
        commandId: `${carryId}-drop`,
        carryId,
        position: onSectorLine(drop, index % 2 === 0 ? 0.001 : -0.001),
        orientation: 0,
      });
      await expect(table.refusal).toBeUndefined();
    }
    /* Each troop let go on a line rests in the sector on the side it was let go, no more than 30% of it outside that sector's part of its territory. */
    const board = arrakisBoardCapture.definition;
    for (const [index, drop] of SECTOR_LINE_DROPS.entries()) {
      const [x, , z] = onSectorLine(drop, index % 2 === 0 ? 0.001 : -0.001);
      const sector = tableSectorAt([x, z]);
      const placed = shown().table.pieces.filter(
        (candidate) =>
          !before.has(candidate.id) &&
          packsInTerritory(candidate) &&
          Math.hypot(candidate.position[0] - x, candidate.position[2] - z) < 0.5
      );
      await expect(placed).toHaveLength(1);
      const point: [number, number] = [placed[0]!.position[0], placed[0]!.position[2]];
      const radius = footprintReach(placed[0]!);
      const territory = territoryShapeAt(board, [x, z])!;
      await expect(tableSectorAt(point)).toBe(sector);
      await expect(restsInside(restingPart(territory, point), point, radius)).toBe(true);
    }
  },
});

/* The narrowest sectors of the official board: each is smaller than a troop, or a leader, or too small for a second stack beside the first. */
const NARROW_SECTORS = [
  { name: 'Harg pass', sector: 2 },
  { name: 'False wall east', sector: 15 },
  { name: 'False wall east', sector: 16 },
  { name: 'False wall east', sector: 17 },
  { name: 'False wall east', sector: 0 },
  { name: 'False wall east', sector: 1 },
  { name: 'Harg pass', sector: 1 },
  { name: 'Tsimpo', sector: 11 },
  { name: 'Wind pass', sector: 10 },
  { name: 'Imperial basin', sector: 15 },
  { name: 'Old gap', sector: 13 },
  { name: 'Old gap', sector: 15 },
  { name: 'Rim wall west', sector: 15 },
] as const;

/* The points of a territory's stretch within one sector, a grid step apart. */
function pointsOfSector(name: string, sector: number): [number, number][] {
  const territory = tableTerritories(arrakisBoardCapture.definition).find((candidate) => candidate.name === name)!;
  const box = territoryBounds(territory);
  const inside: [number, number][] = [];
  for (let x = box.minX; x <= box.maxX; x += 0.02) {
    for (let z = box.minZ; z <= box.maxZ; z += 0.02) {
      if (territoryContains(territory, [x, z]) && tableSectorAt([x, z]) === sector) {
        inside.push([x, z]);
      }
    }
  }
  return inside;
}

/**
 * Three troops of different factions are let go in each of the board's narrowest sectors: the five of False wall east, both of Harg pass, Tsimpo, Wind pass, Imperial basin, Old gap and Rim wall west.
 * Each rests with its centre in the sector it was let go in: a sector too narrow for the 30% rule lets it hang further over the edges, and one with no room left lets it overlap the stacks already there.
 * By hand: drag troops into any of those sectors and let go.
 */
export const TroopsLandInNarrowSectors = meta.story({
  args: { step: chapter('Shipment and Movement'), seat: 'seat-1' },
  beforeEach: ({ args }: { args: { step?: number; seat?: string } }) =>
    install(() => sandboxTransport({ start: Number(args.step ?? 1) - 1, seat: String(args.seat ?? 'seat-1') }))(),
  play: async ({ canvasElement }) => {
    await sandboxReady(within(canvasElement.ownerDocument.body));
    const table = sandbox.table!;
    const factions = shown()
      .roster!.seats.flatMap((seat) => (seat.faction ? [seat.faction.id] : []))
      .filter((faction) => troopsOf(shown().table.pieces, faction).length > 0);
    /* Where each drop landed, by territory and sector, checked together once every drop is in. */
    const landed: string[] = [];
    for (const [count, { name, sector }] of NARROW_SECTORS.entries()) {
      const inside = pointsOfSector(name, sector);
      const middle = inside[Math.floor(inside.length / 2)]!;
      /* How far a faction's own troops lie from a point, so a drop never lands on one of them and joins it. */
      const clearOfOwn = (faction: string, [x, z]: [number, number]) =>
        Math.min(
          Infinity,
          ...troopsOf(shown().table.pieces, faction).map((candidate) =>
            Math.hypot(candidate.position[0] - x, candidate.position[2] - z)
          )
        );
      /* The three factions whose troops lie farthest from the middle of the sector. */
      const away = [...factions].sort((a, b) => clearOfOwn(b, middle) - clearOfOwn(a, middle));
      for (const faction of away.slice(0, 3)) {
        /* Aimed at the middle, or where the sector is clearest of the faction's own troops when one lies there, as a player would. */
        const [x, z] = inside.reduce(
          (best, point) =>
            Math.min(0.4, clearOfOwn(faction, point)) > Math.min(0.4, clearOfOwn(faction, best)) ? point : best,
          middle
        );
        const drop: [number, number, number] = [x, 0.4, z];
        const before = new Set(shown().table.pieces.map((candidate) => candidate.id));
        /* From the faction's biggest pile, its reserves, never a troop already set down. */
        const source = troopsOf(shown().table.pieces, faction).sort((a, b) => b.items.length - a.items.length)[0]!;
        const carryId = `narrow-${count}-${faction}`;
        table.receive({
          type: 'begin',
          carryId,
          sourcePieceId: source.id,
          expectedVersion: shown().versions[source.id]!,
          pickup: 'top',
        });
        table.receive({ type: 'drop', commandId: `${carryId}-drop`, carryId, position: drop, orientation: 0 });
        const placed = shown().table.pieces.filter(
          (candidate) =>
            !before.has(candidate.id) &&
            packsInTerritory(candidate) &&
            Math.hypot(candidate.position[0] - drop[0], candidate.position[2] - drop[2]) < 0.6
        );
        const point: [number, number] = placed.length === 1 ? [placed[0]!.position[0], placed[0]!.position[2]] : [0, 0];
        landed.push(
          placed.length === 1
            ? `${territoryShapeAt(arrakisBoardCapture.definition, point)?.name} ${tableSectorAt(point)}`
            : `${table.refusal ?? 'nothing'} in ${name} ${sector}`
        );
      }
    }
    await expect(landed).toEqual(NARROW_SECTORS.flatMap(({ name, sector }) => Array(3).fill(`${name} ${sector}`)));
  },
});

/** Seat 1 sets a troop stack on a Discovery token and moves the token: the troops ride along, keeping their place on it, as on the HMS. */
export const DiscoveryTokenCarriesTroops = meta.story({
  ...discoverySandbox,
  play: async ({ canvasElement }) => {
    await sandboxReady(within(canvasElement.ownerDocument.body));
    const faction = shown().bank!.factionId;
    const disc = () => shown().table.pieces.find((candidate) => candidate.id === 'discovery-1')!;
    const stack = shown().table.pieces.find(
      (candidate) =>
        !candidate.inventory && candidate.kind === 'force' && !!candidate.stackKey?.startsWith(`troops:${faction}:`)
    )!;
    const [x, , z] = disc().position;
    await carryWhole('onto-discovery', stack.id, [x + 0.05, 0.4, z - 0.05]);
    const riding = () => shown().table.pieces.find((candidate) => candidate.id === stack.id)!;
    const before = [riding().position[0] - x, riding().position[2] - z];
    await carryWhole('move-discovery', disc().id, [x + 1.2, 0.4, z + 0.6], disc().orientation);
    const [nextX, , nextZ] = disc().position;
    await expect(nextX).not.toBeCloseTo(x);
    await expect(riding().position[0] - nextX).toBeCloseTo(before[0]!);
    await expect(riding().position[2] - nextZ).toBeCloseTo(before[1]!);
  },
});
