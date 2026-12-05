/* @vitest-environment jsdom */

import { boardCaptureSchema } from '@shared/play/capture';
import { STANDARD_PHASES } from '@shared/play/phases';
import { serverMessageSchema } from '@shared/play/protocol';
import { describe, expect, test, vi } from 'vite-plus/test';

import { journeySteps, journeyViewers, stepCode } from './journey.stories.fixture';
import { SandboxTable, sandboxSteps } from './sandbox.stories.fixture';

/* The fixture reaches the Storybook database module, whose application client needs a Convex address a unit run does not have. */
vi.mock('@db/core', () => ({ db: {} }));

describe('The Play sandbox', () => {
  test('starts from every step of setup and play, and only those', () => {
    const stages = journeySteps().map((step) => step.views['seat-1']!.snapshot.stage);
    expect(sandboxSteps()).toEqual(
      stages.flatMap((stage, index) => (stage === 'setup' || stage === 'play' ? [index] : []))
    );
  });

  /* The sweep builds a table on SQLite for each of the recording's fifty steps, so it runs longer than one table does. */
  test('every starting table shows each viewer a view the page accepts', { timeout: 20_000 }, () => {
    /* Every frame carries the same board; checking it once keeps the run to the views themselves. */
    const first = new SandboxTable({ start: sandboxSteps()[0]!, seat: 'seat-1' });
    const { board } = first;
    first.dispose();
    expect(boardCaptureSchema.safeParse(board).error?.issues ?? []).toEqual([]);
    for (const start of sandboxSteps()) {
      const table = new SandboxTable({ start, seat: 'seat-1' });
      for (const seat of journeyViewers()) {
        const frame = table.frame(seat);
        expect(frame.snapshot.board).toBe(board);
        const parsed = serverMessageSchema.safeParse({ ...frame, snapshot: { ...frame.snapshot, board: undefined } });
        expect(parsed.error?.issues ?? [], `${stepCode(start)} as ${seat}`).toEqual([]);
      }
      table.dispose();
    }
  });

  /*
   * The sandbox runs the game's session with no faction captures, so it composes the standard turn. A recorded step that
   * held another turn (a product fixture faction that declares a phase in the turn) would show the wrong phase and turn.
   */
  test('the recording plays the standard turn the sandbox composes', () => {
    const lists = journeySteps().flatMap((step, index) =>
      Object.values(step.views).map((view) => ({ step: stepCode(index), phases: view!.snapshot.phases }))
    );
    expect(lists.length).toBeGreaterThan(0);
    for (const { step, phases } of lists) {
      expect([undefined, STANDARD_PHASES], step).toContainEqual(phases);
    }
  });

  test('a step before setup starts at the first table the recording kept', () => {
    const table = new SandboxTable({ start: 0, seat: 'seat-1' });
    expect(table.start).toBe(sandboxSteps()[0]);
    table.dispose();
  });

  test('the table changes on a phase command and tells the page, and runs a removal vote as a game does', () => {
    /* The recording ends with the winner being determined, which holds the phase, so the test starts just before. */
    const start = sandboxSteps()
      .filter((step) => !journeySteps()[step]!.views['seat-1']!.snapshot.ending)
      .at(-1)!;
    const table = new SandboxTable({ start, seat: 'seat-1' });
    const delivered: unknown[] = [];
    table.deliver = (message) => delivered.push(message);
    const revision = table.room.snapshot.revision;
    table.receive({
      type: 'command',
      commandId: 'phase',
      expectedRevision: revision,
      action: { kind: 'phase', direction: -1 },
    });
    expect(table.refusal).toBeUndefined();
    expect(table.room.snapshot.revision).toBe(revision + 1);
    expect(delivered.at(-1)).toMatchObject({ type: 'view', completedCommandId: 'phase' });
    table.receive({
      type: 'command',
      commandId: 'remove',
      expectedRevision: revision + 1,
      action: { kind: 'removal-start', seat: 'seat-2' },
    });
    expect(table.refusal).toBeUndefined();
    expect(delivered.at(-1)).toMatchObject({
      type: 'view',
      completedCommandId: 'remove',
      snapshot: { removalVotes: [expect.objectContaining({ target: expect.objectContaining({ seat: 'seat-2' }) })] },
    });
    table.dispose();
  });

  test('viewing as another seat shows that seat its own hand and spice reserve', () => {
    const table = new SandboxTable({ start: sandboxSteps().at(-1)!, seat: 'seat-1' });
    const delivered: { type: string; viewer?: { viewerSeat: string } }[] = [];
    table.deliver = (message) => delivered.push(message as (typeof delivered)[number]);
    table.viewAs('seat-3');
    expect(delivered.at(-1)?.viewer?.viewerSeat).toBe('seat-3');
    expect(table.frame().snapshot.spiceReserve?.factionId).not.toBe(
      new SandboxTable({ start: sandboxSteps().at(-1)!, seat: 'seat-1' }).frame().snapshot.spiceReserve?.factionId
    );
    table.dispose();
  });
});
