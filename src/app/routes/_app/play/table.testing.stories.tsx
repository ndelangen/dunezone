import { testingPreview } from '@sb/preview';
import { waitForFrame } from '@sb/storyWaits';
import { isFactionToken } from '@shared/play/factionToken';
import { TABLE_PHASES } from '@shared/play/phases';
import { spiceBankSlot, createSpiceStack } from '@shared/play/spiceBank';
import { SHARED_ITEM_PLACEMENT_ANCHORS } from '@shared/play/tableFurnitureLayout';
import { restingPositionAt, stackTopHeight } from '@shared/play/tableGeometry';
import { TRACKER_DISC_TOP_Y } from '@shared/play/tableTrackers';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import { setCameraTilt } from '../../../widgets/tabletop/cameraTilt';
import { tableOverlayRects } from '../../../widgets/tabletop/seatedHeader';
import { gameMeta, install, lastCommand, session } from './game.stories.fixture';
import { beginPhase, mapViewPoint, tablePage, waitForPlayCamera, openPieceMenu } from './playing.stories.fixture';
import {
  factions,
  playingSnapshot,
  productTransport,
  playingSnapshot as initialSnapshot,
} from './product.stories.fixture';
import { reviewableSnapshot, reviewCheckpoints, reviewOf, reviewTransport } from './review.stories.fixture';
import { openTableSettings } from './table.stories.fixture';

const meta = testingPreview.meta({
  ...gameMeta,
  title: 'Play/Table',
});

/* A tag's placement rounds to whole pixels, so a glide that settles a hair short of the pose can land one pixel off (#1957). */
async function expectPlacementNear(actual: string | undefined, expected: string | undefined) {
  const parse = async (transform: string | undefined) => {
    const match = transform?.match(/^translate3d\((-?[\d.]+)px, (-?[\d.]+)px, (-?[\d.]+)px\)(.*)$/);
    await expect(match, `an unexpected placement: ${transform}`).toBeTruthy();
    return { x: Number(match![1]), y: Number(match![2]), rest: `${match![3]}${match![4]}` };
  };
  const [got, want] = [await parse(actual), await parse(expected)];
  await expect(Math.abs(got.x - want.x), `${actual} against ${expected}`).toBeLessThanOrEqual(1);
  await expect(Math.abs(got.y - want.y), `${actual} against ${expected}`).toBeLessThanOrEqual(1);
  await expect(got.rest).toBe(want.rest);
}

/* The camera toggle and each control of the header's toolbar take the pointer at their top, middle and bottom. */
async function expectControlsTakeThePointer(shell: HTMLElement) {
  const header = shell.querySelector('header')!;
  const picker = within(shell).getByRole('group', { name: 'Table view' });
  const controls = [
    ...within(picker).getAllByRole('button'),
    ...within(header).getAllByRole('button', { name: /^(Game menu|More phase actions|Next phase)$/ }),
  ];
  for (const control of controls) {
    const box = control.getBoundingClientRect();
    for (const y of [box.top + 2, box.top + box.height / 2, box.bottom - 2]) {
      const hit = shell.ownerDocument.elementFromPoint(box.left + box.width / 2, y);
      await expect(
        control.contains(hit),
        `${control.textContent} at ${Math.round(y)} hits ${hit?.outerHTML.slice(0, 80)}`
      ).toBe(true);
    }
  }
}

/** Where the top of the treachery deck shows on the map view. */
function deckPoint(document: Document) {
  const deck = playingSnapshot().table.pieces.find((piece) => piece.id === 'treachery-deck')!;
  return mapViewPoint(document, [deck.position[0], deck.position[1] + stackTopHeight(deck), deck.position[2]]);
}

function theDeckShuffled() {
  return waitFor(() =>
    expect(lastCommand()).toMatchObject({
      type: 'command',
      action: { kind: 'deck-shuffle', pieceId: 'treachery-deck' },
    })
  );
}

/** The pointer moves to the camera toggle, so a pointerleave reaches the canvas and each ancestor that does not contain the toggle. */
function leaveTheCanvas(page: ReturnType<typeof within>, scene: HTMLCanvasElement, pointer: PointerEventInit) {
  const picker = page.getByRole('group', { name: 'Table view' });
  for (let left: Element | null = scene; left && !left.contains(picker); left = left.parentElement) {
    left.dispatchEvent(new PointerEvent('pointerleave', { ...pointer, bubbles: false }));
  }
}

export const Controls = meta.story({
  globals: { motion: 'on' },
  beforeEach: install(() => productTransport()),
  play: async ({ canvasElement }) => {
    const { page, shell, document } = await tablePage(canvasElement);
    /* The camera button opens its tilt, and the camera follows the slider to either end. */
    await userEvent.click(
      within(page.getByRole('group', { name: 'Table view' })).getByRole('button', { name: 'Camera tilt' })
    );
    const slider = await page.findByRole('slider', { name: 'Camera tilt' });
    slider.focus();
    for (const [key, tilt] of [
      ['{End}', '1'],
      ['{Home}', '0'],
    ] as const) {
      await userEvent.keyboard(key);
      await expect(shell).toHaveAttribute('data-camera-tilt', tilt);
    }
    await userEvent.keyboard('{Escape}');

    /* The header's controls lead the Tab order: Tab from the page start reaches the header before the chrome under it. The pointer rests on the camera toggle, not the table, so Tab moves focus instead of pinging (#2043). */
    const header = shell.querySelector('header')!;
    const launcher = page.getByRole('button', { name: /^Controls/ });
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    let focused: Element | null = null;
    for (let press = 0; press < 50 && focused !== launcher && !header.contains(focused); press++) {
      await userEvent.tab();
      focused = document.activeElement;
    }
    await expect(header.contains(focused), `Tab reaches ${focused?.outerHTML.slice(0, 80)} first`).toBe(true);

    const counters = Array.from(shell.querySelectorAll<HTMLElement>('.scene-piece-count'));
    /* Faction tokens are one of a kind, so they never show a count, not even with Alt held. */
    const uncounted = counters.filter((counter) => counter.hasAttribute('data-uncounted'));
    const factionTokenIds = playingSnapshot()
      .table.pieces.filter((piece) => isFactionToken(piece))
      .map((piece) => piece.id)
      .sort((a, b) => a.localeCompare(b));
    await expect(factionTokenIds.length).toBeGreaterThan(0);
    await expect(uncounted.map((counter) => counter.dataset.pieceId ?? '').sort((a, b) => a.localeCompare(b))).toEqual(
      factionTokenIds
    );
    await expect(counters.length).toBeGreaterThan(uncounted.length);
    for (const counter of counters) {
      await expect(counter).not.toBeVisible();
    }
    await userEvent.keyboard('{Alt>}');
    await expect(shell).toHaveAttribute('data-show-counts', 'true');
    for (const counter of counters) {
      if (uncounted.includes(counter)) {
        await expect(counter).not.toBeVisible();
      } else {
        await expect(counter).toBeVisible();
      }
    }
    window.dispatchEvent(new Event('blur'));
    await waitFor(() => expect(shell).toHaveAttribute('data-show-counts', 'false'));
    for (const counter of counters) {
      await expect(counter).not.toBeVisible();
    }
    await userEvent.keyboard('{/Alt}');
  },
});

/**
 * U looks straight down on the table, and pressed again comes back to the tilt the viewer left, here one between the two.
 * A phase's move keeps the angle it finds: top-down stays top-down.
 */
export const TopDown = meta.story({
  beforeEach: install(() => productTransport()),
  play: async ({ canvasElement }) => {
    const { shell } = await tablePage(canvasElement);
    await expect(shell).toHaveAttribute('data-camera-tilt', '0');
    setCameraTilt(0.35);
    await waitFor(() => expect(shell).toHaveAttribute('data-camera-tilt', '0.35'));
    /* The key works from the table, with no control focused. */
    if (canvasElement.ownerDocument.activeElement instanceof HTMLElement) {
      canvasElement.ownerDocument.activeElement.blur();
    }
    await userEvent.keyboard('u');
    await expect(shell).toHaveAttribute('data-camera-tilt', '1');
    /* Spice Blow is played at the right bay: the camera moves there and still looks straight down. */
    beginPhase(playingSnapshot(), 1);
    await waitFor(() => expect(shell).toHaveAttribute('data-camera-place', 'right'));
    await expect(shell).toHaveAttribute('data-camera-tilt', '1');
    await userEvent.keyboard('u');
    await expect(shell).toHaveAttribute('data-camera-tilt', '0.35');
    await expect(shell).toHaveAttribute('data-camera-place', 'right');
  },
});

/* Holding Control names every piece and its owning faction; a shared piece shows its name alone, and letting go clears the names. */
export const PieceNames = meta.story({
  globals: { motion: 'on' },
  beforeEach: install(() => productTransport()),
  play: async ({ canvasElement }) => {
    const { shell, document } = await tablePage(canvasElement);
    /* One keyboard, so a key pressed while another is held carries both modifiers. */
    const user = userEvent.setup();
    const nameOf = (pieceId: string) => {
      const name = document
        .querySelector(`[data-piece-id="${pieceId}"]`)
        ?.parentElement?.querySelector('.scene-piece-name');
      if (!(name instanceof HTMLElement)) {
        throw new Error(`${pieceId} carries no name.`);
      }
      return name;
    };
    const troopId = 'starting-0-arrakeen';
    const troop = playingSnapshot().table.pieces.find((entry) => entry.id === troopId)!;
    const troopName = nameOf(troopId);
    const deckName = nameOf('treachery-deck');
    const counters = Array.from(shell.querySelectorAll<HTMLElement>('.scene-piece-count:not([data-uncounted])'));

    await expect(troopName).not.toBeVisible();
    await user.keyboard('{Control>}');
    await expect(shell).toHaveAttribute('data-show-names', 'true');
    await expect(shell).toHaveAttribute('data-show-counts', 'false');
    await expect(troopName).toBeVisible();
    await expect(within(troopName).getByText(troop.label)).toBeVisible();
    await expect(within(troopName).getByText(factions[0]!.data.name)).toBeVisible();
    await expect(deckName).toBeVisible();
    await expect(deckName.querySelector('.scene-piece-name__owner')).toBeNull();
    /* Control shows names only: the counts wait for Alt, and holding both shows them as one tooltip, "Harkonnen Troop ×10". */
    const troopLabel = troopName.querySelector<HTMLElement>('.scene-piece-name__label')!;
    for (const counter of counters) {
      await expect(counter).not.toBeVisible();
    }
    await expect(troopLabel.innerText.trim()).toBe(troop.label);
    await user.keyboard('{Alt>}');
    await expect(shell).toHaveAttribute('data-show-counts', 'true');
    await expect(troopName).toBeVisible();
    for (const counter of counters) {
      await expect(counter).not.toBeVisible();
    }
    await expect(troopLabel.innerText.trim()).toBe(
      troop.items.length > 1 ? `${troop.label.trim()} ×${troop.items.length}` : troop.label
    );
    await user.keyboard('{/Alt}');
    await expect(troopLabel.innerText.trim()).toBe(troop.label);
    await expect(troopName).toBeVisible();

    await user.keyboard('{/Control}');
    await expect(shell).toHaveAttribute('data-show-names', 'false');
    await expect(troopName).not.toBeVisible();
    await expect(deckName).not.toBeVisible();
  },
});

/* The settings menu keeps the stack counts or piece names on, for a screen with no Alt or Control to hold, until it turns them off again. */
export const SettingsKeepLabelsOn = meta.story({
  beforeEach: install(() => productTransport()),
  play: async ({ canvasElement }) => {
    const { page, shell } = await tablePage(canvasElement);
    const counts = await openTableSettings(canvasElement);
    const names = page.getByRole('menuitemcheckbox', { name: /^Piece names/ });
    await expect(shell).toHaveAttribute('data-show-counts', 'false');
    await expect(shell).toHaveAttribute('data-show-names', 'false');

    /* Each toggle leaves the menu open, so both labels can be set in one visit. */
    await userEvent.click(counts);
    await expect(counts).toHaveAttribute('aria-checked', 'true');
    await expect(shell).toHaveAttribute('data-show-counts', 'true');
    await userEvent.click(names);
    await expect(shell).toHaveAttribute('data-show-names', 'true');
    await userEvent.click(counts);
    await expect(counts).toHaveAttribute('aria-checked', 'false');
    await expect(shell).toHaveAttribute('data-show-counts', 'false');
    await expect(shell).toHaveAttribute('data-show-names', 'true');
  },
});

/* The pieces the eight shared slots hold, in slot order: the gathered Traitor deck, the Treachery deck, its discard and five tokens. */
const SLOT_CARDS = ['remaining-traitors', 'treachery-deck', 'treachery-card-loose'];
function sharedSlotPieces(snapshot: ReturnType<typeof playingSnapshot>) {
  const cards = SLOT_CARDS.map((id) => snapshot.table.pieces.find((piece) => piece.id === id)!);
  const troops = snapshot.table.pieces.filter((piece) => piece.kind === 'force' && !piece.inventory).slice(0, 5);
  return [...cards, ...troops];
}

const REVIVAL = TABLE_PHASES.findIndex((phase) => phase.id === 'revival');

function sharedSlotsSnapshot() {
  const snapshot = playingSnapshot();
  sharedSlotPieces(snapshot).forEach((piece, index) => {
    piece.orientation = 0;
    piece.position = restingPositionAt(SHARED_ITEM_PLACEMENT_ANCHORS[index]!.position, piece);
    piece.zoneId = null;
  });
  return snapshot;
}

export const SharedItemSlots = meta.story({
  beforeEach: install(() => productTransport('seat-2', sharedSlotsSnapshot())),
  play: async ({ canvasElement }) => {
    const { shell, document } = await tablePage(canvasElement);
    /* Revival is played on the bottom shelf, so its start brings the slots into view. */
    beginPhase(sharedSlotsSnapshot(), REVIVAL);
    await waitFor(() => expect(shell).toHaveAttribute('data-camera-place', 'bottom'));
    await waitForPlayCamera(document);
    /* The scene mounts a count tag for every piece it draws, so each of the eight slots' pieces is on the table. */
    const pieces = sharedSlotPieces(playingSnapshot());
    await expect(pieces).toHaveLength(SHARED_ITEM_PLACEMENT_ANCHORS.length);
    for (const { id } of pieces) {
      await waitFor(() => expect(shell.querySelector(`[data-piece-id="${id}"]`)).toBeInTheDocument());
    }
    /* The slots are two rows of four along the bottom edge: each row's tags run left to right in slot order, and the second row sits nearer the viewer. */
    await waitForFrame(async () => {
      const centers = pieces.map(({ id }) => {
        const rect = shell.querySelector(`[data-piece-id="${id}"]`)!.getBoundingClientRect();
        return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      });
      const [far, near] = [centers.slice(0, 4), centers.slice(4)];
      for (const row of [far, near]) {
        for (let slot = 1; slot < row.length; slot += 1) {
          await expect(row[slot]!.x).toBeGreaterThan(row[slot - 1]!.x);
        }
      }
      await expect(Math.min(...near.map(({ y }) => y))).toBeGreaterThan(Math.max(...far.map(({ y }) => y)));
    });
  },
});

/** A spice stack's menu announces itself as spice actions; Play/Panels/Layout/SchemeIsland covers the deck's. */
export const SpiceMenuName = meta.story({
  beforeEach: install(() => {
    const snapshot = initialSnapshot();
    snapshot.table.pieces.push(createSpiceStack(snapshot.table.nextEventNumber, 3));
    return productTransport('seat-2', snapshot);
  }),
  play: async ({ canvasElement }) => {
    const document = canvasElement.ownerDocument;
    const spice = createSpiceStack(initialSnapshot().table.nextEventNumber, 3);
    await waitFor(() => expect(document.querySelector('[data-scene-ready="true"] canvas')).not.toBeNull(), {
      timeout: 30_000,
    });
    const menu = await openPieceMenu(document, spice, 'Spice actions');
    await expect(within(menu).getByRole('menuitem', { name: 'Take into spice reserve' })).toBeEnabled();
    await userEvent.keyboard('{Escape}');
    await waitForFrame(() => expect(within(document.body).queryByRole('menu')).toBeNull());
  },
});

/* The wheel over the board moves in for a close look and backs out to the view's own pose; Ctrl with the wheel stays the browser's zoom. */
export const WheelTakesACloseLook = meta.story({
  globals: { motion: 'on' },
  beforeEach: install(() => productTransport()),
  play: async ({ canvasElement }) => {
    const { shell, document } = await tablePage(canvasElement);
    const canvas = shell.querySelector('canvas')!;
    /* The deck's tag follows the camera, so its placement shows where the camera stands. */
    const deckPlacement = () =>
      document.querySelector('[data-piece-id="treachery-deck"]')?.closest('div')?.parentElement?.style.transform;
    const box = canvas.getBoundingClientRect();
    const turnWheel = (deltaY: number, ctrlKey = false) => {
      const event = new WheelEvent('wheel', {
        deltaY,
        ctrlKey,
        bubbles: true,
        cancelable: true,
        clientX: box.left + box.width / 2,
        clientY: box.top + box.height / 2,
      });
      canvas.dispatchEvent(event);
      return event.defaultPrevented;
    };
    /* The tag is placed on a frame, so on a runner whose frames run seconds late the view's pose is read once a frame passes without moving it. */
    let previous = deckPlacement();
    const approved = await waitForFrame(async () => {
      const placement = deckPlacement();
      const settled = placement === previous;
      previous = placement;
      await expect(settled && placement && !placement.includes('-9999px')).toBe(true);
      return placement!;
    });

    const layout = () => ({
      viewport: [window.innerWidth, window.innerHeight, window.devicePixelRatio],
      canvas: canvas.getBoundingClientRect().toJSON(),
      drawingBuffer: [canvas.width, canvas.height],
      camera: canvas.getAttribute('data-play-camera'),
      overlays: tableOverlayRects(canvas),
    });
    const baselineLayout = layout();
    const returnPlacements: { atMs: number; placement: string | undefined }[] = [];
    const recordReturn = () => {
      const placement = deckPlacement();
      returnPlacements.push({ atMs: Math.round(performance.now()), placement });
      if (returnPlacements.length > 12) {
        returnPlacements.shift();
      }
      return placement;
    };

    await expect(turnWheel(-300, true)).toBe(false);
    await expect(turnWheel(-300)).toBe(true);
    await waitForFrame(() => expect(deckPlacement()).not.toBe(approved));
    const closer = deckPlacement();
    turnWheel(-300);
    await waitForFrame(() => expect(deckPlacement()).not.toBe(closer));

    /* Backing out ends at the view's own pose, and holds there however far the wheel turns. */
    for (let turn = 0; turn < 4; turn++) {
      turnWheel(600);
    }
    try {
      /* The glide needs frames to finish even when the runner draws them late (#1900). */
      await waitForFrame(() => expectPlacementNear(recordReturn(), approved));
      turnWheel(600);
      await new Promise((resolve) => setTimeout(resolve, 100));
      await expectPlacementNear(recordReturn(), approved);
    } catch (error) {
      /* Keep the failed runner's geometry to distinguish layout reframing from a return-glide defect (#2510). */
      if (error instanceof Error) {
        error.message += `\nWheel return geometry: ${JSON.stringify({ approved, baselineLayout, returnedLayout: layout(), returnPlacements })}`;
      }
      throw error;
    }
  },
});

/**
 * Shift with the wheel over the table tilts the camera, a tenth of the way to top-down per notch scrolled down, and back up again;
 * the wheel alone only zooms and leaves the tilt where it is.
 */
export const ShiftScrollTilts = meta.story({
  beforeEach: install(() => productTransport()),
  play: async ({ canvasElement }) => {
    const { shell } = await tablePage(canvasElement);
    const canvas = shell.querySelector('canvas')!;
    const bounds = canvas.getBoundingClientRect();
    const wheel = (deltaY: number, shiftKey: boolean) =>
      canvas.dispatchEvent(
        new WheelEvent('wheel', {
          deltaY,
          shiftKey,
          clientX: bounds.left + bounds.width / 2,
          clientY: bounds.top + bounds.height / 2,
          bubbles: true,
          cancelable: true,
        })
      );
    await expect(shell).toHaveAttribute('data-camera-tilt', '0');
    for (let notch = 0; notch < 5; notch++) {
      wheel(100, true);
    }
    await waitFor(() => expect(shell).toHaveAttribute('data-camera-tilt', '0.5'));
    wheel(-100, false);
    await waitFor(() => expect(shell).toHaveAttribute('data-camera-tilt', '0.5'));
    for (let notch = 0; notch < 10; notch++) {
      wheel(-100, true);
    }
    await waitFor(() => expect(shell).toHaveAttribute('data-camera-tilt', '0'));
  },
});

/**
 * A phase change moves the camera to the place the new phase is played at, at the angle the camera already holds.
 * A table opened mid-phase stays on the whole table: the first move waits for the next phase.
 */
export const PhaseViews = meta.story({
  beforeEach: install(() => productTransport('seat-2', { ...playingSnapshot(), phase: 1 })),
  play: async ({ canvasElement }) => {
    const { shell } = await tablePage(canvasElement, TABLE_PHASES[1].label);
    await expect(shell).toHaveAttribute('data-camera-place', 'table');
    await expect(shell).toHaveAttribute('data-camera-tilt', '0');

    beginPhase(playingSnapshot(), 3);
    await waitFor(() => expect(shell).toHaveAttribute('data-camera-place', 'left'));
    await expect(shell).toHaveAttribute('data-camera-tilt', '0');

    session.transport.deliver(session.transport.view({ ...playingSnapshot(), phase: 2, revision: 2 }));
    await waitFor(() => expect(shell).toHaveAttribute('data-camera-place', 'table'));
  },
});

/**
 * A phase change during a carry shows in the header at once and moves the camera only when the piece lands.
 * The carry is a press on the viewer's own troops and a move past the drag threshold, sent to the canvas `mapViewPoint` projects against.
 */
export const PhaseViewWaitsForTheDrop = meta.story({
  beforeEach: install(() => productTransport()),
  play: async ({ canvasElement }) => {
    const { shell, document } = await tablePage(canvasElement);
    const troops = playingSnapshot().table.pieces.find((piece) => piece.id === 'starting-1-carthag')!;
    const [clientX, clientY] = mapViewPoint(document, [
      troops.position[0],
      troops.position[1] + stackTopHeight(troops),
      troops.position[2],
    ]);
    const scene = document.querySelector('canvas')!;
    const pointer = { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', button: 0, clientY };
    await waitFor(
      async () => {
        if (scene.style.cursor !== 'grabbing') {
          scene.dispatchEvent(new PointerEvent('pointerdown', { ...pointer, clientX, buttons: 1 }));
          scene.dispatchEvent(new PointerEvent('pointermove', { ...pointer, clientX: clientX + 24, buttons: 1 }));
        }
        await expect(scene.style.cursor).toBe('grabbing');
      },
      { timeout: 30_000 }
    );

    session.transport.deliver(session.transport.view({ ...playingSnapshot(), phase: 1, revision: 1 }));
    await waitFor(() => expect(within(shell.querySelector('header')!).getByText(TABLE_PHASES[1].label)).toBeVisible());
    await expect(shell).toHaveAttribute('data-camera-place', 'table');
    await expect(scene.style.cursor).toBe('grabbing');

    scene.dispatchEvent(new PointerEvent('pointerup', { ...pointer, clientX: clientX + 24, buttons: 0 }));
    await waitFor(() => expect(shell).toHaveAttribute('data-camera-place', 'right'));
  },
});

/**
 * On a short window the header's chips still have the table to themselves.
 * Each of their controls takes the pointer at its top, middle and bottom, the camera toggle in the toolbar's chip among them.
 */
export const ShortWindow = meta.story({
  /* Still, so no iris clips the corners the controls sit in. */
  globals: { viewport: { value: 'appShort' }, motion: 'reduce' },
  beforeEach: install(() => productTransport()),
  play: async ({ canvasElement }) => {
    const { shell } = await tablePage(canvasElement);
    await waitFor(() => expect(shell.parentElement).toHaveAttribute('data-scene-ready', 'true'), { timeout: 5000 });
    await expectControlsTakeThePointer(shell);
    const toolbar = shell.querySelector('.seated-toolbar')!.getBoundingClientRect();
    const camera = shell.querySelector('.seated-toolbar__camera')!.getBoundingClientRect();
    await expect(camera.top).toBeGreaterThanOrEqual(toolbar.top);
    await expect(camera.bottom).toBeLessThanOrEqual(toolbar.bottom);
  },
});

/**
 * The Spice Bank disc answers the number keys again when the pointer leaves the canvas from the disc and comes straight back onto it.
 * The pointer leaves for the camera toggle and returns with no move over the rest of the table.
 */
export const SpiceDiscAnswersOnReturn = meta.story({
  beforeEach: install(() => productTransport()),
  play: async ({ canvasElement }) => {
    const { page, document } = await tablePage(canvasElement);
    const slot = spiceBankSlot();
    const [clientX, clientY] = mapViewPoint(document, [slot.position[0], TRACKER_DISC_TOP_Y + 0.015, slot.position[2]]);
    const scene = document.querySelector('canvas')!;
    const pointer = { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', clientX, clientY };
    await waitFor(
      async () => {
        scene.dispatchEvent(new PointerEvent('pointermove', pointer));
        await expect(scene.style.cursor).toBe('pointer');
      },
      { timeout: 30_000 }
    );

    leaveTheCanvas(page, scene, pointer);
    await waitFor(() => expect(scene.style.cursor).toBe('default'));

    scene.dispatchEvent(new PointerEvent('pointermove', { ...pointer, clientX: clientX + 1 }));
    await waitFor(() => expect(scene.style.cursor).toBe('pointer'));
    await userEvent.keyboard('2');
    await waitFor(() =>
      expect(lastCommand()).toMatchObject({ type: 'command', action: { kind: 'spice-spawn', count: 2 } })
    );
  },
});

/* Cursors that offer nothing: unset, the default, and the 'auto' the camera controls set when they connect. */
const UNOFFERED_CURSORS = ['', 'default', 'auto'];

/** Where the Spice Bank disc shows on the map view. */
function spiceDiscPoint(document: Document) {
  const slot = spiceBankSlot();
  return mapViewPoint(document, [slot.position[0], TRACKER_DISC_TOP_Y + 0.015, slot.position[2]]);
}

/* Moves onto the Spice Bank disc and right-clicks it, at the same point. */
function rightClickTheSpiceDisc(document: Document) {
  const [clientX, clientY] = spiceDiscPoint(document);
  const scene = document.querySelector('canvas')!;
  const press = { clientX, clientY, bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse' };
  scene.dispatchEvent(new PointerEvent('pointermove', press));
  scene.dispatchEvent(new PointerEvent('pointerdown', { ...press, button: 2, buttons: 2 }));
  scene.dispatchEvent(new PointerEvent('contextmenu', { ...press, button: 2, buttons: 2 }));
  scene.dispatchEvent(new PointerEvent('pointerup', { ...press, button: 2, buttons: 0 }));
  return scene;
}

/**
 * A right-click on the Spice Bank disc opens its menu at the pointer, and picking 14 spawns a stack of fourteen spice.
 * Escape closes a menu opened again without spawning, and the disc still answers the number keys.
 */
export const SpiceDiscMenuSpawnsFourteen = meta.story({
  beforeEach: install(() => productTransport()),
  play: async ({ canvasElement }) => {
    const { document } = await tablePage(canvasElement);
    const page = within(document.body);
    const spawns = () =>
      session.transport.messages.filter(
        (message) => message.type === 'command' && message.action.kind === 'spice-spawn'
      );
    const openTheMenu = () =>
      waitForFrame(
        async () => {
          if (!page.queryByRole('menu', { name: 'Spice Bank' })) {
            rightClickTheSpiceDisc(document);
          }
          return expect(page.getByRole('menu', { name: 'Spice Bank' })).toBeVisible();
        },
        { timeout: 30_000 }
      );

    await openTheMenu();
    await userEvent.click(page.getByRole('menuitem', { name: 'Spawn 14 spice' }));
    await waitFor(() =>
      expect(lastCommand()).toMatchObject({ type: 'command', action: { kind: 'spice-spawn', count: 14 } })
    );
    await waitFor(() => expect(page.queryByRole('menu', { name: 'Spice Bank' })).toBeNull());

    await openTheMenu();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(page.queryByRole('menu', { name: 'Spice Bank' })).toBeNull());
    await expect(spawns()).toHaveLength(1);

    /* Back over the disc, a digit still spawns that much. */
    const [clientX, clientY] = spiceDiscPoint(document);
    const scene = document.querySelector('canvas')!;
    const pointer = { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', clientX, clientY };
    await waitFor(async () => {
      scene.dispatchEvent(new PointerEvent('pointermove', { ...pointer, clientX: clientX + 1 }));
      await expect(scene.style.cursor).toBe('pointer');
    });
    await userEvent.keyboard('3');
    await waitFor(() =>
      expect(lastCommand()).toMatchObject({ type: 'command', action: { kind: 'spice-spawn', count: 3 } })
    );
  },
});

/** An observer's right-click on the Spice Bank disc opens no menu. */
export const SpiceDiscMenuIsNotForObservers = meta.story({
  beforeEach: install(() => productTransport('neutral')),
  play: async ({ canvasElement }) => {
    const { document } = await tablePage(canvasElement);
    const page = within(document.body);
    await waitFor(() => expect(document.querySelector('[data-scene-ready="true"] canvas')).not.toBeNull(), {
      timeout: 30_000,
    });
    /* The right-click is repeated over several painted frames, long enough for a seated viewer's menu to have opened. */
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const scene = rightClickTheSpiceDisc(document);
      await waitForFrame(() => expect(UNOFFERED_CURSORS).toContain(scene.style.cursor));
      await expect(page.queryByRole('menu', { name: 'Spice Bank' })).toBeNull();
      await expect(page.queryByRole('menu')).toBeNull();
    }
    await expect(session.transport.messages.some((message) => message.type === 'command')).toBe(false);
  },
});

/**
 * Spice drags out of the Spice Bank as off a stack: a press and a move take 1, and T or a right-click while it is held take 1 more each.
 * Let go on the table, the one command takes all of it there.
 */
export const SpiceDragsOutOfTheBank = meta.story({
  beforeEach: install(() => productTransport()),
  play: async ({ canvasElement }) => {
    const { document } = await tablePage(canvasElement);
    const slot = spiceBankSlot();
    const scene = document.querySelector('canvas')!;
    const bank = () => mapViewPoint(document, [slot.position[0], TRACKER_DISC_TOP_Y + 0.015, slot.position[2]]);
    const pointer = { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', button: 0 };
    const [clientX, clientY] = bank();
    await waitFor(
      async () => {
        scene.dispatchEvent(new PointerEvent('pointermove', { ...pointer, clientX, clientY }));
        await expect(scene.style.cursor).toBe('pointer');
      },
      { timeout: 30_000 }
    );
    scene.dispatchEvent(new PointerEvent('pointerdown', { ...pointer, clientX, clientY, buttons: 1 }));
    const [toX, toY] = mapViewPoint(document, [0, 0.18, 0]);
    window.dispatchEvent(new PointerEvent('pointermove', { ...pointer, clientX: toX, clientY: toY, buttons: 1 }));
    const held = await waitFor(() => within(document.body).getByRole('status', { name: /^Holding 1 spice/ }));
    await expect(held).toBeTruthy();
    await userEvent.keyboard('t');
    await userEvent.keyboard('t');
    window.dispatchEvent(
      new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: toX, clientY: toY })
    );
    await waitFor(() => within(document.body).getByRole('status', { name: /^Holding 4 spice/ }));
    window.dispatchEvent(new PointerEvent('pointerup', { ...pointer, clientX: toX, clientY: toY }));
    await waitFor(() =>
      expect(lastCommand()).toMatchObject({ type: 'command', action: { kind: 'spice-spawn', count: 4 } })
    );
    await expect(within(document.body).queryByRole('status', { name: /^Holding / })).toBeNull();
  },
});

/** Spice dragged out of the Spice Bank and let go back over it stays in the bank: nothing is sent. */
export const SpiceLetGoOverTheBankStaysThere = meta.story({
  beforeEach: install(() => productTransport()),
  play: async ({ canvasElement }) => {
    const { document } = await tablePage(canvasElement);
    const slot = spiceBankSlot();
    const scene = document.querySelector('canvas')!;
    const [clientX, clientY] = mapViewPoint(document, [slot.position[0], TRACKER_DISC_TOP_Y + 0.015, slot.position[2]]);
    const pointer = { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', button: 0 };
    await waitFor(
      async () => {
        scene.dispatchEvent(new PointerEvent('pointermove', { ...pointer, clientX, clientY }));
        await expect(scene.style.cursor).toBe('pointer');
      },
      { timeout: 30_000 }
    );
    scene.dispatchEvent(new PointerEvent('pointerdown', { ...pointer, clientX, clientY, buttons: 1 }));
    window.dispatchEvent(new PointerEvent('pointermove', { ...pointer, clientX: clientX + 12, clientY, buttons: 1 }));
    await waitFor(() => within(document.body).getByRole('status', { name: /^Holding 1 spice/ }));
    window.dispatchEvent(new PointerEvent('pointerup', { ...pointer, clientX, clientY }));
    await waitFor(() => expect(within(document.body).queryByRole('status', { name: /^Holding / })).toBeNull());
    const spawned = session.transport.messages.some(
      (message) => message.type === 'command' && message.action.kind === 'spice-spawn'
    );
    await expect(spawned).toBe(false);
  },
});

/**
 * A deck hovered when the pointer leaves the canvas, or when the window loses focus, stops answering its shuffle key.
 * The key acts again once the pointer is back over the deck.
 */
export const DeckShortcutsEndOffTheTable = meta.story({
  beforeEach: install(() => productTransport()),
  play: async ({ canvasElement }) => {
    const { page, document } = await tablePage(canvasElement);
    const [clientX, clientY] = deckPoint(document);
    const scene = document.querySelector('canvas')!;
    const pointer = { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', clientX, clientY };
    const hoverTheDeck = (offset: number) =>
      waitFor(
        async () => {
          scene.dispatchEvent(new PointerEvent('pointermove', { ...pointer, clientX: clientX + offset }));
          await expect(scene.style.cursor).toBe('grab');
        },
        { timeout: 30_000 }
      );
    const commands = () => session.transport.messages.filter((message) => message.type === 'command').length;

    await hoverTheDeck(0);
    leaveTheCanvas(page, scene, pointer);
    await waitFor(() => expect(scene.style.cursor).toBe('default'));
    const before = commands();
    await userEvent.keyboard('r');
    await expect(commands()).toBe(before);

    await hoverTheDeck(1);
    document.defaultView!.dispatchEvent(new FocusEvent('blur'));
    await waitFor(() => expect(scene.style.cursor).toBe('default'));
    await userEvent.keyboard('r');
    await expect(commands()).toBe(before);

    await hoverTheDeck(2);
    await userEvent.keyboard('r');
    await theDeckShuffled();
  },
});

/**
 * A canvas leave ends the disc's hover while the viewer cannot act, too: the table recalls a checkpoint together.
 * The pointer moves over the disc during the recall and leaves the canvas, so after Return to the game the number keys send nothing until the pointer is back on the disc.
 */
export const SpiceDiscForgetsAPlaybackHover = meta.story({
  beforeEach: install(() =>
    reviewTransport(
      'seat-2',
      reviewOf(reviewableSnapshot(), reviewCheckpoints()[0]!, 'seat-1', ['seat-3', 'seat-4', 'seat-5'])
    )
  ),
  play: async ({ canvasElement }) => {
    const { page, document } = await tablePage(canvasElement, 'Mentat recall');
    const resume = await page.findByRole('button', { name: 'Return to the game' }, { timeout: 30_000 });

    const slot = spiceBankSlot();
    const [clientX, clientY] = mapViewPoint(document, [slot.position[0], TRACKER_DISC_TOP_Y + 0.015, slot.position[2]]);
    const scene = document.querySelector('canvas')!;
    const pointer = { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'mouse', clientX, clientY };
    scene.dispatchEvent(new PointerEvent('pointermove', pointer));
    /* The canvas never offered the disc. */
    await waitFor(() => expect(UNOFFERED_CURSORS, 'playback disables the disc').toContain(scene.style.cursor));
    leaveTheCanvas(page, scene, pointer);

    await userEvent.click(resume);
    await waitFor(() => expect(page.queryByRole('button', { name: 'Return to the game' })).toBeNull(), {
      timeout: 30_000,
    });
    await userEvent.keyboard('3');
    await expect(UNOFFERED_CURSORS, 'returning to the game retains no earlier hover').toContain(scene.style.cursor);
    const spawned = () =>
      session.transport.messages.some((message) => message.type === 'command' && message.action.kind === 'spice-spawn');
    await expect(spawned()).toBe(false);

    /* Move onto the returning disc on each poll while its 3D target settles; the live table's panels may move the canvas, so the point is mapped again. */
    await waitFor(
      async () => {
        const [liveX, liveY] = mapViewPoint(document, [slot.position[0], TRACKER_DISC_TOP_Y + 0.015, slot.position[2]]);
        scene.dispatchEvent(new PointerEvent('pointermove', { ...pointer, clientX: liveX + 1, clientY: liveY }));
        await expect(scene.style.cursor, 'the pointer returns to the live disc').toBe('pointer');
      },
      { timeout: 30_000 }
    );
    await userEvent.keyboard('3');
    await waitFor(() =>
      expect(lastCommand()).toMatchObject({ type: 'command', action: { kind: 'spice-spawn', count: 3 } })
    );
  },
});

/** Picking "Return to the game box" on a deck's ring sends the deck back to the game box and closes the ring. */
export const ReturnToGameBoxFromMenu = meta.story({
  beforeEach: install(() => productTransport('seat-2')),
  play: async ({ canvasElement }) => {
    const document = canvasElement.ownerDocument;
    const deck = initialSnapshot().table.pieces.find((piece) => piece.id === 'treachery-deck')!;
    await waitFor(() => expect(document.querySelector('[data-scene-ready="true"] canvas')).not.toBeNull(), {
      timeout: 30_000,
    });
    const menu = await openPieceMenu(document, deck, 'Deck actions');
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Return to the game box' }));
    await waitFor(() =>
      expect(lastCommand()).toMatchObject({ type: 'command', action: { kind: 'box-return', pieceId: deck.id } })
    );
    await waitForFrame(() => expect(within(document.body).queryByRole('menu')).toBeNull());
  },
});
