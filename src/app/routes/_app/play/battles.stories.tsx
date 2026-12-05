import preview from '@sb/preview';
import { BOARD_RADIUS } from '@shared/play/tableGeometry';
import { ARRAKIS_OFFICIAL } from '@shared/rulebooks/fixtures/arrakisOfficial';
import { expect, within } from 'storybook/test';

import { dragBattleMarker } from './battles.marker.stories.fixture';
import { battleSetup, readiness, revealedPieces } from './battles.stories.fixture';
import { openPanel, unpinPanel, panelNamed } from './controls.stories.fixture';
import { gameMeta } from './game.stories.fixture';
import { waitForPlayCamera, waitForTableOpen } from './mapView.stories.fixture';
import { settled } from './playing.stories.fixture';

const meta = preview.meta({
  ...gameMeta,
  title: 'Play/Battles',
  /* The stories load the table chunk before they render, so its cold first load falls outside their first wait (#1302). */
  loaders: [
    async () => {
      await import('../../../play/table/HostedTable');
    },
  ],
});

/**
 * Every element in the wheels whose computed animation name is set.
 * The name stays after the reveal has finished, where `getAnimations` would come back empty, so a still wheel cannot pass for one that turned in before the check ran.
 */
function animatedIn(wheels: readonly HTMLElement[]) {
  return wheels
    .flatMap((wheel) => [wheel, ...wheel.querySelectorAll('*')])
    .filter((element) => getComputedStyle(element).animationName !== 'none');
}

/** The site's Motion setting reaches the wheels: the preparing side's ring holds still and dashed instead of pulsing. */
export const ReadinessStill = meta.story({
  globals: { motion: 'reduce' },
  beforeEach: readiness,
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const preparing = await page.findByRole(
      'img',
      { name: 'House Harkonnen, left side, aggressor, Preparing' },
      { timeout: 30_000 }
    );
    const ready = page.getByRole('img', { name: 'House Atreides, right side, Ready' });
    await expect(animatedIn([preparing, ready])).toEqual([]);
    await expect(getComputedStyle(preparing.querySelector('svg[data-ready]')!).strokeDasharray).not.toBe('none');
  },
});

/**
 * The site's Motion setting reaches the wheels: both plans show at once, with no turn.
 * One of the two stories Chromatic snapshots: a mid-game table with the Battle plan panel open.
 * The replayed Journey table took longer than Chromatic's 30 s load limit.
 */
export const RevealedPiecesStill = meta.story({
  globals: { motion: 'reduce' },
  parameters: { chromatic: { disableSnapshot: false } },
  beforeEach: revealedPieces,
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const plans = /^House (Harkonnen|Atreides) plan,/;
    /* The viewer is a side, so the Battle panel opens with its own plan's wheel; the two on the table are the reveal. */
    const revealed = () => page.getAllByLabelText(plans).filter((plan) => !plan.closest('[data-panel]'));
    await settled(() => expect(revealed()).toHaveLength(2));
    await expect(animatedIn(page.getAllByLabelText(plans))).toEqual([]);
    for (const plan of revealed()) {
      await expect(within(plan).getByText('Strength')).toBeVisible();
    }
    /* Chromatic captures this story, so the play ends on the opened table and its settled camera. */
    await waitForTableOpen(canvasElement.ownerDocument);
    await waitForPlayCamera(canvasElement.ownerDocument);
  },
});

/** A side that called a winner sees who the battle now waits on. */
export const WinnerCalled = meta.story({
  beforeEach: battleSetup('revealed', 'seat-2', (snapshot) => {
    snapshot.battle!.sides[1]!.choice = null;
  }),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await settled(() => expect(page.getByText('Waiting for House Atreides to agree')).toBeVisible());
    await expect(page.getByRole('button', { name: 'Left side won' })).toBeVisible();
  },
});

/** When the sides call different winners, each sees the other's call rather than a wait. */
export const WinnerCallsDiffer = meta.story({
  beforeEach: battleSetup('revealed'),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await settled(() => expect(page.getByText('House Atreides says right side won')).toBeVisible());
  },
});

/* The middle of Carthag on the Arrakis board. */
function carthagMiddle(): [number, number, number] {
  const carthag = ARRAKIS_OFFICIAL.geometry.parts.find((part) => part.key === 'carthag')!;
  return [
    (carthag.x + carthag.width / 2 - 0.5) * BOARD_RADIUS * 2,
    0.18,
    (carthag.y + carthag.height / 2 - 0.5) * BOARD_RADIUS * 2,
  ];
}

const noBattle = battleSetup('preparing', 'seat-2', (snapshot) => {
  snapshot.battle = null;
  snapshot.battlePlan = null;
});

/**
 * Seat 2 holds the battle marker over Carthag, and a thick red line runs just outside the territory under it.
 * The line follows the marker as it moves;
 * let go and the battle's territory keeps it.
 * By hand: drag the marker from the tracker across the board.
 */
export const MarkerOutlinesItsTerritory = meta.story({
  beforeEach: noBattle,
  play: async ({ canvasElement }) => {
    await dragBattleMarker(
      canvasElement.ownerDocument,
      carthagMiddle(),
      () =>
        expect(
          canvasElement.ownerDocument.querySelector<HTMLElement>('[data-highlight-territory]')?.dataset
            .highlightTerritory
        ).toBe('carthag'),
      {
        hold: true,
      }
    );
  },
});

/**
 * With the Battle plan closed, a player on a side finds it again from the Hand and from the battle on the table (#2984).
 * Opening the Hand puts the planner away, as the centre holds one panel.
 */
export const PlannerClosedHints = meta.story({
  beforeEach: battleSetup('preparing'),
  play: async ({ canvasElement }) => {
    /* The battle opens the planner for a side's player; closing it is what the hints answer. */
    await unpinPanel(await openPanel(canvasElement, 'Battle plan'), 'Battle plan');
    const page = await openPanel(canvasElement, 'Hand');
    const hand = within(panelNamed(page, 'Hand')!);
    await settled(() => expect(hand.getByRole('button', { name: 'Open battle plan' })).toBeVisible());
    /* The callout draws in the table's own frame, which can land after the Hand's: wait for both hints, not only the first. */
    await settled(() => expect(page.getAllByRole('button', { name: 'Open battle plan' })).toHaveLength(2));
  },
});
