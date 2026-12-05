import preview from '@sb/preview';
import type { TablePiece } from '@shared/play/model';
import { STANDARD_PHASES } from '@shared/play/phases';
import { rosterFactionNames } from '@shared/play/protocol';
import { item, piece, place } from '@shared/play/setupSupply';
import { cardBaySlotPositions, SHARED_ITEM_PLACEMENT_ANCHORS } from '@shared/play/tableFurnitureLayout';
import { restingAmongLeaders } from '@shared/play/tablePhysics';
import { labelForCount } from '@shared/play/tableState';
import { TANKS_PAD } from '@shared/play/tanksShelf';
import { expect, waitFor, within } from 'storybook/test';

import { gameMeta, install } from './game.stories.fixture';
import { beginPhase, openPieceMenu } from './playing.stories.fixture';
import { capture, dreamrulesCard, factions, playingSnapshot, productTransport } from './product.stories.fixture';

const meta = preview.meta({
  ...gameMeta,
  title: 'Play/Table',
});

const READABLE_CARDS = {
  treachery: ['Truth Trance', 'Family Atomics', 'Weather Control'],
  spice: ['Habbanya Erg', 'Shai-Hulud', 'The Great Flat'],
} as const;
const READABLE_TRAITORS = ['house-atreides-traitor-0', 'house-harkonnen-traitor-0'];

/*
 * Cards with small print face up where a game lays them: Treachery cards in the free slots of the left card bay, Spice cards in the right bay's,
 * and Traitors on the shared item slots beside the gathered Traitor deck.
 * Their table faces are scaled to 512 px, which read sharper than the published size in a blind comparison.
 */
function readableCardsSnapshot() {
  const snapshot = playingSnapshot('seat-2');
  const factionNames = rosterFactionNames(snapshot.roster);
  (['treachery', 'spice'] as const).forEach((deck) => {
    READABLE_CARDS[deck].forEach((name, index) => {
      const id = `readable-${deck}-${index}`;
      const stack = {
        ...piece(id, '', 'shared', '#ad8a45', 'card', `readable:${id}`),
        items: [dreamrulesCard(deck, name, `${id}-card`)],
      };
      snapshot.table.pieces.push(
        place(
          { ...stack, label: labelForCount(stack, 1, factionNames) },
          cardBaySlotPositions(deck === 'treachery' ? 'left' : 'right')[index + 2]!
        )
      );
    });
  });
  READABLE_TRAITORS.forEach((file, index) => {
    const front = new URL(`/play-fixtures/product/${file}.jpg`, location.origin).href;
    const back = new URL('/play-fixtures/product/traitor-back.jpg', location.origin).href;
    snapshot.table.pieces.push(
      place(
        {
          ...piece(
            `readable-traitor-${index}`,
            'Traitor card',
            'shared',
            '#ad8a45',
            'card',
            `readable:traitor-${index}`
          ),
          items: [item(`readable-traitor-item-${index}`, 'Traitor', front, back, 'card-traitor', true, 'Traitor')],
        },
        SHARED_ITEM_PLACEMENT_ANCHORS[index + 1]!.position
      )
    );
  });
  snapshot.versions = Object.fromEntries(snapshot.table.pieces.map((entry) => [entry.id, snapshot.revision]));
  return snapshot;
}

export const ReadableCards = meta.story({
  beforeEach: install(() => productTransport('seat-2', readableCardsSnapshot())),
});

/* A small deterministic jitter, so the pile looks tossed in rather than laid out. */
function jitter(seed: number) {
  const value = Math.sin(seed * 12.9898) * 43_758.5453;
  return value - Math.floor(value) - 0.5;
}

/* A heavy mid-game Tanks at the end of Bidding: three leaders of every faction, tossed onto the pad round the table, a few overlapping. */
function tanksSnapshot() {
  const snapshot = playingSnapshot('seat-2');
  snapshot.phase = (snapshot.phases ?? STANDARD_PHASES).findIndex((entry) => entry.id === 'bidding');
  const dead = factions.flatMap((faction) =>
    faction.data.leaders.slice(0, 3).map((leader, index) => ({ faction, leader, index }))
  );
  /* Rows start below the engraved name, so the pile never hides it. */
  const rows = [7.05, 7.75, 8.45];
  const spots = rows.flatMap((radius, row) => {
    const count = Math.floor((2 * TANKS_PAD.halfAngle * radius - 0.9) / 0.6);
    return Array.from({ length: count }, (_, index) => {
      const angle = Math.PI / 2 + ((index - (count - 1) / 2) * 0.6) / radius;
      return [Math.cos(angle) * radius + row * 0.15, Math.sin(angle) * radius] as const;
    });
  });
  const captures = Object.fromEntries(factions.map((faction) => [faction.slug, capture(faction)]));
  const placed: TablePiece[] = [];
  dead.forEach(({ faction, leader, index }, position) => {
    const [x, z] = spots[(position * 7) % spots.length]!;
    const id = `dead-${faction.slug}-${index}`;
    const token = piece(
      id,
      leader.name,
      faction.slug,
      faction.data.themeColor,
      'force',
      `leader:${faction.slug}:${index}`
    );
    const art = captures[faction.slug]!.components.leaders[index]!;
    token.items = [item(`${id}-item`, leader.name, art.front, art.back, 'token-disc', true)];
    const tossed = place(token, [x + jitter(position) * 0.2, 0, z + jitter(position + 50) * 0.2]);
    tossed.position = restingAmongLeaders(tossed, tossed.position, placed);
    placed.push(tossed);
  });
  snapshot.table.pieces.push(...placed);
  snapshot.versions = Object.fromEntries(snapshot.table.pieces.map((entry) => [entry.id, snapshot.revision]));
  return snapshot;
}

/* Revival is played on the bottom shelf; once the table is open, the story begins it, and the camera moves onto the Tanks. */
async function lookAtTanks({ canvasElement }: { canvasElement: HTMLElement }) {
  await waitFor(
    () => {
      if (!canvasElement.ownerDocument.querySelector('[data-scene-ready="true"] .seated-toolbar__camera')) {
        throw new Error('The table is not open yet');
      }
    },
    { timeout: 30_000 }
  );
  const snapshot = tanksSnapshot();
  beginPhase(snapshot, snapshot.phase + 1);
}

/** The Tleilaxu Tanks: a pad curved round the table, set apart from the bottom seat, with room for a heavy pile of leaders. */
export const LeadersInTheTanks = meta.story({
  beforeEach: install(() => productTransport('seat-2', tanksSnapshot())),
  play: lookAtTanks,
});

/* Waits for the open table's camera toggle, which mounts with the table chunk. */
function cameraToggle(canvasElement: HTMLElement) {
  return waitFor(
    () => {
      const toggle = canvasElement.ownerDocument.querySelector<HTMLButtonElement>(
        '[data-scene-ready="true"] .seated-toolbar__camera button'
      );
      if (!toggle) {
        throw new Error('The table is not open yet');
      }
      return toggle;
    },
    { timeout: 30_000 }
  );
}

/** The camera as a table opens: tilted at the approved angle over the whole table, with its one toggle in the toolbar beside the game menu, a plane drawn receding, not pressed. */
export const CameraPerspective = meta.story({
  beforeEach: install(() => productTransport()),
});

/** The toggle pressed, or U: the camera looks straight down on the whole table, and the toggle shows it is on with the plane drawn square. */
export const CameraTopDown = meta.story({
  beforeEach: install(() => productTransport()),
  play: async ({ canvasElement }) => {
    (await cameraToggle(canvasElement)).click();
  },
});

/** Spice Blow begins while the camera looks straight down: it moves over the Spice deck in the right bay and stays top-down. */
export const CameraTopDownFollowsPhase = meta.story({
  beforeEach: install(() => productTransport()),
  play: async ({ canvasElement }) => {
    (await cameraToggle(canvasElement)).click();
    const snapshot = playingSnapshot();
    beginPhase(snapshot, snapshot.phase + 1);
  },
});

/**
 * A loose card's ring, opened with a right-click: "Return to the game box" sits beside the held delete, top left.
 * It puts the card back into the Game box Panel instead of taking it out of the game.
 * A loose card has seven actions, so its ring makes a seventh place.
 */
export const ReturnToGameBoxMenu = meta.story({
  beforeEach: install(() => productTransport('seat-2')),
  play: async ({ canvasElement }) => {
    const document = canvasElement.ownerDocument;
    const card = playingSnapshot().table.pieces.find((entry) => entry.id === 'treachery-card-loose')!;
    await waitFor(() => expect(document.querySelector('[data-scene-ready="true"] canvas')).not.toBeNull(), {
      timeout: 30_000,
    });
    const menu = await openPieceMenu(document, card, 'Deck actions');
    await expect(within(menu).getByRole('menuitem', { name: 'Return to the game box' })).toBeEnabled();
    await expect(within(menu).getByRole('menuitem', { name: 'Hold to delete permanently' })).toBeEnabled();
  },
});
