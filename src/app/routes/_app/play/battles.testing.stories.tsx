import { testingPreview } from '@sb/preview';
import { waitForFrame, finishTransitions } from '@sb/storyWaits';
import { arrakisBoardCapture } from '@shared/play/fixtures/board';
import type { Vector3Tuple } from '@shared/play/model';
import type { GameSnapshot } from '@shared/play/protocol';
import { BOARD_RADIUS } from '@shared/play/tableGeometry';
import { territoryAtTable } from '@shared/play/territoryPlacement';
import { ARRAKIS_OFFICIAL } from '@shared/rulebooks/fixtures/arrakisOfficial';
import { useEffect } from 'react';
import { expect, userEvent, within, waitFor } from 'storybook/test';

import { dragBattleMarker } from './battles.marker.stories.fixture';
import {
  battleSetup,
  readiness,
  convexIds,
  withConvexIds,
  revealedPieces,
  observedRevealedPieces,
} from './battles.stories.fixture';
import { expectNoControl, openPanel, dismissPanel, WAIT, panelNamed } from './controls.stories.fixture';
import { gameMeta, install, lastCommand, session } from './game.stories.fixture';
import { battleStory, expectBattleCalloutPlacement, openTab, settled } from './playing.stories.fixture';
import { productTransport } from './product.stories.fixture';
import { ReplayButton } from './replayButton.stories.fixture';
import { dragOnto } from './sortable.stories.fixture';

const meta = testingPreview.meta({
  ...gameMeta,
  title: 'Play/Battles',
});

/* Each element's box at its first style write, since any later frame would move a callout before an assertion could see where it was first drawn. */
function recordFirstDraws(document: Document) {
  const firstDraws = new Map<Element, DOMRect>();
  const observer = new MutationObserver((records) => {
    for (const { target } of records) {
      if (target instanceof Element && !firstDraws.has(target)) {
        firstDraws.set(target, target.getBoundingClientRect());
      }
    }
  });
  observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['style'] });
  return { firstDraws, stop: () => observer.disconnect() };
}

async function expectPlanBound(
  canvasElement: HTMLElement,
  field: 'Spice' | 'Troops spiced',
  plan: Partial<NonNullable<GameSnapshot['battlePlan']>>
) {
  const page = within(canvasElement.ownerDocument.body);
  await openTab(page, 'Battle plan');
  await settled(async () => {
    const input = page.getByRole('textbox', { name: field });
    await userEvent.clear(input);
    await userEvent.type(input, '9');
    await userEvent.keyboard('{Enter}');
    await expect(lastCommand()?.action).toMatchObject({ kind: 'battle-plan', plan });
  });
  return page;
}

function resolvedBattle(rekey: (snapshot: GameSnapshot) => GameSnapshot = (snapshot) => snapshot) {
  return install(() => {
    const snapshot = battleStory('revealed');
    const battle = snapshot.battle!;
    const card = snapshot.table.pieces.find((piece) => piece.kind === 'card' && piece.items.length === 1)!;
    const plans = battle.revealed!;
    plans[0].pieces = [card];
    plans[0].cardIds = [card.id];
    snapshot.battleResults = [
      {
        id: battle.id,
        anchor: battle.anchor,
        territory: battle.territory,
        factions: ['house-harkonnen', 'house-atreides'],
        plans,
        outcome: 'left',
        revision: 1,
      },
    ];
    snapshot.battle = null;
    snapshot.battlePlan = null;
    /* Resolving leaves the revealed card on the table, where its owner discards it by hand. */
    snapshot.revision = 1;
    return productTransport('seat-2', rekey(snapshot));
  });
}

/** A seated snapshot in play with a loose Treachery card moved into the viewer's hand, as Play/Panels/Hand shows it. */
function withCardInHand(snapshot: GameSnapshot) {
  const card = snapshot.table.pieces.find((piece) => piece.kind === 'card' && piece.items.length === 1);
  if (!card || !snapshot.hand) {
    throw new Error('withCardInHand needs a seated snapshot with a loose Treachery card on the table.');
  }
  snapshot.hand.push({ ...card, owner: snapshot.spiceReserve?.factionId ?? card.owner });
  snapshot.table.pieces = snapshot.table.pieces.filter((piece) => piece.id !== card.id);
  return snapshot;
}

/** A leader disc from the story's published fronts, as a plan or a reveal carries it. */
function storyLeader(id: string, image: string, name: string) {
  const front = new URL(`/play-fixtures/product/${image}.jpg`, location.origin).href;
  return {
    id,
    label: name,
    owner: 'shared' as const,
    color: '#3f2523',
    accent: '#d99b57',
    kind: 'force' as const,
    stackKey: null,
    position: [0, 0.14, 0] as [number, number, number],
    orientation: 0,
    zoneId: null,
    locked: false,
    items: [{ id: `${id}-item`, faceUp: true, artwork: { front, back: front, name, type: 'token-disc' } }],
  };
}

/**
 * Battle, a part of each plan shown before the reveal: Harkonnen showed its card and its dial, Atreides its leader and a card.
 * Each side's revealed parts show on its battle wheel for everyone, and the plan editor keeps them fixed while shown.
 */
function earlyRevealSnapshot() {
  const snapshot = withCardInHand(battleStory('preparing'));
  const card = snapshot.hand!.pop()!;
  const leader = storyLeader('harkonnen-leader', 'house-harkonnen-1423d459-65bd-4f38-8859-52f69a5b3e2b', 'Feyd-Rautha');
  const plan = snapshot.battlePlan!;
  const faceId = plan.faces[0]!.id;
  Object.assign(plan, {
    troops: [{ faceId, undialed: 3, dialed: 2 }],
    spice: 2,
    strength: 3.5,
    leaderIds: [leader.id],
    cardIds: [card.id],
    pieces: [leader, card],
    disclosed: { leader: false, dial: true, cardIds: [card.id] },
  });
  const atreidesCard = { ...card, id: 'atreides-disclosed-card' };
  snapshot.battle!.disclosed = [
    {
      cards: [{ ...card, id: 'harkonnen-disclosed-card' }],
      dial: { strength: 3.5 },
    },
    {
      leaders: [storyLeader('atreides-leader', 'house-atreides-01f1cf94-2df1-4b96-9fbf-dd757afef27b', 'Duncan Idaho')],
      cards: [atreidesCard],
    },
  ];
  snapshot.spiceReserve!.balance = 8;
  return snapshot;
}

export const CalloutBelowNorthernTerritory = meta.story({
  beforeEach: battleSetup('preparing', 'seat-2', (snapshot) => {
    snapshot.battle!.anchor = [3.6, 0.18, -3.05];
  }),
  play: async ({ canvasElement }) => expectBattleCalloutPlacement(canvasElement, [3.6, 0.18, -3.05], 'below'),
});

export const CalloutAboveSouthernTerritory = meta.story({
  beforeEach: battleSetup('preparing', 'seat-2', (snapshot) => {
    snapshot.battle!.anchor = [3.6, 0.18, 3.05];
  }),
  play: async ({ canvasElement }) => expectBattleCalloutPlacement(canvasElement, [3.6, 0.18, 3.05], 'above'),
});

/** A battle marked mid-game draws its callout beside the territory on its first frame, since a table that draws on demand may not draw another. */
export const CalloutArrivesInPlace = meta.story({
  globals: { motion: 'on' },
  beforeEach: battleSetup('preparing', 'seat-2', (snapshot) => {
    snapshot.battle = null;
    snapshot.battlePlan = null;
  }),
  play: async ({ canvasElement }) => {
    const document = canvasElement.ownerDocument;
    const page = within(document.body);
    await settled(() => expect(page.getByRole('button', { name: 'Drag battle marker onto territory' })).toBeVisible());
    const { firstDraws, stop } = recordFirstDraws(document);
    try {
      const marked = battleStory('preparing');
      marked.battle!.sides = [null, null];
      marked.battlePlan = null;
      marked.revision = 1;
      session.transport.deliver(session.transport.view(marked));
      const cancel = await page.findByRole('button', { name: 'Cancel battle' }, { timeout: 30_000 });
      const scene = document.querySelector('canvas')!;
      /* drei's Html writes the drawn position on a zero-size wrapper beside the canvas, so that wrapper's first style write is where the callout was first drawn. */
      let callout: Element = cancel;
      while (callout.parentElement && !callout.parentElement.contains(scene)) {
        callout = callout.parentElement;
      }
      /* That write happens only inside the scene's animation-frame callbacks, so each poll runs the waiting frames itself. */
      await waitForFrame(() => expect(firstDraws.has(callout)).toBe(true), { timeout: 30_000 });
      const first = firstDraws.get(callout)!;
      const sceneBounds = scene.getBoundingClientRect();
      await expect(Math.abs(first.x - (sceneBounds.left + sceneBounds.width / 2))).toBeLessThanOrEqual(1);
      await expectBattleCalloutPlacement(canvasElement, marked.battle!.anchor, 'below');
      const settledDraw = callout.getBoundingClientRect();
      await expect([Math.round(first.x), Math.round(first.y)]).toEqual([
        Math.round(settledDraw.x),
        Math.round(settledDraw.y),
      ]);
    } finally {
      stop();
    }
  },
});

/** The marker names the territory it lands on from the board's own outlines, so a battle dropped on Carthag is fought at Carthag. */
export const MarkerNamesItsTerritory = meta.story({
  beforeEach: battleSetup('preparing', 'seat-2', (snapshot) => {
    snapshot.battle = null;
    snapshot.battlePlan = null;
  }),
  play: async ({ canvasElement }) => {
    const document = canvasElement.ownerDocument;
    const carthag = ARRAKIS_OFFICIAL.geometry.parts.find((part) => part.key === 'carthag')!;
    await dragBattleMarker(
      document,
      [
        (carthag.x + carthag.width / 2 - 0.5) * BOARD_RADIUS * 2,
        0.18,
        (carthag.y + carthag.height / 2 - 0.5) * BOARD_RADIUS * 2,
      ],
      async () => {
        const action = lastCommand()?.action;
        await expect(action).toMatchObject({ kind: 'battle-start' });
        /* The game names the battle for the territory under the marker. */
        const anchor = (action as { anchor: Vector3Tuple }).anchor;
        await expect(territoryAtTable({ board: arrakisBoardCapture.definition }, anchor)?.name).toBe('Carthag');
      }
    );
  },
});

export const Unclaimed = meta.story({
  beforeEach: install(() => {
    const snapshot = battleStory('preparing');
    snapshot.battle!.sides = [null, null];
    snapshot.battlePlan = null;
    return productTransport('seat-2', snapshot);
  }),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await settled(() => expect(page.getByRole('button', { name: 'Claim left side' })).toBeEnabled());
    const claim = page.getByRole('button', { name: 'Claim left side' });
    const bounds = claim.getBoundingClientRect();
    await expect(bounds.width).toBe(bounds.height);
    await expect(getComputedStyle(claim).borderRadius).toBe('50%');
    /* The left side is the aggressor's, and its button says so to every viewer; the right side's says nothing more. */
    await expect(claim).toHaveAccessibleDescription('Aggressor, normally wins ties');
    await expect(page.getByRole('button', { name: 'Claim right side' })).not.toHaveAccessibleDescription();
    await userEvent.click(claim);
    await expect(lastCommand()?.action).toEqual({
      kind: 'battle-claim',
      battleId: 'story-battle',
      side: 0,
    });
  },
});

export const OneClaimed = meta.story({
  beforeEach: install(() => {
    const snapshot = battleStory('preparing');
    snapshot.battle!.sides = [null, { factionId: 'house-atreides', ready: false, choice: null }];
    snapshot.battlePlan = null;
    return productTransport('seat-2', snapshot);
  }),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await settled(() => expect(page.getByRole('button', { name: 'Cancel battle' })).toBeEnabled());
    const faction = page.getByRole('img', { name: 'House Atreides, right side, Preparing' });
    await expect(faction).toBeVisible();
    await expect(faction.textContent).toBe('');
    const cancel = page.getByRole('button', { name: 'Cancel battle' });
    const shape = getComputedStyle(cancel);
    await expect(parseFloat(shape.borderBottomLeftRadius)).toBeGreaterThan(parseFloat(shape.borderTopLeftRadius));
    await expect(shape.borderBottomLeftRadius).toBe(shape.borderBottomRightRadius);
    await userEvent.click(cancel);
    await expect(lastCommand()?.action).toEqual({
      kind: 'battle-cancel',
      battleId: 'story-battle',
    });
  },
});

export const Readiness = meta.story({
  beforeEach: readiness,
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await settled(() =>
      expect(page.getByRole('img', { name: 'House Harkonnen, left side, aggressor, Preparing' })).toBeVisible()
    );
    const preparing = page.getByRole('img', { name: 'House Harkonnen, left side, aggressor, Preparing' });
    const ready = page.getByRole('img', { name: 'House Atreides, right side, Ready' });
    await expect(ready).toBeVisible();
    const preparingRing = preparing.querySelector('svg[data-ready]')!;
    const readyRing = ready.querySelector('svg[data-ready]')!;
    await expect(preparingRing).toBeVisible();
    await expect(readyRing).toBeVisible();
    await expect(getComputedStyle(readyRing).stroke).not.toBe(getComputedStyle(preparingRing).stroke);
    await expect(getComputedStyle(readyRing).animationName).toBe('none');
    /* The fixture watches as an observer, who is shown no Cancel battle, not even greyed. */
    await expect(page.queryByRole('button', { name: 'Cancel battle' })).toBeNull();
  },
});

/** Battle, planning: the troops, leader, cards and spice the plan commits, before Ready. */
export const Planning = meta.story({
  beforeEach: install(() => productTransport('seat-2', withCardInHand(battleStory('preparing')))),
  play: async ({ canvasElement }) => {
    const page = await openPanel(canvasElement, 'Battle plan');
    await expect(page.findByRole('button', { name: 'Ready for battle' }, WAIT)).resolves.toBeVisible();
  },
});

export const Planner = meta.story({
  beforeEach: install(() => {
    const snapshot = battleStory('preparing');
    const card = snapshot.table.pieces.find((piece) => piece.kind === 'card' && piece.items.length === 1)!;
    snapshot.hand!.push(card);
    snapshot.table.pieces = snapshot.table.pieces.filter((piece) => piece.id !== card.id);
    return productTransport('seat-2', snapshot);
  }),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await openTab(page, 'Battle plan');
    await settled(() => expect(page.getByRole('button', { name: 'Ready for battle' })).toBeEnabled());
    await settled(async () => {
      await expect(page.getByRole('textbox', { name: 'Troops' })).toBeEnabled();
      await expect(page.queryByText(/harkonnen reverse/i)).toBeNull();
      await expect(page.queryByRole('region', { name: 'Battle results' })).toBeNull();
    });

    await expect(
      page.findByLabelText('Your plan: troop strength 0, 0 spice', {}, { timeout: 30_000 })
    ).resolves.toBeVisible();
    await settled(() => expect(page.getByRole('textbox', { name: 'Spice' })).toBeEnabled());

    const card = await page.findByRole('button', { name: 'Put Snooper into the plan' }, { timeout: 30_000 });
    await expect(card).toHaveAttribute('aria-pressed', 'false');
    await expect(within(card).getByRole('img', { name: 'Snooper' })).toBeInTheDocument();
    await userEvent.click(card);
    const saved = lastCommand();
    await expect(saved?.action).toMatchObject({
      kind: 'battle-plan',
      plan: { cardIds: ['treachery-card-loose'] },
    });
    const currentWheel = page.getByLabelText(/^Your plan:/);
    await expect(within(currentWheel).getByRole('img', { name: 'Snooper' })).toBeInTheDocument();
  },
});

/** The plan's artwork arrives through `PublishedImage`, and a publication that fails to load draws its missing state. */
export const PlanArtwork = meta.story({
  beforeEach: battleSetup('preparing', 'seat-2', (snapshot) => {
    const named = (name: string) => snapshot.hand!.find((piece) => piece.items[0]?.artwork?.name === name)!;
    named('Beast Rabban').items[0]!.artwork!.front = new URL(
      '/play-fixtures/product/unpublished-traitor.jpg',
      location.origin
    ).href;
    snapshot.battlePlan!.leaderIds = [named('Feyd Rautha').id];
  }),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await openTab(page, 'Battle plan');
    const arrived = (image: HTMLElement) =>
      expect(image.closest('[data-phase]')).toHaveAttribute('data-phase', 'shown');
    await settled(async () => {
      const leaders = page.getByRole('region', { name: 'Leader' });
      await expect(within(leaders).getByRole('img', { name: 'Beast Rabban: preview unavailable' })).toBeVisible();
      for (const name of ['Piter De Vries', 'Cpt. Iakin Nefud']) {
        await arrived(within(leaders).getByRole('img', { name }));
      }
      await arrived(within(page.getByLabelText(/^Your plan:/)).getByRole('img', { name: 'Feyd Rautha' }));
    });
  },
});

/**
 * Dragging a leader along its row moves it in the player's own order, which the room keeps for the Hand & spice panel too;
 * the row shows the new order at once.
 */
export const ReorderLeaders = meta.story({
  beforeEach: battleSetup('preparing'),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await openTab(page, 'Battle plan');
    const leaders = () => within(page.getByRole('region', { name: 'Leader' }));
    const order = () =>
      leaders()
        .getAllByRole('button')
        .map((button) => button.getAttribute('aria-label'));
    const first = await leaders().findByRole('button', { name: 'Put Beast Rabban into the plan' }, WAIT);
    const moved = leaders().getByRole('button', { name: 'Put Piter De Vries into the plan' });
    await expect(order().indexOf('Put Piter De Vries into the plan')).toBeGreaterThan(
      order().indexOf('Put Beast Rabban into the plan')
    );
    await dragOnto(moved, first);
    await waitFor(() =>
      expect(lastCommand()?.action).toMatchObject({ kind: 'hand-order', before: expect.any(String) })
    );
    await expect(order().indexOf('Put Piter De Vries into the plan')).toBeLessThan(
      order().indexOf('Put Beast Rabban into the plan')
    );
  },
});

/** A participant sees their planner open once, then keeps the panel they chose across battle updates. */
export const FocusOnce = meta.story({
  beforeEach: battleSetup('preparing'),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await settled(() => expect(panelNamed(page, 'Battle plan')).toBeVisible());
    await dismissPanel(page, 'Battle plan');
    await openTab(page, 'Hand');
    const snapshot = battleStory('preparing');
    snapshot.revision = 1;
    session.transport.deliver(session.transport.view(snapshot));
    await settled(() => expect(panelNamed(page, 'Hand')).toBeVisible());
    await expect(panelNamed(page, 'Battle plan')).toBeNull();
  },
});

export const NumericDraft = meta.story({
  beforeEach: battleSetup('preparing'),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await openTab(page, 'Battle plan');
    await userEvent.click(await page.findByRole('button', { name: /^Adjust the strength by hand/ }, WAIT));
    const adjustment = await page.findByRole('textbox', { name: 'Adjustment' }, WAIT);
    await userEvent.clear(adjustment);
    await userEvent.type(adjustment, '-1.5');
    await expect(session.transport.messages.filter((message) => message.type === 'command')).toHaveLength(0);
    await userEvent.keyboard('{Enter}');
    const saved = lastCommand();
    await expect(saved?.action).toMatchObject({ kind: 'battle-plan', plan: { adjustment: -1.5 } });
    const troops = page.getByRole('textbox', { name: 'Troops' });
    await userEvent.clear(troops);
    await userEvent.type(troops, '5');
    await userEvent.keyboard('{Enter}');
    await expect(session.transport.messages.filter((message) => message.type === 'command')).toHaveLength(1);
    const snapshot = battleStory('preparing');
    snapshot.revision = 1;
    snapshot.battlePlan!.adjustment = -1.5;
    session.transport.deliver(session.transport.view(snapshot, saved!.commandId));
    await settled(() =>
      expect(session.transport.messages.filter((message) => message.type === 'command')).toHaveLength(2)
    );
    const next = lastCommand();
    await expect(next?.action).toMatchObject({
      kind: 'battle-plan',
      plan: { adjustment: -1.5, troops: [{ faceId: 'troop-0-front', undialed: 5, dialed: 0 }] },
    });
  },
});

export const SpiceBound = meta.story({
  beforeEach: battleSetup('preparing', 'seat-2', (snapshot) => {
    snapshot.spiceReserve!.balance = 2;
    /* Five troops could take five spice, so the reserve is what bounds it. */
    snapshot.battlePlan!.troops = [{ faceId: 'troop-0-front', undialed: 5, dialed: 0 }];
  }),
  play: async ({ canvasElement }) => {
    const page = await expectPlanBound(canvasElement, 'Spice', { spice: 2 });
    await settled(() => expect(page.getByRole('textbox', { name: 'Spice' })).toHaveValue('2'));
  },
});

export const CustomSpiceBound = meta.story({
  beforeEach: battleSetup('preparing', 'seat-2', (snapshot) => {
    snapshot.spiceReserve!.balance = 2;
    snapshot.battlePlan!.mode = 'custom';
  }),
  play: async ({ canvasElement }) => {
    await expectPlanBound(canvasElement, 'Troops spiced', {
      troops: [{ faceId: 'troop-0-front', undialed: 0, dialed: 2 }],
    });
  },
});

export const EarlyReveal = meta.story({
  beforeEach: install(() => productTransport('seat-2', earlyRevealSnapshot())),
  play: async ({ canvasElement }) => {
    const page = await openPanel(canvasElement, 'Battle plan');
    await expect(page.findByRole('button', { name: 'Hide your dial again' }, WAIT)).resolves.toHaveAttribute(
      'aria-pressed',
      'true'
    );
    await expect(
      page.findByRole('button', { name: 'Show your leader to everyone now' }, WAIT)
    ).resolves.toHaveAttribute('aria-pressed', 'false');
    /* The parts fade in on the table, so the check is that they are drawn, not that the fade has finished. */
    await expect(
      page.findByRole('img', { name: /Harkonnen dial revealed early: 3\.5$/ }, WAIT)
    ).resolves.toBeInTheDocument();
    await expect(
      page.findByRole('group', { name: /Atreides leader revealed early$/ }, WAIT)
    ).resolves.toBeInTheDocument();
  },
});

export const Ready = meta.story({
  beforeEach: battleSetup('preparing'),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await openTab(page, 'Battle plan');
    await settled(() => expect(page.getByRole('button', { name: 'Ready for battle' })).toBeEnabled());
    await userEvent.click(page.getByRole('button', { name: 'Ready for battle' }));
    await expect(lastCommand()?.action).toEqual({
      kind: 'battle-ready',
      battleId: 'story-battle',
      ready: true,
    });
  },
});

export const Countdown = meta.story({
  beforeEach: battleSetup('countdown'),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await openTab(page, 'Battle plan');
    await settled(() => expect(page.getByRole('button', { name: 'Undo Ready' })).toBeEnabled());
    await expect(page.getByRole('textbox', { name: 'Spice' })).toBeDisabled();
    await expect(page.queryByRole('button', { name: 'Cancel battle' })).toBeNull();
  },
});

/** Battle, both plans revealed: the panel shows the viewer's plan locked, and the winner is called on the table's callout. */
export const Revealed = meta.story({
  beforeEach: install(() => productTransport('seat-2', battleStory('revealed'))),
  play: async ({ canvasElement }) => {
    const page = await openPanel(canvasElement, 'Battle plan');
    await expect(page.findByRole('textbox', { name: 'Troops' }, WAIT)).resolves.toBeDisabled();
    await expect(page.queryByRole('button', { name: /Ready for battle|Undo Ready/ })).toBeNull();
    await expect(page.findByRole('button', { name: 'No winner' }, WAIT)).resolves.toBeVisible();
  },
});

export const Observer = meta.story({
  beforeEach: install(() => productTransport('neutral', battleStory('revealed', true))),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await openTab(page, 'Battle plan');
    await settled(() => expect(page.getByText('Both plans are revealed on the table.')).toBeVisible());
    /* An observer calls no winner and ends no battle, so the callout shows no buttons for it, not even greyed. */
    for (const name of ['No winner', 'Left side won', 'Right side won', 'Resolve battle']) {
      await expect(page.queryByRole('button', { name })).toBeNull();
    }
    await expect(page.queryByRole('textbox', { name: 'Spice' })).toBeNull();
    await expect(page.queryByRole('region', { name: 'Your hand and leaders' })).toBeNull();
  },
});

/** Before a side is claimed, an observer sees the empty side named open, with no Claim or Cancel battle to press, not even greyed. */
export const ObserverBeforeTheClaim = meta.story({
  beforeEach: install(() => {
    const snapshot = battleStory('preparing', true);
    snapshot.battle!.sides[1] = null;
    return productTransport('neutral', snapshot);
  }),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await settled(() => expect(page.getByText('Open side')).toBeVisible());
    for (const name of ['Claim right side', 'Claim left side', 'Cancel battle']) {
      await expect(page.queryByRole('button', { name })).toBeNull();
    }
  },
});

/** The other side's call is lit, so agreeing with it is one click. */
export const WinnerCalledByOpponent = meta.story({
  beforeEach: battleSetup('revealed', 'seat-2', (snapshot) => {
    snapshot.battle!.sides[0]!.choice = null;
    snapshot.battle!.sides[1]!.choice = 'left';
  }),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await settled(() => expect(page.getByText('House Atreides says left side won')).toBeVisible());
    await userEvent.click(page.getByRole('button', { name: 'Left side won' }));
    await expect(lastCommand()?.action).toEqual({ kind: 'battle-outcome', battleId: 'story-battle', outcome: 'left' });
  },
});

/** After the reveal the battle ends as resolved, not cancelled, and it settles with whatever the sides called. */
export const RevealedResolve = meta.story({
  beforeEach: battleSetup('revealed', 'seat-2', (snapshot) => {
    for (const side of snapshot.battle!.sides) {
      side!.choice = null;
    }
  }),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await settled(() => expect(page.getByRole('button', { name: 'Resolve battle' })).toBeEnabled());
    await expect(page.queryByRole('button', { name: 'Cancel battle' })).toBeNull();
    await expect(page.queryByText(/^Waiting for /)).toBeNull();
    await expect(page.queryByText(/ says /)).toBeNull();
    await userEvent.click(page.getByRole('button', { name: 'Resolve battle' }));
    await expect(lastCommand()?.action).toEqual({ kind: 'battle-cancel', battleId: 'story-battle' });
  },
});

export const Resolved = meta.story({
  beforeEach: resolvedBattle(),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await openTab(page, 'Battles');
    await settled(() =>
      expect(page.getByText('Arrakeen: House Harkonnen against House Atreides. Left side won.')).toBeInTheDocument()
    );
    await settled(() =>
      expect(canvasElement.ownerDocument.querySelector('[data-piece-id="treachery-card-loose"]')).not.toBeNull()
    );
    await expect(page.queryByRole('button', { name: 'No winner' })).toBeNull();
    const snapshot = session.transport.snapshot;
    session.transport.deliver(
      session.transport.view({ ...snapshot, phase: snapshot.phase + 1, revision: snapshot.revision + 1 })
    );
    await settled(() => expect(panelNamed(page, 'Battles')).toBeVisible());
    await openTab(page, 'Phase');
    await expectNoControl(page, 'Battle plan');
    await openTab(page, 'Battles');
    await expect(page.getByText('Arrakeen: House Harkonnen against House Atreides. Left side won.')).toBeVisible();
  },
});

/** A real game's result names both factions from the roster, never by the Convex ids the result carries. */
export const ResolvedInRealGame = meta.story({
  beforeEach: resolvedBattle(withConvexIds),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await openTab(page, 'Battles');
    await settled(() =>
      expect(page.getByText('Arrakeen: House Harkonnen against House Atreides. Left side won.')).toBeInTheDocument()
    );
    await expect(page.getByLabelText(/^House Harkonnen plan, troop strength/)).toBeInTheDocument();
    await expect(page.getByLabelText(/^House Atreides plan, troop strength/)).toBeInTheDocument();
    for (const id of Object.values(convexIds)) {
      await expect(page.queryByText(new RegExp(id))).toBeNull();
      await expect(page.queryByLabelText(new RegExp(id))).toBeNull();
    }
  },
});

/** A live battle's wheels name both sides from the roster in a real game too. */
export const ReadinessInRealGame = meta.story({
  beforeEach: install(() => productTransport('neutral', withConvexIds(battleStory('preparing', true)))),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await settled(() =>
      expect(page.getByRole('img', { name: 'House Harkonnen, left side, aggressor, Preparing' })).toBeVisible()
    );
    await expect(page.getByRole('img', { name: 'House Atreides, right side, Ready' })).toBeVisible();
  },
});

/** An observer sees a revealed card on the wheel as the card itself, with no drag button, not even greyed. */
export const ObserverSeesRevealedPieces = meta.story({
  beforeEach: observedRevealedPieces,
  play: async ({ canvasElement }) => {
    await waitFor(
      async () => {
        const callout = canvasElement.ownerDocument.querySelector<HTMLElement>('[data-battle-stage="revealed"]');
        await expect(callout).not.toBeNull();
        await expect(within(callout!).getByRole('img', { name: 'Snooper' })).toBeVisible();
        await expect(within(callout!).queryByRole('button', { name: /^Drag / })).toBeNull();
      },
      { timeout: 30_000 }
    );
  },
});

export const RevealedPieces = meta.story({
  beforeEach: revealedPieces,
  play: async ({ canvasElement }) => {
    await waitFor(
      async () => {
        const callout = canvasElement.ownerDocument.querySelector<HTMLElement>('[data-battle-stage="revealed"]');
        await expect(callout).not.toBeNull();
        const card = within(callout!).getByRole('button', { name: 'Drag Snooper onto table' });
        await expect(finishTransitions(card)).toBeVisible();
        await expect(card).toBeEnabled();
      },
      { timeout: 30_000 }
    );
  },
});

/*
 * The battle panel's build-up and claims, played out on a quiet table. The table opens with no battle, so its own intro plays out first.
 * A few seconds later, or on "Start battle", a battle is marked with both sides open; then the left side is claimed, then the right.
 */
function quietTable(): GameSnapshot {
  return { ...battleStory('preparing'), battle: null, battlePlan: null };
}
/* The battle with only the first `count` sides taken, as the table shows it while the factions claim. */
function claimedSides(count: number): GameSnapshot {
  const snapshot = battleStory('preparing');
  const battle = snapshot.battle!;
  return {
    ...snapshot,
    battlePlan: count > 0 ? snapshot.battlePlan : null,
    battle: { ...battle, sides: [count > 0 ? battle.sides[0]! : null, count > 1 ? battle.sides[1]! : null] },
  };
}

let replay = { frames: [] as number[], timers: [] as ReturnType<typeof setTimeout>[] };

function stopReplay() {
  replay.frames.forEach(cancelAnimationFrame);
  replay.timers.forEach(clearTimeout);
  replay = { frames: [], timers: [] };
}

/* Takes the battle away, marks it again two frames later with both sides open, then claims them one at a time. */
function replayBattle() {
  const { transport } = session;
  if (!transport.connected()) {
    return;
  }
  stopReplay();
  const deliver = (snapshot: GameSnapshot) => transport.deliver(transport.view(snapshot));
  deliver(quietTable());
  const opened = () => {
    deliver(claimedSides(0));
    replay.timers.push(
      setTimeout(() => deliver(claimedSides(1)), 1600),
      setTimeout(() => deliver(claimedSides(2)), 2600)
    );
  };
  replay.frames.push(requestAnimationFrame(() => replay.frames.push(requestAnimationFrame(opened))));
}

function BattleReplay() {
  useEffect(() => {
    /* Long enough for the table's own arrival to finish; a table still connecting is checked again until it is up. */
    const start = () => {
      if (session.transport.connected()) {
        replayBattle();
      } else {
        replay.timers.push(setTimeout(start, 500));
      }
    };
    replay.timers.push(setTimeout(start, 4000));
    return stopReplay;
  }, []);
  return <ReplayButton onClick={replayBattle}>⚔ Start battle</ReplayButton>;
}

/** By hand: the panel springs up, its pointer reaches down to the marker, the open sides charge in, and each claimed token drops in. */
export const BuildUpAndClaims = meta.story({
  globals: { motion: 'on' },
  beforeEach: install(() => productTransport('seat-2', quietTable())),
  decorators: [
    (Story) => (
      <>
        <Story />
        <BattleReplay />
      </>
    ),
  ],
});

/* The hint opens the Battle plan, and goes once it is open (#2984). */
export const PlannerHintOpensPlan = meta.story({
  beforeEach: install(() => productTransport('seat-2', battleStory('preparing'))),
  play: async ({ canvasElement }) => {
    /* The battle opens the planner for a side's player; closing it is what the hints answer. */
    await dismissPanel(await openPanel(canvasElement, 'Battle plan'), 'Battle plan');
    const page = await openPanel(canvasElement, 'Hand');
    const hand = within(panelNamed(page, 'Hand')!);
    await userEvent.click(await hand.findByRole('button', { name: 'Open battle plan' }, WAIT));
    await waitFor(() => expect(panelNamed(page, 'Battle plan')).toBeVisible(), WAIT);
    await waitFor(() => expect(page.queryAllByRole('button', { name: 'Open battle plan' })).toHaveLength(0));
  },
});

/** A seated player watching a battle between others gets no Battle plan hint (Norbert, 2026-11-17). */
export const PlannerHintNeedsASide = meta.story({
  beforeEach: install(() => {
    const snapshot = battleStory('preparing');
    const [harkonnen, atreides] = snapshot.battle!.sides;
    snapshot.battle!.sides = [{ ...harkonnen!, factionId: 'fremen' }, atreides!];
    return productTransport('seat-2', snapshot);
  }),
  play: async ({ canvasElement }) => {
    const page = await openPanel(canvasElement, 'Hand');
    await waitFor(() => expect(panelNamed(page, 'Hand')).toBeVisible(), WAIT);
    await expect(page.queryByRole('button', { name: 'Battle plan' })).toBeNull();
    await expect(page.queryByRole('button', { name: 'Open battle plan' })).toBeNull();
  },
});

/** Once both plans are locked in, there is nothing left to pick, so the Hand points nowhere. */
export const PlannerHintEndsWithPlanning = meta.story({
  beforeEach: install(() => productTransport('seat-2', battleStory('countdown'))),
  play: async ({ canvasElement }) => {
    await dismissPanel(await openPanel(canvasElement, 'Battle plan'), 'Battle plan');
    const page = await openPanel(canvasElement, 'Hand');
    await waitFor(() => expect(panelNamed(page, 'Hand')).toBeVisible(), WAIT);
    await expect(page.queryByRole('button', { name: 'Open battle plan' })).toBeNull();
  },
});
