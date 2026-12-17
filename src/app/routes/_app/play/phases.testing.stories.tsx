import { testingPreview } from '@sb/preview';
import { PHASE_CHANGE_COOLDOWN_MS, TABLE_PHASES } from '@shared/play/phases';
import { SPECTATOR_SEAT } from '@shared/play/schema';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import { STORYBOOK_NOW } from '@db/storybook';

import { openPanel, WAIT, panelNamed } from './controls.stories.fixture';
import { gameMeta, install, lastCommand, session } from './game.stories.fixture';
import { factionPhaseSnapshot, spiceBlowSnapshot, spiceBlowTwoCardsSnapshot } from './phases.stories.fixture';
import { expectHeaderPhase, openTab, phaseControls } from './playing.stories.fixture';
import { productTransport, playingSnapshot as initialSnapshot, playingSnapshot, SIX } from './product.stories.fixture';
import { finishedSnapshot } from './results.stories.fixture';

const meta = testingPreview.meta({
  ...gameMeta,
  title: 'Play/Phases',
  /* The stories load the table chunk before they render, so its cold first load falls outside their first wait (#1302). */
  loaders: [
    async () => {
      await import('../../../play/table/HostedTable');
    },
  ],
});

/** The shared phase at Turn 1 Storm: instructions and random storm placement; Determine winner joins them in Mentat Pause (Play/Results). */
export const StormPlacement = meta.story({
  beforeEach: install(() => productTransport('seat-2', playingSnapshot())),
  play: async ({ canvasElement }) => {
    const page = await openPanel(canvasElement, 'Phase');
    await expect(page.findByRole('button', { name: 'Place storm randomly' }, WAIT)).resolves.toBeVisible();
  },
});

/** Moving from Storm into Spice Blow opens the Phase panel by itself for a seated player, with the button that places the spice. */
export const SpiceBlowOpensPhasePanel = meta.story({
  beforeEach: install(() => productTransport('seat-2', { ...spiceBlowSnapshot(true), phase: 0 })),
  play: async ({ canvasElement }) => {
    const { page, waitForPhase } = phaseControls(canvasElement);
    await waitForPhase(() => expect(panelNamed(page, 'Phase')).toBeNull());
    session.transport.deliver(session.transport.view({ ...spiceBlowSnapshot(true), revision: 1 }));
    await waitFor(() => expect(panelNamed(page, 'Phase')).not.toBeNull(), WAIT);
    await expect(page.findByRole('button', { name: 'Spawn spice of open cards' }, WAIT)).resolves.toBeVisible();
  },
});

const SLOTS = 'dunezone-compass:slots';

/* A story before this one may have left the Phase panel pinned in this browser; the spectator starts with nothing pinned, and gets the earlier pins back after. */
function forgetPinnedPanels() {
  try {
    const before = localStorage.getItem(SLOTS);
    localStorage.removeItem(SLOTS);
    return () => (before === null ? localStorage.removeItem(SLOTS) : localStorage.setItem(SLOTS, before));
  } catch {
    /* Without storage nothing is pinned. */
    return undefined;
  }
}

/** A spectator sees no action buttons, so Spice Blow neither opens the Phase panel for them nor shows the button in it. */
export const SpiceBlowSpectator = meta.story({
  beforeEach: () => {
    const restore = forgetPinnedPanels();
    const uninstall = install(() => productTransport(SPECTATOR_SEAT, { ...spiceBlowSnapshot(true), phase: 0 }))();
    return () => {
      restore?.();
      return typeof uninstall === 'function' ? uninstall() : undefined;
    };
  },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await page.findByRole('button', { name: /^Controls/ }, WAIT);
    session.transport.deliver(session.transport.view({ ...spiceBlowSnapshot(true), revision: 1 }));
    await waitFor(() => expectHeaderPhase(canvasElement, 1), WAIT);
    await expect(panelNamed(page, 'Phase')).toBeNull();
    await openTab(page, 'Phase');
    await expect(page.findByRole('region', { name: 'Spice Blow' }, WAIT)).resolves.toBeVisible();
    await expect(page.queryByRole('button', { name: 'Spawn spice of open cards' })).toBeNull();
  },
});

/* Holds back every timeout of exactly `delayMs` until release, which runs them; other timeouts run as usual. */
function holdTimeouts(delayMs: number) {
  const realSetTimeout = globalThis.setTimeout;
  const held: Array<() => void> = [];
  globalThis.setTimeout = ((handler: TimerHandler, delay?: number, ...args: unknown[]) => {
    if (delay === delayMs && typeof handler === 'function') {
      held.push(() => handler(...args));
      return realSetTimeout(() => undefined, 0);
    }
    return realSetTimeout(handler, delay, ...args);
  }) as typeof setTimeout;
  return {
    release() {
      globalThis.setTimeout = realSetTimeout;
      for (const run of held.splice(0)) {
        realSetTimeout(run, 0);
      }
    },
  };
}

/**
 * Mid-cooldown: one press places the spice, then the button rests for three seconds with a bar draining along its foot.
 * A press during the rest does nothing;
 * under Reduce motion there is no bar, only the disabled button and its reason.
 */
export const SpiceBlowCooldown = meta.story({
  beforeEach: install(() => productTransport('seat-2', spiceBlowSnapshot(true))),
  play: async ({ canvasElement }) => {
    const page = await openPanel(canvasElement, 'Phase');
    const spawn = await page.findByRole('button', { name: 'Spawn spice of open cards' }, WAIT);
    const sent = () => session.transport.messages.filter((message) => message.type === 'command').length;
    const before = sent();
    /* The rest is three real seconds; a slow machine can spend them before the checks run, so the story holds the rest's end itself. */
    const rest = holdTimeouts(3000);
    try {
      await userEvent.click(spawn);
      await expect(lastCommand()?.action).toMatchObject({ kind: 'spice-blow' });
      await expect(sent()).toBe(before + 1);
      await expect(spawn).toHaveAttribute('aria-disabled', 'true');
      await expect(spawn).toHaveAccessibleDescription('Just placed, wait a moment.');
      await userEvent.click(spawn);
      await expect(sent()).toBe(before + 1);
    } finally {
      rest.release();
    }
    /* The rest ends by itself; whatever the table says next, it no longer asks the player to wait. */
    await waitFor(() => expect(spawn).not.toHaveAccessibleDescription('Just placed, wait a moment.'), {
      timeout: 10_000,
    });
  },
});

/** With no spice card face up there is no list and no hint, only the button and its reason. */
export const SpiceBlowNoOpenCardsListsNothing = meta.story({
  beforeEach: install(() => productTransport('seat-2', spiceBlowSnapshot(false))),
  play: async ({ canvasElement }) => {
    const page = await openPanel(canvasElement, 'Phase');
    await expect(page.findByRole('button', { name: 'Spawn spice of open cards' }, WAIT)).resolves.toBeVisible();
    await expect(page.queryByRole('list', { name: 'Open spice cards' })).toBeNull();
    await expect(page.queryByRole('button', { name: 'the game box' })).toBeNull();
  },
});

/** "the game box" in the hint under the open cards opens the Game box Panel, where a card's special token is taken from. */
export const SpiceBlowHintOpensGameBox = meta.story({
  beforeEach: install(() => productTransport('seat-2', spiceBlowTwoCardsSnapshot())),
  play: async ({ canvasElement }) => {
    const page = await openPanel(canvasElement, 'Phase');
    await userEvent.click(await page.findByRole('button', { name: 'the game box' }, WAIT));
    await waitFor(() => expect(panelNamed(page, 'Game box')).toBeTruthy(), { timeout: 10_000 });
  },
});

export const Shared = meta.story({
  beforeEach: install(() => productTransport('seat-2')),
  play: async ({ canvasElement }) => {
    const { page, controls, waitForPhase, expectPrevious, pressPrevious } = phaseControls(canvasElement);
    await waitForPhase(() => expect(page.getByRole('button', { name: /^Controls/ })).toBeVisible());
    await openTab(page, 'Phase');
    await waitForPhase(async () => {
      await expect(controls().getByRole('button', { name: 'Next phase' })).toBeEnabled();
      await expect(page.getByRole('region', { name: 'Storm sector' })).toBeVisible();
      await expect(page.getByRole('region', { name: TABLE_PHASES[0].label })).toBeVisible();
      await expectHeaderPhase(canvasElement, 0);
    });
    await expectPrevious(false);

    await userEvent.click(controls().getByRole('button', { name: 'Next phase' }));
    const command = lastCommand();
    await expect(command?.action).toMatchObject({ kind: 'phase' });
    if (command?.action.kind === 'phase') {
      await expect(command.action.direction ?? 1).toBe(1);
    }
    session.transport.deliver(
      session.transport.view({ ...initialSnapshot(), phase: 1, revision: 1 }, command?.commandId)
    );
    await waitForPhase(async () => {
      await expect(page.getByRole('region', { name: TABLE_PHASES[1].label })).toBeVisible();
      await expect(page.queryByRole('region', { name: 'Storm sector' })).toBeNull();
      await expect(page.queryByRole('button', { name: 'Replay from start' })).toBeNull();
      await expectHeaderPhase(canvasElement, 1);
    });
    await expectPrevious(true);

    session.transport.deliver(
      session.transport.view({ ...initialSnapshot(), phase: TABLE_PHASES.length, revision: 2 })
    );
    await waitForPhase(() => expect(page.getByText('Turn 2 of 10', { exact: true })).toBeVisible());
    await pressPrevious();
    const previous = lastCommand();
    await expect(previous?.action).toMatchObject({ kind: 'phase', direction: -1 });
    session.transport.deliver(
      session.transport.view({ ...initialSnapshot(), phase: TABLE_PHASES.length - 1, revision: 3 }, previous?.commandId)
    );
    await waitForPhase(async () => {
      await expect(page.queryByRole('button', { name: 'Replay from start' })).toBeNull();
      await expect(page.getByRole('region', { name: TABLE_PHASES[TABLE_PHASES.length - 1].label })).toBeVisible();
      await expectHeaderPhase(canvasElement, TABLE_PHASES.length - 1);
    });
  },
});

/* A phase without a button of its own still says in the Phase panel what the phase is for, never a blank panel. */
function explainsItself(index: number) {
  return async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    await waitFor(() => expectHeaderPhase(canvasElement, index), WAIT);
    const page = await openPanel(canvasElement, 'Phase');
    /* The (?) keeps the same words for screen readers; the line must also be there for the eye. */
    await waitFor(async () => {
      const lines = within(panelNamed(page, 'Phase')!).queryAllByText(TABLE_PHASES[index].instructions);
      await expect(lines.some((line) => line.getBoundingClientRect().width > 1)).toBe(true);
    }, WAIT);
  };
}

export const ChoamCharityExplainsItself = meta.story({
  beforeEach: install(() => productTransport('seat-2', { ...playingSnapshot(), phase: 2 })),
  play: explainsItself(2),
});

export const BattleExplainsItself = meta.story({
  beforeEach: install(() => productTransport('seat-2', { ...playingSnapshot(), phase: 6 })),
  play: explainsItself(6),
});

/** An observer reads the phase but takes no phase action, so the header shows no phase controls, not even greyed. */
export const Observer = meta.story({
  beforeEach: install(() =>
    productTransport('neutral', {
      ...initialSnapshot(),
      phase: 8,
      controls: {
        ...initialSnapshot().controls!,
        seats: SIX.map((player) => player.seat),
        ready: ['seat-1', 'seat-3', 'seat-4', 'seat-5', 'seat-6'],
      },
    })
  ),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await waitFor(() => expect(page.getByRole('button', { name: /^Controls/ })).toBeVisible(), WAIT);
    await openTab(page, 'Phase');
    await waitFor(async () => {
      await expect(page.getByRole('region', { name: TABLE_PHASES[8].label })).toBeVisible();
      await expectHeaderPhase(canvasElement, 8);
    }, WAIT);
    /* An observer reads how many are ready, and is offered no phase action, not even greyed. */
    await expect(page.getByText('5 of 6 ready', { exact: true })).toBeVisible();
    /* The Phase panel tells an observer where the table stands rather than giving them the phase's instructions. */
    await expect(
      within(panelNamed(page, 'Phase')!).getByText(`The table is in ${TABLE_PHASES[8].label}.`)
    ).toBeVisible();
    await expect(page.queryByRole('group', { name: 'Phase navigation' })).toBeNull();
    for (const name of ['Next phase', 'More phase actions', 'Ready']) {
      await expect(page.queryByRole('button', { name })).toBeNull();
    }
  },
});

export const FactionPhase = meta.story({
  beforeEach: install(() => productTransport('seat-2', factionPhaseSnapshot(false))),
  play: async ({ canvasElement }) => {
    const { page, waitForPhase } = phaseControls(canvasElement);
    await waitForPhase(() => expect(page.getByRole('button', { name: /^Controls/ })).toBeVisible());
    await openTab(page, 'Phase');
    await waitForPhase(() => expect(page.getByRole('region', { name: 'Guild negotiations' })).toBeInTheDocument());
    const phaseHelp = within(panelNamed(page, 'Phase')!).getByRole('img', { name: 'Help' });
    /* The kit's HelpMark story owns timed tooltip display, since a slow frame here can outlast it; this page checks that the panel's (?) carries the phase's description and its instructions. */
    await expect(phaseHelp).toHaveAccessibleDescription(
      'Guild negotiations, instructions and actions. Agree any shipment deals before bidding opens. Previous moves the tracker back. Pieces and storm stay put.'
    );
    const header = canvasElement.ownerDocument.querySelector('.seated-header') as HTMLElement;
    await expect(within(header).getByText('Guild negotiations')).toBeVisible();
    await expect(header.querySelector('use')).toHaveAttribute('href', '/vector/icon/fate.svg#root');
    await expect(page.queryByRole('button', { name: /^Ready$/ })).toBeNull();
    await expect(page.getByRole('button', { name: 'Next phase' })).toBeEnabled();
  },
});

export const MentatReadiness = meta.story({
  beforeEach: install(() =>
    productTransport('seat-2', {
      ...initialSnapshot(),
      phase: 8,
      controls: {
        ...initialSnapshot().controls!,
        seats: SIX.map((player) => player.seat),
        ready: ['seat-1', 'seat-3', 'seat-4', 'seat-5', 'seat-6'],
      },
    })
  ),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await waitFor(() => expect(page.getByRole('button', { name: /^Ready$/ })).toBeVisible(), { timeout: 30_000 });
    /* Readiness is a phase control: it sits in the header's phase navigation, not on a tab. */
    const navigation = page.getByRole('group', { name: 'Phase navigation' });
    await expect(within(navigation).getByRole('button', { name: /^Ready$/ })).toBeVisible();
    await expect(within(navigation).getByRole('button', { name: /^Ready$/ })).toHaveAccessibleDescription(
      '5 of 6 ready'
    );
    await expect(navigation.closest('header')).not.toBeNull();
    await expect(page.getByRole('button', { name: 'Next phase' })).toBeDisabled();
    await userEvent.click(page.getByRole('button', { name: /^Ready$/ }));
    const command = lastCommand();
    await expect(command?.action).toEqual({ kind: 'ready', ready: true });
    session.transport.deliver(
      session.transport.view(
        {
          ...initialSnapshot(),
          phase: 8,
          revision: 1,
          controls: {
            ...initialSnapshot().controls!,
            seats: SIX.map((player) => player.seat),
            ready: SIX.map((player) => player.seat),
          },
        },
        command?.commandId
      )
    );
    await waitFor(() => expect(page.getByRole('button', { name: 'Next phase' })).toBeEnabled());
    /* Pressed, the same toggle withdraws readiness. */
    const withdraw = page.getByRole('button', { name: /^Ready$/, pressed: true });
    await expect(withdraw).toBeEnabled();
    await expect(withdraw).toHaveAccessibleDescription('6 of 6 ready');
    await expect(session.transport.messages.filter((message) => message.type === 'command')).toHaveLength(1);
    await userEvent.click(withdraw);
    await expect(lastCommand()?.action).toEqual({
      kind: 'ready',
      ready: false,
    });
  },
});

export const Cooldown = meta.story({
  beforeEach: install(() => productTransport('seat-2')),
  play: async ({ canvasElement }) => {
    const { page, waitForPhase, openPrevious } = phaseControls(canvasElement);
    await waitForPhase(() => expect(page.getByRole('button', { name: 'Next phase' })).toBeEnabled());
    /* The menu is already open when the cooldown arrives. */
    const previous = await openPrevious();
    const runtime = session.runtime;
    const monotonicNow = runtime.monotonicNow;
    let monotonicTime = monotonicNow();
    /* The session clock holds the cooldown while both controls commit, even when a frame stalls. */
    runtime.monotonicNow = () => monotonicTime;
    try {
      session.transport.deliver({
        ...session.transport.view({
          ...initialSnapshot(),
          phase: 1,
          revision: 1,
          controls: {
            ...initialSnapshot().controls!,
            phaseChangedAt: STORYBOOK_NOW - 3_600_000,
          },
        }),
        phaseCooldownMs: PHASE_CHANGE_COOLDOWN_MS,
      });
      await waitFor(() => expect(page.getByRole('button', { name: 'Next phase' })).toBeDisabled());
      /* The open menu's item re-renders on its own commit, which can land a frame after the button's. */
      await waitFor(() => expect(previous).toBeDisabled());
      const toolbar = canvasElement.ownerDocument.querySelector('.seated-toolbar');
      /* Phase navigation keeps its place at the end of the toolbar, just before the table view toggle and the settings gear. */
      await expect(toolbar?.lastElementChild).toHaveClass('seated-toolbar__settings');
      const view = toolbar?.lastElementChild?.previousElementSibling;
      await expect(view).toHaveAttribute('aria-label', 'Table view');
      await expect(view?.previousElementSibling).toHaveAttribute('aria-label', 'Phase navigation');
      const remainingCooldownMs = 20;
      session.transport.deliver({
        ...session.transport.view({
          ...initialSnapshot(),
          phase: 1,
          revision: 2,
          controls: {
            ...initialSnapshot().controls!,
            phaseChangedAt: STORYBOOK_NOW + 3_600_000,
          },
        }),
        phaseCooldownMs: remainingCooldownMs,
      });
      monotonicTime += remainingCooldownMs;
      await waitFor(() => expect(page.getByRole('button', { name: 'Next phase' })).toBeEnabled());
      await waitFor(() => expect(previous).toBeEnabled());
    } finally {
      runtime.monotonicNow = monotonicNow;
    }
  },
});

/* An observer replaying a finished game sees no phase controls; the game continued meanwhile, and Return to live shows the live phase. */
export const PlaybackKeepsLivePhaseSeparate = meta.story({
  beforeEach: install(() => productTransport(SPECTATOR_SEAT, finishedSnapshot(SPECTATOR_SEAT))),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await page.findByText(/Declared by/, {}, { timeout: 30_000 });
    await openTab(page, 'Replay');
    await userEvent.click(await page.findByRole('button', { name: 'Replay from start' }));
    await expect(session.transport.messages).toContainEqual({ type: 'history', step: 0 });
    session.transport.deliver({ type: 'history', step: 0, lastStep: 1, snapshot: initialSnapshot() });
    await waitFor(async () => {
      await expect(page.getByRole('button', { name: 'Return to live' })).toBeVisible();
      await expect(page.queryByRole('group', { name: 'Phase navigation' })).toBeNull();
    });

    await openTab(page, 'Phase');
    /* The live table an observer receives holds no seat's hand or reserve. */
    const { hand: _hand, handOrder: _order, spiceReserve: _bank, ...live } = initialSnapshot();
    session.transport.deliver(session.transport.view({ ...live, phase: 6, revision: 100 }));
    await expect(page.getByRole('region', { name: TABLE_PHASES[0].label })).toBeVisible();
    await userEvent.click(page.getByRole('button', { name: 'Return to live' }));
    await waitFor(() => expectHeaderPhase(canvasElement, 6), { timeout: 30_000 });
    await expect(page.queryByRole('button', { name: 'Return to live' })).toBeNull();
    await expect(session.transport.messages.some((message) => message.type === 'command')).toBe(false);
  },
});

/** A table that agreed on a six-turn game, in its fourth turn: the wheel shows six sectors and the Settings tab its last turn. */
export const ShortGame = meta.story({
  beforeEach: install(() =>
    productTransport('seat-2', {
      ...playingSnapshot(),
      phase: 3 * (playingSnapshot().phases?.length ?? 9),
      lastTurn: 6,
    })
  ),
  play: async ({ canvasElement }) => {
    const page = await openPanel(canvasElement, 'Settings');
    await expect(page.findByRole('textbox', { name: 'Last turn' }, WAIT)).resolves.toHaveValue('6');
  },
});
