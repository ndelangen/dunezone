import { assetPublishingFaction } from '@shared/factions/fixtures/assetPublishingFaction';
import { emptyBattlePlan, fixtureBattleFaces } from '@shared/play/battle';
import type { Disclosure } from '@shared/play/battle';
import { BUG_REPORT_REQUESTED } from '@shared/play/bugReports';
import type { CardDraw } from '@shared/play/cardDraw';
import { initialSnapshot, nextSnapshot } from '@shared/play/commands';
import { factionTokenStackKey } from '@shared/play/factionToken';
import { arrakisBoardCapture } from '@shared/play/fixtures/board';
import type { LogEntry } from '@shared/play/log';
import type { TablePiece, Vector3Tuple } from '@shared/play/model';
import { PEEK_DECK_LIMIT } from '@shared/play/peeking';
import { PHASE_CHANGE_COOLDOWN_MS } from '@shared/play/phases';
import { PLAY_PROTOCOL_VERSION, tableForViewer } from '@shared/play/protocol';
import type { ActivityChange, GameSnapshot, ServerMessage, TablePing, Viewer } from '@shared/play/protocol';
import { createSpiceStack } from '@shared/play/spiceBank';
import { flipPieceInState, heldPieceFor } from '@shared/play/tableState';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vite-plus/test';

import { GameSubscription } from '@db/tabletop/GameSubscription';

import { hidden, runtime, Socket } from './gameRuntime.test.fixture';
import { TableSession } from './TableSession';

function connection(gameId: string, request: ConstructorParameters<typeof GameSubscription>[1]) {
  return new TableSession(gameId, new GameSubscription(gameId, request, runtime), runtime);
}

let disconnect: (() => void) | undefined;

beforeEach(() => {
  vi.useFakeTimers();
  Socket.instances = [];
});

afterEach(() => {
  disconnect?.();
  disconnect = undefined;
  hidden.clear();
  vi.useRealTimers();
});

function socket() {
  const current = Socket.instances.at(-1);
  if (!current) {
    throw new Error('The connection did not open a socket.');
  }
  return current;
}

const viewer: Viewer = {
  connectionId: 'connection-one',
  userId: 'user-one',
  viewerSeat: 'harkonnen',
  displayName: 'One',
  color: '#ed927c',
};

function admission() {
  return Promise.resolve({ ok: true as const, pass: 'pass.a' });
}

type ViewFrame = Extract<ServerMessage, { type: 'view' }>;

function view(frame: Partial<ViewFrame> = {}): ViewFrame {
  return { type: 'view', viewer, epoch: 'epoch-one', snapshot: initialSnapshot(), carries: [], pointers: [], ...frame };
}

function authorize(snapshot: GameSnapshot = initialSnapshot(), identity = viewer) {
  socket().deliver(view({ snapshot, viewer: identity }));
}

const noActivity = {
  carries: [],
  carryMoves: [],
  removedCarries: [],
  pointers: [],
  pointerMoves: [],
  removedPointers: [],
};

/* The update names a frame the tab never held, so it cannot apply and the tab asks for a full view. */
function deliverGap(completedCommandId?: string) {
  socket().deliver({
    type: 'update',
    epoch: 'epoch-one',
    baseSequence: 7,
    sequence: 8,
    activity: noActivity,
    ...(completedCommandId ? { completedCommandId } : {}),
  });
}

/* A tab that lost its connection keeps the last table on screen, read-only, until a fresh view. */
function expectLocked(client: TableSession) {
  expect(table(client)).toMatchObject({ reconnecting: true, canInteract: false, affordances: [] });
  expect(client.getPointers()).toEqual([]);
  expect(table(client).state.draftMove).toBeNull();
}

/* The live table the scene reads, every move included; the panels' copy may lag behind a carry. */
function table(client: TableSession) {
  const result = client.getSnapshot().table && client.getTable();
  if (!result) {
    throw new Error('The table is not authorized.');
  }
  return result;
}

function renderedPiece(client: TableSession, pieceId: string) {
  return table(client).renderedPieces.find((piece) => piece.id === pieceId);
}

function command() {
  const result = [...socket().sent].reverse().find((message) => message.type === 'command');
  if (!result) {
    throw new Error('No table command was sent.');
  }
  return result;
}

async function connected(identity = viewer) {
  const client = connection('fixture-one', admission);
  disconnect = client.connect();
  await vi.advanceTimersByTimeAsync(0);
  socket().open();
  authorize(initialSnapshot(), identity);
  return client;
}

function nudgeSnapshot(): GameSnapshot {
  return {
    ...initialSnapshot(),
    stage: 'play',
    roster: {
      seatCount: 2,
      seats: [
        { id: 'harkonnen', position: 0, faction: { id: 'harkonnen', name: 'Harkonnen', color: '#fff' } },
        { id: 'atreides', position: 1, faction: { id: 'atreides', name: 'Atreides', color: '#fff' } },
      ],
    },
    controls: {
      seats: ['harkonnen', 'atreides'],
      ready: [],
      phaseChangedAt: 0,
      additions: [],
      seatRequests: [],
      players: [
        { seat: 'harkonnen', name: 'One', avatar: null, slug: null },
        { seat: 'atreides', name: 'Two', avatar: null, slug: null },
      ],
      spectators: [],
      guests: 0,
    },
  };
}

test('a nudge is sent once and is not replayed on reconnect', async () => {
  const client = await connected();
  const snapshot = nudgeSnapshot();
  authorize(snapshot);
  expect(client.nudge('atreides')).toBe(true);
  expect(socket().sent.filter((message) => message.type === 'nudge')).toEqual([
    { type: 'nudge', requestId: expect.any(String), toSeat: 'atreides' },
  ]);
  expect(client.nudge('harkonnen')).toBe(false);
  expect(client.nudge('missing')).toBe(false);
  authorize({ ...snapshot, stage: 'finished' });
  expect(client.nudge('atreides')).toBe(false);
  authorize({
    ...snapshot,
    controls: {
      seats: ['harkonnen'],
      ready: [],
      phaseChangedAt: 0,
      additions: [],
      seatRequests: [],
      players: [],
      spectators: [],
      guests: 0,
    },
  });
  expect(client.nudge('atreides')).toBe(false);
  socket().close();
  expect(client.nudge('atreides')).toBe(false);
  await vi.advanceTimersByTimeAsync(1000);
  socket().open();
  authorize(snapshot);
  expect(socket().sent.filter((message) => message.type === 'nudge')).toEqual([]);
});

test.each(['sender', 'target', 'vacant target'] as const)(
  'nudge eligibility with a %s missing a faction or seat',
  async (missing) => {
    const client = await connected();
    const snapshot = nudgeSnapshot();
    if (missing === 'vacant target') {
      snapshot.controls!.players = snapshot.controls!.players.filter((player) => player.seat !== 'atreides');
    } else {
      const seat = missing === 'sender' ? 'harkonnen' : 'atreides';
      snapshot.roster!.seats.find((candidate) => candidate.id === seat)!.faction = null;
    }
    authorize(snapshot);
    expect(client.nudge('atreides')).toBe(missing === 'target');
    expect(socket().sent.filter((message) => message.type === 'nudge')).toHaveLength(missing === 'target' ? 1 : 0);
  }
);

test('spectators and players in recall cannot nudge', async () => {
  const client = await connected({ ...viewer, viewerSeat: 'neutral' });
  const snapshot = nudgeSnapshot();
  authorize(snapshot, { ...viewer, viewerSeat: 'neutral' });
  expect(client.nudge('atreides')).toBe(false);
  authorize({
    ...snapshot,
    revision: 1,
    review: {
      id: 'recall',
      step: 0,
      context: 'First',
      proposer: { name: 'One', seat: 'harkonnen' },
      openedAt: 1,
      threshold: 1,
      ballots: [{ name: 'One', seat: 'harkonnen', choice: 'review' }],
      startedAt: 1,
    },
  });
  expect(client.nudge('atreides')).toBe(false);
  expect(socket().sent.filter((message) => message.type === 'nudge')).toEqual([]);
});

test.each(['harkonnen', 'neutral'])(
  'delivers accepted draws once to %s, without replaying during recall',
  async (viewerSeat) => {
    const client = await connected({ ...viewer, viewerSeat });
    const draws = vi.fn();
    const stop = client.subscribeCardDraws(draws);
    const cardDraw: CardDraw = {
      epoch: 'epoch-one',
      revision: 1,
      recipient: 'harkonnen',
      count: 4,
      from: [4, 0.2, 0],
      to: [-3, 0.1, 2],
      orientation: 0,
      color: '#ed927c',
    };
    const snapshot = { ...initialSnapshot(), revision: 1 };
    const frame = view({ viewer: { ...viewer, viewerSeat }, snapshot, cardDraw });
    socket().deliver(frame);
    socket().deliver(frame);
    expect(draws).toHaveBeenCalledExactlyOnceWith(cardDraw);
    socket().deliver({ ...frame, cardDraw: { ...cardDraw, epoch: 'old' } });
    const recall = {
      id: 'recall',
      step: 0,
      context: 'First',
      proposer: { name: 'One', seat: 'seat-1' },
      openedAt: 1,
      threshold: 1,
      ballots: [{ name: 'One', seat: 'seat-1', choice: 'review' as const }],
      startedAt: 1,
    };
    socket().deliver({
      ...frame,
      snapshot: { ...snapshot, revision: 2, review: recall },
      cardDraw: { ...cardDraw, revision: 2 },
    });
    expect(draws).toHaveBeenCalledTimes(1);
    stop();
    socket().deliver({ ...frame, snapshot: { ...snapshot, revision: 3 }, cardDraw: { ...cardDraw, revision: 3 } });
    expect(draws).toHaveBeenCalledTimes(1);
  }
);

describe('hosted public controls', () => {
  test('uses the server cooldown duration despite clock skew and refreshes when it expires', async () => {
    const client = await connected();
    const snapshot = {
      ...initialSnapshot(),
      phase: 1,
      controls: {
        seats: [],
        ready: [],
        additions: [],
        seatRequests: [],
        players: [],
        spectators: [],
        guests: 0,
        phaseChangedAt: 1,
      },
    };
    socket().deliver(view({ snapshot, phaseCooldownMs: PHASE_CHANGE_COOLDOWN_MS }));
    expect(table(client).phaseCooling).toBe(true);
    vi.setSystemTime(Date.now() - 3_600_000);
    await vi.advanceTimersByTimeAsync(PHASE_CHANGE_COOLDOWN_MS - 1);
    expect(table(client).phaseCooling).toBe(true);
    await vi.advanceTimersByTimeAsync(1);
    expect(table(client).phaseCooling).toBe(false);
  });

  test('sends one catalogue read at a time and only the latest selection once the read in flight answers', async () => {
    const client = await connected();
    const sentReads = () =>
      socket().sent.flatMap((message) => (message.type === 'catalogue' ? [message.requestId] : []));
    const first = client.catalogue({ type: 'deck', slug: 'first' });
    client.catalogue({ type: 'deck', slug: 'skipped' });
    const current = client.catalogue({ type: 'token-disc', slug: 'current' });
    expect(sentReads()).toEqual([first]);
    socket().deliver({ type: 'catalogue', requestId: first, contents: null, error: 'Obsolete response' });
    expect(sentReads()).toEqual([first, current]);
    expect(client.getSnapshot().catalogue?.error).toBeUndefined();
    const contents = {
      assetId: 'current',
      name: 'Current token',
      type: 'token-disc' as const,
      members: [],
      definitions: [],
      pieces: [initialSnapshot().table.pieces[0]],
    };
    socket().deliver({ type: 'catalogue', requestId: current, contents });
    expect(client.getSnapshot().catalogue).toMatchObject({ requestId: current, contents });
  });
  test('keeps the capture occupied when a view changes the current seat and faction', async () => {
    const client = await connected();
    const sentReads = () =>
      socket().sent.flatMap((message) => (message.type === 'catalogue' ? [message.requestId] : []));
    const first = client.catalogue({ type: 'deck', slug: 'first' });
    const next = client.catalogue({ type: 'deck', slug: 'next' });
    authorize(
      { ...initialSnapshot(), spiceReserve: { factionId: 'atreides', balance: 20 } },
      { ...viewer, viewerSeat: 'atreides' }
    );
    expect(sentReads()).toEqual([first]);
    client.command({ kind: 'spawn-request', type: 'deck', slug: 'another' });
    expect(socket().sent.filter((message) => message.type === 'command')).toHaveLength(0);
    socket().deliver({ type: 'catalogue', requestId: first, contents: null });
    expect(sentReads()).toEqual([first, next]);
    socket().close();
    await vi.advanceTimersByTimeAsync(1000);
    socket().open();
    authorize();
    /* The read the drop cut off goes again, and a newer selection waits behind it as usual. */
    expect(sentReads()).toEqual([next]);
    const fresh = client.catalogue({ type: 'deck', slug: 'fresh' });
    expect(sentReads()).toEqual([next]);
    socket().deliver({ type: 'catalogue', requestId: next, contents: null });
    expect(sentReads()).toEqual([next, fresh]);
  });
  test('stops the locked table clock when the connection drops, not at the last update', async () => {
    const client = await connected();
    await vi.advanceTimersByTimeAsync(27_000);
    const dropped = Date.now();
    socket().close();
    expectLocked(client);
    expect(table(client).serverNow()).toBe(dropped);
    await vi.advanceTimersByTimeAsync(5000);
    expect(table(client).serverNow()).toBe(dropped);
  });
  test('keeps both public log pages through seat and faction changes and resets them on disconnect', async () => {
    const client = await connected();
    for (const tab of ['game', 'audit'] as const) {
      client.readLogHistory(tab, 20);
      socket().deliver({ type: 'log-history', tab, before: 20, entries: [], more: true });
    }
    const pages = client.getSnapshot().logHistory;
    for (const identity of [viewer, { ...viewer, viewerSeat: 'atreides' }]) {
      authorize({ ...initialSnapshot(), spiceReserve: { factionId: 'atreides', balance: 20 } }, identity);
      expect(client.getSnapshot().logHistory).toEqual(pages);
      for (const tab of ['game', 'audit'] as const) {
        client.readLogHistory(tab);
        expect(socket().sent.at(-1)).toEqual({ type: 'log-history', tab, before: 20 });
      }
    }
    socket().close();
    expect(client.getSnapshot().logHistory).toEqual({});
    await vi.advanceTimersByTimeAsync(1000);
    socket().open();
    authorize();
    for (const tab of ['game', 'audit'] as const) {
      client.readLogHistory(tab);
      expect(socket().sent.at(-1)).toEqual({ type: 'log-history', tab, before: Number.MAX_SAFE_INTEGER });
    }
  });
  test('a changed table reads the log page again at once, and a burst of changes once more at its end', async () => {
    const client = await connected();
    const reads = () => socket().sent.filter((message) => message.type === 'log-history').length;
    client.refreshLogHistory('game');
    expect(reads()).toBe(1);
    client.refreshLogHistory('game');
    client.refreshLogHistory('game');
    expect(reads()).toBe(1);
    vi.advanceTimersByTime(500);
    expect(reads()).toBe(2);
    vi.advanceTimersByTime(1000);
    expect(reads()).toBe(2);
    client.refreshLogHistory('game');
    expect(reads()).toBe(3);
    /* A read still waiting is dropped with the panel that asked for it. */
    const stop = client.refreshLogHistory('game');
    stop();
    vi.advanceTimersByTime(1000);
    expect(reads()).toBe(3);
    /* Each tab keeps its own wait. */
    client.refreshLogHistory('audit');
    expect(reads()).toBe(4);
  });
  test('a log page read again with nothing new leaves the panels as they are', async () => {
    const client = await connected();
    const entry = { sequence: 1, class: 'phase' as const, text: 'Storm began.', context: 'Turn 1', at: 1 };
    const page = (entries: (typeof entry)[]) =>
      socket().deliver({ type: 'log-history', tab: 'game', before: Number.MAX_SAFE_INTEGER, entries, more: false });
    client.readLogHistory('game');
    page([entry]);
    const shown = client.getSnapshot();
    const panelListener = vi.fn();
    client.subscribe(panelListener);

    client.readLogHistory('game');
    page([{ ...entry }]);
    expect(client.getSnapshot()).toBe(shown);
    expect(panelListener).not.toHaveBeenCalled();

    client.readLogHistory('game');
    page([{ ...entry, sequence: 2, text: 'Spice blew.' }, entry]);
    expect(client.getSnapshot().logHistory.game?.entries).toHaveLength(2);
    expect(panelListener).toHaveBeenCalledTimes(1);
  });
  test("tells each bug report another player requests once, from the Game log's announced newest row", async () => {
    const client = await connected();
    const heard = vi.fn();
    client.subscribeBugReports(heard);
    const row = ({ sequence, name, requestId }: { sequence: number; name: string; requestId: string }) => ({
      sequence,
      class: 'bug-report' as const,
      text: `${name}${BUG_REPORT_REQUESTED} Report ${requestId}.`,
      context: 'Turn 1',
      at: Number.MAX_SAFE_INTEGER,
    });
    const announce = (entries: LogEntry[]) =>
      socket().deliver({ type: 'log-history', tab: 'game', before: Number.MAX_SAFE_INTEGER, entries, more: false });
    announce([{ ...row({ sequence: 3, name: 'Ann', requestId: 'a' }), faction: 'atreides' }]);
    announce([row({ sequence: 3, name: 'Ann', requestId: 'a' })]);
    expect(heard.mock.calls).toEqual([[{ requester: 'Ann', faction: 'atreides' }]]);
    /* The viewer's own report, even under another player's name, a published one and one older than the page tell nobody. */
    client.claimBugReport('own');
    announce([row({ sequence: 4, name: 'Ann', requestId: 'own' })]);
    announce([
      {
        ...row({ sequence: 5, name: 'Ann', requestId: 'a' }),
        text: 'Bug report a published the full game state: https://github.com/ndelangen/dunezone/issues/1',
      },
    ]);
    announce([{ ...row({ sequence: 6, name: 'Bo', requestId: 'b' }), at: 0 }]);
    expect(heard).toHaveBeenCalledTimes(1);
    announce([row({ sequence: 7, name: 'Ann', requestId: 'c' })]);
    expect(heard).toHaveBeenLastCalledWith({ requester: 'Ann', faction: null });
  });
  test('holds a bug report heard before the notices listen until they do', async () => {
    const client = await connected();
    socket().deliver({
      type: 'log-history',
      tab: 'game',
      before: Number.MAX_SAFE_INTEGER,
      entries: [
        {
          sequence: 2,
          class: 'bug-report',
          text: `Bo${BUG_REPORT_REQUESTED} Report b.`,
          context: 'Turn 1',
          at: Number.MAX_SAFE_INTEGER,
        },
      ],
      more: false,
    });
    const heard = vi.fn();
    client.subscribeBugReports(heard);
    client.subscribeBugReports(vi.fn());
    expect(heard.mock.calls).toEqual([[{ requester: 'Bo', faction: null }]]);
  });
  test('a deletion that can no longer be restored loses its Restore on the page read again', async () => {
    const client = await connected();
    const deletion = { sequence: 1, class: 'deletion' as const, text: 'Ann deleted Lasgun card.', context: '', at: 1 };
    const page = (entries: LogEntry[]) =>
      socket().deliver({ type: 'log-history', tab: 'game', before: 20, entries, more: false });
    client.readLogHistory('game', 20);
    page([{ ...deletion, restore: '7' }]);
    client.readLogHistory('game', 20);
    page([deletion]);
    expect(client.getSnapshot().logHistory.game?.entries[0]?.restore).toBeUndefined();
  });
  test('releases the capture on a completion the tab could not apply', async () => {
    const client = await connected();
    const sentReads = () =>
      socket().sent.flatMap((message) => (message.type === 'catalogue' ? [message.requestId] : []));
    client.command({ kind: 'spawn-request', type: 'deck', slug: 'ready' });
    const request = socket().sent.find((message) => message.type === 'command');
    const next = client.catalogue({ type: 'deck', slug: 'next' });
    deliverGap(request!.commandId);
    /* The completion frees the slot even though the delta did not apply, so the read goes out before the resync. */
    expect(sentReads()).toEqual([next]);
    expect(socket().sent.some((message) => message.type === 'sync')).toBe(true);
    socket().deliver(view({ sequence: 9 }));
    expect(sentReads()).toEqual([next]);
  });
  test('refuses a second spawn request locally while the first is still capturing', async () => {
    const client = await connected();
    client.command({ kind: 'spawn-request', type: 'deck', slug: 'first' });
    client.command({ kind: 'spawn-request', type: 'deck', slug: 'second' });
    const requests = socket().sent.filter((message) => message.type === 'command');
    expect(requests).toHaveLength(1);
    expect(client.getSnapshot().error).toBe('A catalogue request is already in flight.');
    const next = client.catalogue({ type: 'deck', slug: 'next' });
    socket().deliver({ type: 'rejected', requestId: 'unrelated', message: 'Unrelated.' });
    expect(socket().sent.filter((message) => message.type === 'catalogue')).toHaveLength(0);
    socket().deliver(view({ sequence: 2, completedCommandId: requests[0]!.commandId }));
    expect(
      socket()
        .sent.filter((message) => message.type === 'catalogue')
        .map((message) => message.requestId)
    ).toEqual([next]);
  });
  test('shows a refused catalogue read in the picker instead of waiting for a reply that never comes', async () => {
    const client = await connected();
    const refused = client.catalogue({ type: 'deck', slug: 'second' });
    socket().deliver({ type: 'rejected', requestId: refused, message: 'A catalogue request is already in flight.' });
    expect(client.getSnapshot().catalogue).toMatchObject({
      requestId: refused,
      contents: null,
      error: 'A catalogue request is already in flight.',
    });
    socket().deliver({ type: 'rejected', requestId: 'unrelated', message: 'Unrelated.' });
    expect(client.getSnapshot().catalogue?.requestId).toBe(refused);
  });

  test('refreshes an expired cooldown when a suspended tab misses the deadline', async () => {
    const client = await connected();
    socket().deliver(view({ phaseCooldownMs: PHASE_CHANGE_COOLDOWN_MS }));
    expect(table(client).phaseCooling).toBe(true);
    const delayedClock = vi
      .spyOn(performance, 'now')
      .mockReturnValue(performance.now() + PHASE_CHANGE_COOLDOWN_MS + 4000);
    try {
      await vi.advanceTimersByTimeAsync(1000);
      expect(table(client).phaseCooling).toBe(false);
    } finally {
      delayedClock.mockRestore();
    }
  });
});

async function grantedWholeCarry() {
  const client = await connected();
  const snapshot = table(client).snapshot;
  const source = snapshot.table.pieces.find((piece) => piece.id === 'harkonnen-force-stack');
  if (!source) {
    throw new Error('Missing troop fixture.');
  }
  client.beginGesture(source.id, 'whole');
  const begin = socket().sent.find((message) => message.type === 'begin');
  const draft = table(client).state.draftMove;
  if (!begin || !draft) {
    throw new Error('The carry did not start.');
  }
  socket().deliver({ type: 'carry', carryId: begin.carryId, draft });
  const carried = view({
    snapshot,
    sequence: 1,
    carries: [
      {
        ...viewer,
        id: begin.carryId,
        held: source,
        withdrawnCounts: { [source.id]: source.items.length },
        reservedIds: [source.id],
        expiresAt: Date.now() + 8000,
      },
    ],
  });
  return { client, source, carried };
}

const dropPosition: [number, number, number] = [0.5, 0.38, 0.5];

/* Every drop any socket sent, so a drop that went out on a closed socket still counts. */
function sentDrops() {
  return Socket.instances
    .flatMap((instance) => instance.sent)
    .flatMap((message) => (message.type === 'drop' ? [message] : []));
}

/* The drop's completion arrives on an update the tab cannot apply, and the fresh view saves the stack where it landed. */
function dropThroughResync(client: TableSession, sourceId: string) {
  const rendered = () => table(client).renderedPieces.find((piece) => piece.id === sourceId)?.position;
  const saved = table(client).snapshot;
  client.finishGesture(dropPosition);
  const drop = socket().sent.find((message) => message.type === 'drop');
  if (!drop) {
    throw new Error('The drop was not sent.');
  }
  deliverGap(drop.commandId);
  const duringResync = rendered();
  const pieces = saved.table.pieces.map((piece) =>
    piece.id === sourceId ? { ...piece, position: dropPosition } : piece
  );
  const committed = { ...saved, revision: saved.revision + 1, table: { ...saved.table, pieces } };
  socket().deliver(view({ snapshot: committed, sequence: 9 }));
  return { duringResync, afterView: rendered(), draftMove: table(client).state.draftMove };
}

describe('hosted table admission', () => {
  test('sends hand positions only on movement or leave', async () => {
    const client = await connected();
    const pointers = () => socket().sent.filter((message) => message.type === 'pointer');
    client.publishPointer(null);
    client.publishPointer([1, 0.38, 1]);
    await vi.advanceTimersByTimeAsync(50);
    client.publishPointer([1, 0.38, 1]);
    await vi.advanceTimersByTimeAsync(5000);
    expect(pointers().map((message) => message.position)).toEqual([[1, 0.38, 1]]);

    client.publishPointer([2, 0.38, 1]);
    await vi.advanceTimersByTimeAsync(50);
    client.publishPointer(null);
    client.publishPointer(null);
    await vi.advanceTimersByTimeAsync(5000);
    expect(pointers().map((message) => message.position)).toEqual([[1, 0.38, 1], [2, 0.38, 1], null]);
  });

  test('clears cursor positions outside the table bounds before sending them', async () => {
    const client = await connected();
    client.publishPointer([1, 0.38, 1]);
    await vi.advanceTimersByTimeAsync(50);
    client.publishPointer([-31, 0.38, 1]);
    await vi.advanceTimersByTimeAsync(50);
    expect(socket().sent.at(-1)).toMatchObject({ type: 'pointer', position: null });
  });

  test('keeps game data and commands unavailable until the server authorizes the connection', async () => {
    const client = connection('fixture-one', async () => ({
      ok: true,
      pass: 'pass.a',
    }));
    expect(client.getSnapshot().table).toBeNull();
    disconnect = client.connect();
    await vi.advanceTimersByTimeAsync(0);
    expect(socket().gameId).toBe('fixture-one');
    socket().open();
    expect(socket().sent).toEqual([{ type: 'admit', protocol: PLAY_PROTOCOL_VERSION, pass: 'pass.a' }]);
    client.moveStormBy(1);
    client.beginGesture('harkonnen-force-stack', 'whole');
    client.publishPointer([0, 0, 0]);
    await vi.advanceTimersByTimeAsync(1000);
    expect(socket().sent).toHaveLength(1);
    expect(client.getSnapshot().status).toBe('connecting');
    expect(client.getSnapshot().table).toBeNull();
    authorize();
    await vi.advanceTimersByTimeAsync(1000);
    expect(socket().sent).toHaveLength(1);
  });

  test('uses only the server viewer and suspends data and all actions until a fresh view', async () => {
    const client = await connected();
    expect(client.getSnapshot().table?.state.viewerSeat).toBe('harkonnen');
    client.beginGesture('harkonnen-force-stack', 'whole');
    client.publishPointer([0, 0.38, 0]);
    socket().deliver({ type: 'admission', status: 'suspended' });
    const messages = socket().sent.length;
    expectLocked(client);
    client.moveStormBy(1);
    client.updateGesture([1, 0.38, 1]);
    client.rotateSelected(1);
    client.finishGesture([1, 0.38, 1]);
    client.publishPointer([2, 0.38, 2]);
    await vi.advanceTimersByTimeAsync(1000);
    expect(socket().sent).toHaveLength(messages);
    authorize();
    expect(client.getSnapshot().status).toBe('authorized');
    expect(client.getSnapshot().table?.state.draftMove).toBeNull();
    client.moveStormBy(1);
    expect(socket().sent.at(-1)).toMatchObject({ type: 'command', action: { kind: 'storm', direction: 1 } });
  });

  test('the locked table keeps one frozen clock and does not outlive the route', async () => {
    const client = await connected();
    socket().deliver({ type: 'admission', status: 'suspended' });
    const clock = table(client).serverNow;
    const before = client.getTable();
    client.setHoveredPiece('harkonnen-force-stack');
    expect(client.getTable()).not.toBe(before);
    expect(table(client).serverNow).toBe(clock);
    disconnect?.();
    disconnect = undefined;
    expect(client.getSnapshot().table).toBeNull();
  });

  test('a definitive denial cannot be undone by a later view and never reconnects itself', async () => {
    const client = await connected();
    socket().deliver({ type: 'admission', status: 'denied' });
    authorize();
    socket().close(4401);
    await vi.advanceTimersByTimeAsync(30_000);
    expect(client.getSnapshot().status).toBe('denied');
    expect(client.getSnapshot().table).toBeNull();
    expect(Socket.instances).toHaveLength(1);
  });

  test('an observer receives the table without publishing activity or commands', async () => {
    const client = await connected({ ...viewer, viewerSeat: 'neutral' });
    client.selectPiece('harkonnen-force-stack');
    client.beginGesture('harkonnen-force-stack', 'whole');
    client.moveStormBy(1);
    client.flipSelected('treachery-deck');
    client.publishPointer([0, 0.38, 0]);
    await vi.advanceTimersByTimeAsync(1000);
    expect(client.getSnapshot().table?.state.viewerSeat).toBe('neutral');
    expect(socket().sent).toEqual([{ type: 'admit', protocol: PLAY_PROTOCOL_VERSION, pass: 'pass.a' }]);
  });

  test('server time runs on from the freshest frame, whatever the wall clock or a late frame says', async () => {
    const serverNow = 1_800_000_000_000;
    const client = connection('fixture-one', admission);
    disconnect = client.connect();
    await vi.advanceTimersByTimeAsync(0);
    socket().open();
    socket().deliver(view({ sequence: 1 }), serverNow);
    vi.setSystemTime(Date.now() - 3_600_000);
    await vi.advanceTimersByTimeAsync(10_000);
    socket().deliver(
      { type: 'update', epoch: 'epoch-one', baseSequence: 1, sequence: 2, activity: noActivity },
      serverNow + 10_000
    );
    expect(table(client).serverNow()).toBe(serverNow + 10_000);
    await vi.advanceTimersByTimeAsync(2000);
    socket().deliver(
      { type: 'update', epoch: 'epoch-one', baseSequence: 2, sequence: 3, activity: noActivity },
      serverNow + 10_000
    );
    expect(table(client).serverNow()).toBe(serverNow + 12_000);
  });

  test('retries a failed admission request without opening an unauthorized socket', async () => {
    const issue = vi.fn(admission).mockRejectedValueOnce(new Error('Network unavailable.'));
    const client = connection('fixture-one', issue);
    disconnect = client.connect();
    await vi.advanceTimersByTimeAsync(0);
    expect(client.getSnapshot().status).toBe('suspended');
    expect(Socket.instances).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1000);
    expect(issue).toHaveBeenCalledTimes(2);
    expect(client.getSnapshot().table).toBeNull();
    socket().open();
    authorize();
    expect(client.getSnapshot().status).toBe('authorized');
  });

  test.each([
    { ok: false, reason: 'not_authorized' },
    { ok: false, reason: 'unavailable' },
    { ok: false, reason: 'rate_limited', retryAfterMs: 2000 },
  ] as const)('preserves the retry policy for a refused admission: $reason', async (response) => {
    const { reason } = response;
    const retryDelay = reason === 'rate_limited' ? response.retryAfterMs : 1000;
    const issue = vi.fn(async () => response);
    const client = connection('fixture-one', issue);
    disconnect = client.connect();
    await vi.advanceTimersByTimeAsync(0);
    expect(client.getSnapshot().status).toBe(reason === 'not_authorized' ? 'denied' : 'suspended');
    await vi.advanceTimersByTimeAsync(retryDelay - 1);
    expect(issue).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(issue).toHaveBeenCalledTimes(reason === 'not_authorized' ? 1 : 2);
    expect(Socket.instances).toHaveLength(0);
  });

  test('each reconnect asks for admission again and ignores the previous socket', async () => {
    let issued = 0;
    const issue = vi.fn(async () => ({
      ok: true as const,
      pass: `pass.${++issued}`,
    }));
    const client = connection('fixture-one', issue);
    disconnect = client.connect();
    await vi.advanceTimersByTimeAsync(0);
    socket().open();
    authorize();
    const old = socket();
    old.close(1006);
    await vi.advanceTimersByTimeAsync(1000);
    socket().open();
    old.deliver(view({ epoch: 'old' }));
    expectLocked(client);
    expect(issue).toHaveBeenCalledTimes(2);
    expect(socket().sent).toEqual([
      { type: 'admit', protocol: PLAY_PROTOCOL_VERSION, pass: 'pass.2', replaces: 'connection-one' },
    ]);
    authorize(initialSnapshot(), { ...viewer, connectionId: 'connection-two' });
    expect(table(client).viewer.connectionId).toBe('connection-two');
  });

  test('retiring the route fences an unresolved admission request and every reconnect timer', async () => {
    let resolveAdmission: (value: Awaited<ReturnType<typeof admission>>) => void = () => {};
    const client = connection(
      'fixture-one',
      () =>
        new Promise((resolve) => {
          resolveAdmission = resolve;
        })
    );
    disconnect = client.connect();
    disconnect();
    resolveAdmission(await admission());
    await vi.advanceTimersByTimeAsync(30_000);
    expect(Socket.instances).toHaveLength(0);
    expect(client.getSnapshot().table).toBeNull();
  });

  test('a retired admission attempt cannot cancel the timeout of the next route connection', async () => {
    let resolveFirst: (value: Awaited<ReturnType<typeof admission>>) => void = () => {};
    const issue = vi
      .fn<typeof admission>(() => new Promise(() => {}))
      .mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveFirst = resolve;
          })
      );
    const client = connection('fixture-one', issue);
    disconnect = client.connect();
    disconnect();
    disconnect = client.connect();
    resolveFirst(await admission());
    await vi.advanceTimersByTimeAsync(0);
    expect(client.getSnapshot().status).toBe('connecting');
    await vi.advanceTimersByTimeAsync(3000);
    expect(client.getSnapshot().status).toBe('suspended');
    expect(Socket.instances).toHaveLength(0);
  });

  test.each([4401, 4408, 4413])(
    'handles server close %s without treating the transport as authorization',
    async (code) => {
      const client = await connected();
      socket().close(code);
      const assertTable = () => (code === 4401 ? expect(client.getSnapshot().table).toBeNull() : expectLocked(client));
      assertTable();
      await vi.advanceTimersByTimeAsync(code === 4413 ? 4999 : 999);
      expect(Socket.instances).toHaveLength(1);
      await vi.advanceTimersByTimeAsync(1);
      expect(Socket.instances).toHaveLength(code === 4401 ? 1 : 2);
      assertTable();
    }
  );

  test('closes an unanswered pending socket at the admission deadline', async () => {
    const client = connection('fixture-one', admission);
    disconnect = client.connect();
    await vi.advanceTimersByTimeAsync(0);
    socket().open();
    await vi.advanceTimersByTimeAsync(4999);
    expect(socket().readyState).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(socket().readyState).toBe(3);
    expect(client.getSnapshot().status).toBe('suspended');
  });

  test('malformed updates discard the table and require a refreshed client', async () => {
    const client = await connected();
    socket().onmessage?.({ data: '{"type":"view"}' });
    expect(client.getSnapshot().status).toBe('denied');
    expect(client.getSnapshot().table).toBeNull();
    await vi.advanceTimersByTimeAsync(30_000);
    expect(Socket.instances).toHaveLength(1);
  });
});

describe('hosted table interaction', () => {
  test('a finished game keeps its table as it is: nothing picks up, selects or changes a piece, and Continue playing still goes', async () => {
    const client = await connected();
    const piece = initialSnapshot().table.pieces[0];
    socket().deliver(
      view({
        snapshot: {
          ...initialSnapshot(),
          stage: 'finished',
          result: { kind: 'none', factionIds: [], by: { seat: 'harkonnen', name: 'One' }, declaredAt: 1 },
        },
      })
    );
    const sent = socket().sent.length;
    client.selectPiece(piece.id);
    client.setHoveredPiece(piece.id);
    client.beginGesture(piece.id, 'whole');
    client.flipSelected(piece.id);
    client.rotateSelected(1, piece.id);
    client.toggleLockSelected();
    expect(table(client).state.selectedPieceId).toBeNull();
    expect(table(client).state.draftMove).toBeNull();
    expect(socket().sent).toHaveLength(sent);
    expect(table(client)).toMatchObject({ canInteract: true, canHandleTable: false });
    expect(table(client).deckControls).toBeUndefined();
    client.command({ kind: 'result-continue' });
    expect(command().action).toEqual({ kind: 'result-continue' });
  });

  test.each(['drafting', 'swapping', 'discarded'] as const)(
    'a game at the %s stage offers no table handling',
    async (stage) => {
      const client = await connected();
      const piece = initialSnapshot().table.pieces[0];
      socket().deliver(view({ snapshot: { ...initialSnapshot(), stage } }));
      const sent = socket().sent.length;
      client.selectPiece(piece.id);
      client.beginGesture(piece.id, 'whole');
      client.flipSelected(piece.id);
      expect(table(client).state.selectedPieceId).toBeNull();
      expect(table(client).state.draftMove).toBeNull();
      expect(socket().sent).toHaveLength(sent);
      expect(table(client)).toMatchObject({
        canHandleTable: false,
        spiceReserveControls: undefined,
        deckControls: undefined,
      });
    }
  );

  test('a selection made before the game finished is no longer shown, and clearing it still works', async () => {
    const client = await connected();
    const piece = initialSnapshot().table.pieces[0];
    client.selectPiece(piece.id);
    expect(table(client).state.selectedPieceId).toBe(piece.id);
    const finished = {
      ...initialSnapshot(),
      stage: 'finished' as const,
      result: { kind: 'none' as const, factionIds: [], by: { seat: 'harkonnen', name: 'One' }, declaredAt: 1 },
    };
    socket().deliver(view({ snapshot: finished }));
    expect(table(client).state.selectedPieceId).toBeNull();
    expect(table(client).selectedPiece).toBeNull();
    client.selectPiece(null);
    socket().deliver(view({ snapshot: { ...finished, stage: 'play', result: undefined } }));
    expect(table(client).state.selectedPieceId).toBeNull();
  });

  test('Spice Bank emits separate amount commands and observers cannot use trackers', async () => {
    const client = await connected();
    client.spawnSpice(10);
    expect(command().action).toEqual({ kind: 'spice-spawn', count: 10 });
    client.spawnSpice(2);
    expect(command().action).toEqual({ kind: 'spice-spawn', count: 2 });
    const commands = socket().sent.length;
    authorize(initialSnapshot(), { ...viewer, viewerSeat: 'neutral' });
    client.spawnSpice(1);
    client.command({ kind: 'phase' });
    expect(socket().sent).toHaveLength(commands);
  });

  test('phase commands and incoming phase changes preserve a held piece through its drop', async () => {
    const { client, source, carried } = await grantedWholeCarry();
    socket().deliver(carried);
    client.updateGesture([0, 0.38, 0]);
    const heldPosition = renderedPiece(client, source.id)?.position;
    expect(heldPosition).not.toEqual(source.position);
    client.command({ kind: 'phase' });
    const forward = command();
    expect(forward.action).toEqual({ kind: 'phase' });
    expect(forward.expectedRevision).toBe(0);
    client.command({ kind: 'flip', pieceId: 'treachery-deck' });
    expect(command()).toEqual(forward);

    socket().deliver({ ...carried, snapshot: { ...carried.snapshot, phase: 1, revision: 1 } });
    expect(table(client).snapshot.phase).toBe(1);
    expect(table(client).gestureActivePieceId).toBe(source.id);
    expect(renderedPiece(client, source.id)?.position).toEqual(heldPosition);

    client.command({ kind: 'phase', direction: -1 });
    expect(command().action).toEqual({ kind: 'phase', direction: -1 });
    expect(command().expectedRevision).toBe(1);
    socket().deliver({ ...carried, snapshot: { ...carried.snapshot, phase: 0, revision: 2 } });
    expect(table(client).snapshot.phase).toBe(0);
    expect(table(client).state.draftMove?.pieceId).toBe(source.id);

    client.finishGesture([0, 0.38, 0]);
    expect(socket().sent.at(-1)).toMatchObject({ type: 'drop', carryId: carried.carries[0].id });
  });

  test('the piece menu offers spice reserve and deck actions only to a viewer who can act, and spice reserve collect refuses a piece another player holds', async () => {
    const client = await connected();
    const harkonnen = { id: 'harkonnen', name: 'Harkonnen', color: '#ed927c' };
    const snapshot: GameSnapshot = {
      ...initialSnapshot(),
      spiceReserve: { factionId: 'harkonnen', balance: 20 },
      roster: {
        seatCount: 6,
        seats: [
          { id: 'harkonnen', position: 0, faction: harkonnen },
          { id: 'open', position: 1, faction: null },
        ],
      },
    };
    const held = snapshot.table.pieces[0];
    socket().deliver(
      view({
        snapshot,
        carries: [
          {
            ...viewer,
            connectionId: 'other',
            id: 'other-carry',
            held,
            withdrawnCounts: { [held.id]: held.items.length },
            reservedIds: [held.id],
            expiresAt: Date.now() + 8000,
          },
        ],
      })
    );
    const { spiceReserveControls, deckControls } = table(client);
    expect(deckControls?.recipients).toEqual([{ id: harkonnen.id, name: harkonnen.name }]);
    deckControls?.draw('treachery-deck', 'harkonnen');
    expect(command().action).toEqual({ kind: 'deck-draw', pieceId: 'treachery-deck', recipient: 'harkonnen' });
    deckControls?.shuffle('treachery-deck');
    expect(command().action).toEqual({ kind: 'deck-shuffle', pieceId: 'treachery-deck' });
    expect(spiceReserveControls?.canCollect(held.id)).toBe(false);
    expect(spiceReserveControls?.canCollect('treachery-card-loose')).toBe(true);
    spiceReserveControls?.collect('treachery-card-loose');
    expect(command().action).toEqual({ kind: 'reserve-collect', pieceId: 'treachery-card-loose' });

    authorize(snapshot, { ...viewer, viewerSeat: 'neutral' });
    expect(table(client).spiceReserveControls).toBeUndefined();
    expect(table(client).deckControls).toBeUndefined();
  });

  test('the hand takes one loose, unlocked card or battle leader, through the piece menu, only while the viewer can handle the table', async () => {
    const client = await connected();
    const snapshot = initialSnapshot();
    const loose = snapshot.table.pieces.find((piece) => piece.id === 'treachery-card-loose')!;
    const locked = { ...loose, id: 'locked-card', locked: true };
    const leader = {
      ...snapshot.table.pieces.find((piece) => piece.kind === 'force')!,
      id: 'leader',
      items: [
        {
          id: 'leader-1',
          faceUp: true,
          artwork: {
            type: 'token-leader',
            front: 'https://art.invalid/leader.jpg',
            back: 'https://art.invalid/leader.jpg',
          },
        },
      ],
    };
    snapshot.table.pieces.push(locked, leader);
    snapshot.versions = { ...snapshot.versions, [locked.id]: 0, [leader.id]: 0 };
    socket().deliver(view({ snapshot }));
    const { handControls } = table(client);
    expect(handControls?.canTake('treachery-card-loose')).toBe(true);
    expect(handControls?.canTake('leader')).toBe(true);
    expect(handControls?.canTake('treachery-deck')).toBe(false);
    expect(handControls?.canTake('locked-card')).toBe(false);
    expect(handControls?.canTake('no-such-piece')).toBe(false);
    handControls?.take('treachery-card-loose');
    expect(command().action).toEqual({ kind: 'hand-take', pieceId: 'treachery-card-loose' });

    socket().deliver(view({ snapshot: { ...snapshot, stage: 'drafting' } }));
    expect(table(client).handControls).toBeUndefined();
  });

  test('a rejected phase correction does not cancel the active carry', async () => {
    const { client, source, carried } = await grantedWholeCarry();
    socket().deliver(carried);
    client.command({ kind: 'phase', direction: -1 });
    socket().deliver({ type: 'rejected', requestId: command().commandId, message: 'Already at Turn 1.' });
    expect(table(client).gestureActivePieceId).toBe(source.id);
    expect(table(client).state.draftMove?.pieceId).toBe(source.id);
    expect(client.getSnapshot().error).toBe('Already at Turn 1.');
  });

  test('counts only the Traitor gathers of this viewer that the table completed (#1635)', async () => {
    const client = await connected();
    const empty = initialSnapshot();
    const deck = empty.table.pieces.find((piece) => piece.id === 'treachery-deck')!;
    const snapshot = {
      ...empty,
      table: {
        ...empty.table,
        pieces: [...empty.table.pieces, { ...deck, id: 'traitors', stackKey: 'cards:traitor' }],
      },
    };
    client.command({ kind: 'traitors-gather' });
    socket().deliver(view({ sequence: 2, completedCommandId: command().commandId }));
    expect(table(client).traitorsGathered).toBe(0);

    authorize(snapshot);
    client.command({ kind: 'traitors-gather' });
    const first = command().commandId;
    client.command({ kind: 'traitors-gather' });
    socket().deliver({ type: 'rejected', requestId: command().commandId, message: 'The table changed.' });
    socket().deliver(view({ snapshot, sequence: 3, completedCommandId: 'another-command' }));
    expect(table(client).traitorsGathered).toBe(0);
    socket().deliver(view({ snapshot, sequence: 4, completedCommandId: first }));
    expect(table(client).traitorsGathered).toBe(1);
  });

  test('a held carry survives unrelated views until its drop is acknowledged', async () => {
    const { client, source, carried } = await grantedWholeCarry();
    const updatedView = {
      ...carried,
      snapshot: nextSnapshot(
        carried.snapshot,
        flipPieceInState(tableForViewer(carried.snapshot, 'atreides'), 'treachery-deck')
      ),
    };
    socket().deliver(updatedView);
    expect(table(client).gestureActivePieceId).toBe(source.id);

    client.finishGesture([0, 0.38, 0]);
    const drop = socket().sent.find((message) => message.type === 'drop');
    if (!drop) {
      throw new Error('The drop was not sent.');
    }
    socket().deliver({ ...updatedView, completedCommandId: 'another-command' });
    expect(table(client).state.draftMove?.pieceId).toBe(source.id);
    socket().deliver({ ...updatedView, completedCommandId: drop.commandId });
    expect(table(client).state.draftMove).toBeNull();
  });

  test('a drop completed through a resync keeps its position until the fresh view', async () => {
    const { client, source, carried } = await grantedWholeCarry();
    socket().deliver(carried);
    expect(dropThroughResync(client, source.id)).toEqual({
      duringResync: dropPosition,
      afterView: dropPosition,
      draftMove: null,
    });
  });

  test('an ungranted drop completed through a resync keeps its position until the fresh view', async () => {
    const client = await connected();
    client.beginGesture('harkonnen-force-stack', 'whole');
    expect(dropThroughResync(client, 'harkonnen-force-stack')).toEqual({
      duringResync: dropPosition,
      afterView: dropPosition,
      draftMove: null,
    });
  });

  test('a drop released while the table resynchronizes goes out once the fresh view arrives', async () => {
    const { client, carried } = await grantedWholeCarry();
    socket().deliver(carried);
    deliverGap();
    client.finishGesture(dropPosition);
    expect(socket().sent.some((message) => message.type === 'drop')).toBe(false);
    socket().deliver({ ...carried, sequence: 9 });
    const drop = socket().sent.find((message) => message.type === 'drop');
    expect(drop).toMatchObject({ position: dropPosition });
    expect(table(client).gestureActivePieceId).toBeNull();
    socket().deliver({ ...carried, sequence: 10 });
    socket().deliver({ type: 'update', epoch: 'epoch-one', baseSequence: 10, sequence: 11, activity: noActivity });
    expect(sentDrops()).toHaveLength(1);
  });

  test('a drop released during a resync is not sent when the fresh view no longer holds its carry', async () => {
    const { client, carried } = await grantedWholeCarry();
    socket().deliver(carried);
    deliverGap();
    client.finishGesture(dropPosition);
    socket().deliver({ ...carried, sequence: 9, carries: [] });
    expect(sentDrops()).toHaveLength(0);
    expect(table(client).gestureActivePieceId).toBeNull();
    expect(client.getSnapshot().error).toBe('The table paused while you held a piece. Pick it up again to continue.');
  });

  test('a drop released during a resync is not sent when the fresh view comes from a resumed room', async () => {
    const { client, carried } = await grantedWholeCarry();
    socket().deliver(carried);
    deliverGap();
    client.finishGesture(dropPosition);
    socket().deliver({ ...carried, sequence: 9, epoch: 'epoch-two' });
    expect(sentDrops()).toHaveLength(0);
    expect(table(client).gestureActivePieceId).toBeNull();
    expect(client.getSnapshot().error).toBe('The room resumed. Pick up the piece again to continue.');
  });

  test('a drop flushed after a resync that the Worker rejects clears the carry and shows why', async () => {
    const { client, carried } = await grantedWholeCarry();
    socket().deliver(carried);
    deliverGap();
    client.finishGesture(dropPosition);
    socket().deliver({ ...carried, sequence: 9 });
    const [drop] = sentDrops();
    if (!drop) {
      throw new Error('The drop was not sent.');
    }
    socket().deliver({ type: 'rejected', requestId: drop.commandId, message: 'The table changed.' });
    expect(table(client).state.draftMove).toBeNull();
    expect(socket().sent.some((message) => message.type === 'cancel')).toBe(true);
    expect(client.getSnapshot().error).toBe('The table changed.');
  });

  test('a drop still waiting on a resync when the connection drops asks the player to pick the piece up again', async () => {
    const { client, carried } = await grantedWholeCarry();
    socket().deliver(carried);
    deliverGap();
    client.finishGesture(dropPosition);
    socket().close(1006);
    await vi.advanceTimersByTimeAsync(1000);
    socket().open();
    authorize();
    expect(sentDrops()).toHaveLength(0);
    expect(client.getSnapshot().error).toBe('The table paused while you held a piece. Pick it up again to continue.');
  });

  test('a piece put back while the table resynchronizes is released on the Worker too', async () => {
    const { client, carried } = await grantedWholeCarry();
    socket().deliver(carried);
    deliverGap();
    const begin = socket().sent.find((message) => message.type === 'begin');
    client.cancelDraft();
    expect(table(client).state.draftMove).toBeNull();
    expect(socket().sent.at(-1)).toEqual({ type: 'cancel', carryId: begin?.carryId });
  });

  test('hiding the page while the table resynchronizes releases the held piece on the Worker', async () => {
    const { carried } = await grantedWholeCarry();
    socket().deliver(carried);
    deliverGap();
    for (const listener of hidden) {
      listener();
    }
    expect(socket().sent.at(-1)).toMatchObject({ type: 'cancel' });
  });

  test('ignores an older snapshot without reverting the saved revision or flip presentation', async () => {
    const client = await connected();
    const original = initialSnapshot();
    const changed = nextSnapshot(original, flipPieceInState(tableForViewer(original, 'harkonnen'), 'treachery-deck'));
    authorize(changed);
    const flips = table(client).flippingPieceIds;
    expect(flips.has('treachery-deck')).toBe(true);
    authorize(original);
    expect(table(client).snapshot).toEqual(changed);
    expect(table(client).flippingPieceIds).toEqual(flips);
  });

  test('the captured board keeps its render identity across history and replacement full views', async () => {
    const client = await connected();
    authorize({ ...initialSnapshot(), revision: 1, board: structuredClone(arrakisBoardCapture) });
    const board = table(client).snapshot.board;
    expect(board).toEqual(arrakisBoardCapture);
    client.requestHistory(0);
    socket().deliver({
      type: 'history',
      step: 0,
      lastStep: 1,
      snapshot: { ...initialSnapshot(), board: structuredClone(arrakisBoardCapture) },
    });
    expect(table(client).snapshot.board).toBe(board);
    client.resumeLive();
    socket().deliver(
      view({
        epoch: 'after-reconnect',
        snapshot: { ...initialSnapshot(), revision: 2, board: structuredClone(arrakisBoardCapture) },
      })
    );
    expect(table(client).snapshot.board).toBe(board);
    /* The kept board is drawn on a copy of the answer; a move that changes nothing the panels show keeps that copy, so they do not re-render. */
    const panels = client.getSnapshot();
    const heard = vi.fn();
    const stop = client.subscribe(heard);
    client.setHoveredPiece(initialSnapshot().table.pieces[0]!.id);
    stop();
    expect(client.getTable()?.hoveredPieceId).toBe(initialSnapshot().table.pieces[0]!.id);
    expect(heard).not.toHaveBeenCalled();
    expect(client.getSnapshot()).toBe(panels);
  });

  test('a changed board replaces the drawn one, so the table draws the territories its commands use', async () => {
    const client = await connected();
    authorize({ ...initialSnapshot(), revision: 1, board: structuredClone(arrakisBoardCapture) });
    const renamed = structuredClone(arrakisBoardCapture);
    renamed.asset = { ...renamed.asset, name: 'Arrakis Revised' };
    socket().deliver(view({ snapshot: { ...initialSnapshot(), revision: 2, board: renamed } }));
    expect(table(client).snapshot.board?.asset.name).toBe('Arrakis Revised');
    socket().deliver(view({ snapshot: { ...initialSnapshot(), revision: 3 } }));
    expect(table(client).snapshot.board).toBeUndefined();
  });

  test('a board whose territories change under the same name is drawn anew', async () => {
    const client = await connected();
    authorize({ ...initialSnapshot(), revision: 1, board: structuredClone(arrakisBoardCapture) });
    const redrawn = structuredClone(arrakisBoardCapture);
    const [key] = Object.keys(redrawn.definition.properties);
    redrawn.definition.properties[key!]!.name = 'Redrawn territory';
    socket().deliver(view({ snapshot: { ...initialSnapshot(), revision: 2, board: redrawn } }));
    expect(table(client).snapshot.board?.asset).toEqual(arrakisBoardCapture.asset);
    expect(table(client).snapshot.board?.definition.properties[key!]?.name).toBe('Redrawn territory');
  });

  test('playback is read-only, ignores a superseded response and returns to the newest live state', async () => {
    const client = await connected();
    client.requestHistory(0);
    expect(socket().sent.at(-1)).toEqual({ type: 'history', step: 0 });
    client.moveStormBy(1);
    expect(socket().sent.at(-1)).toEqual({ type: 'history', step: 0 });
    socket().deliver({ type: 'history', step: 0, lastStep: 2, snapshot: initialSnapshot() });
    expect(table(client).playback).toEqual({ step: 0, lastStep: 2 });
    authorize({ ...initialSnapshot(), revision: 4, phase: 2 });
    expect(table(client).snapshot.phase).toBe(0);
    expect(table(client).liveRevision).toBe(4);
    client.requestHistory(1);
    client.resumeLive();
    socket().deliver({ type: 'history', step: 1, lastStep: 2, snapshot: initialSnapshot() });
    expect(table(client).playback).toBeNull();
    expect(table(client).snapshot.phase).toBe(2);
    client.moveStormBy(1);
    expect(command().expectedRevision).toBe(4);
  });

  test('playback offers the checkpoints the live game saves while a viewer sits at the last one', async () => {
    const client = await connected();
    client.requestHistory(2);
    socket().deliver({ type: 'history', step: 2, lastStep: 2, snapshot: initialSnapshot() });
    expect(table(client).playback).toEqual({ step: 2, lastStep: 2 });
    socket().deliver(view({ snapshot: { ...initialSnapshot(), revision: 4, phase: 2 }, historySteps: 3 }));
    expect(table(client).playback).toEqual({ step: 2, lastStep: 3 });
  });

  test('playback freezes the table clock at the recorded step and resumes the live clock', async () => {
    const client = await connected();
    const recordedAt = Date.now() - 60_000;
    client.requestHistory(1);
    socket().deliver({ type: 'history', step: 1, lastStep: 2, recordedAt, snapshot: initialSnapshot() });
    const clock = table(client).serverNow;
    expect(clock()).toBe(recordedAt);
    vi.advanceTimersByTime(5000);
    expect(table(client).serverNow).toBe(clock);
    expect(clock()).toBe(recordedAt);
    client.requestHistory(2);
    socket().deliver({
      type: 'history',
      step: 2,
      lastStep: 2,
      recordedAt: recordedAt + 2000,
      snapshot: initialSnapshot(),
    });
    expect(table(client).serverNow()).toBe(recordedAt + 2000);
    client.resumeLive();
    const live = table(client).serverNow();
    vi.advanceTimersByTime(1000);
    expect(table(client).serverNow()).toBe(live + 1000);
  });

  test('playback takes the live checkpoint total from updates, and an update without one keeps it', async () => {
    const client = await connected();
    socket().deliver(view({ sequence: 1 }));
    client.requestHistory(2);
    socket().deliver({ type: 'history', step: 2, lastStep: 2, snapshot: initialSnapshot() });
    socket().deliver({
      type: 'update',
      epoch: 'epoch-one',
      baseSequence: 1,
      sequence: 2,
      historySteps: 4,
      activity: noActivity,
    });
    expect(table(client).playback).toEqual({ step: 2, lastStep: 4 });
    socket().deliver({ type: 'update', epoch: 'epoch-one', baseSequence: 2, sequence: 3, activity: noActivity });
    expect(table(client).playback).toEqual({ step: 2, lastStep: 4 });
  });

  test('a refused history read stops loading and keeps the checkpoint the viewer was on', async () => {
    const client = await connected();
    client.requestHistory(1);
    socket().deliver({ type: 'history', step: 1, lastStep: 2, snapshot: initialSnapshot() });
    client.requestHistory(3);
    expect(table(client).historyPending).toBe(true);
    socket().deliver({ type: 'rejected', requestId: 'message', message: 'Unknown history step.' });
    expect(table(client).historyPending).toBe(false);
    expect(table(client).playback).toEqual({ step: 1, lastStep: 2 });
    expect(client.getSnapshot().error).toBe('Unknown history step.');
  });

  test('retains the pending flip gate through acceptance and animation completion', async () => {
    const client = await connected();
    const snapshot = table(client).snapshot;
    client.flipSelected('treachery-deck');
    client.finishPieceFlip('treachery-deck', 0);
    client.flipSelected('treachery-deck');
    expect(socket().sent.filter((message) => message.type === 'command')).toHaveLength(1);
    const committed = nextSnapshot(snapshot, flipPieceInState(tableForViewer(snapshot, 'harkonnen'), 'treachery-deck'));
    socket().deliver(view({ snapshot: committed, completedCommandId: command().commandId }));
    client.flipSelected('treachery-deck');
    expect(socket().sent.filter((message) => message.type === 'command')).toHaveLength(1);
    client.finishPieceFlip('treachery-deck', 1);
    client.flipSelected('treachery-deck');
    expect(socket().sent.filter((message) => message.type === 'command')).toHaveLength(2);
  });

  test('a flip holds only its own piece, and only the revision it animates releases it', async () => {
    const client = await connected();
    const flips = () =>
      socket().sent.flatMap((message) =>
        message.type === 'command' && message.action.kind === 'flip' ? [message.action.pieceId] : []
      );
    const snapshot = table(client).snapshot;
    client.selectPiece('treachery-deck');
    client.flipSelected();
    const deckFlip = command().commandId;
    client.flipSelected();
    client.flipSelected('harkonnen-force-stack');
    const stackFlip = command().commandId;
    expect(flips()).toEqual(['treachery-deck', 'harkonnen-force-stack']);
    const deckFlipped = nextSnapshot(
      snapshot,
      flipPieceInState(tableForViewer(snapshot, 'harkonnen'), 'treachery-deck')
    );
    socket().deliver(view({ snapshot: deckFlipped, completedCommandId: deckFlip }));
    const bothFlipped = nextSnapshot(
      deckFlipped,
      flipPieceInState(tableForViewer(deckFlipped, 'harkonnen'), 'harkonnen-force-stack')
    );
    socket().deliver(view({ snapshot: bothFlipped, completedCommandId: stackFlip }));
    for (const stale of [0, 2]) {
      client.finishPieceFlip('treachery-deck', stale);
    }
    client.finishPieceFlip('harkonnen-force-stack', 1);
    expect([...table(client).flippingPieceIds]).toEqual([['treachery-deck', 1]]);
    client.flipSelected();
    client.flipSelected('harkonnen-force-stack');
    expect(flips()).toEqual(['treachery-deck', 'harkonnen-force-stack', 'harkonnen-force-stack']);
  });

  test('rejection releases a pending flip without changing saved state', async () => {
    const client = await connected();
    client.flipSelected('treachery-deck');
    socket().deliver({ type: 'rejected', requestId: command().commandId, message: 'The table changed.' });
    expect(table(client).snapshot.revision).toBe(0);
    client.flipSelected('treachery-deck');
    expect(socket().sent.filter((message) => message.type === 'command')).toHaveLength(2);
  });

  test('a flip completed through a resync releases its gate', async () => {
    const client = await connected();
    const snapshot = table(client).snapshot;
    client.flipSelected('treachery-deck');
    deliverGap(command().commandId);
    const committed = nextSnapshot(snapshot, flipPieceInState(tableForViewer(snapshot, 'harkonnen'), 'treachery-deck'));
    socket().deliver(view({ snapshot: committed, sequence: 9 }));
    client.finishPieceFlip('treachery-deck', 1);
    expect(table(client).flippingPieceIds.has('treachery-deck')).toBe(false);
    client.flipSelected('treachery-deck');
    expect(socket().sent.filter((message) => message.type === 'command')).toHaveLength(2);
  });

  test('a piece turning over in hand takes no further flip until its animation finishes', async () => {
    const { client, source, carried } = await grantedWholeCarry();
    socket().deliver(carried);
    const handFlips = () => socket().sent.flatMap((message) => (message.type === 'flip' ? [message.flips] : []));
    client.flipSelected();
    client.flipSelected();
    expect(handFlips()).toEqual([1]);
    client.finishPieceFlip(source.id, 1);
    client.flipSelected();
    expect(handFlips()).toEqual([1, 2]);
  });

  test('a carry put back mid-turn leaves the piece free to flip and pick up again', async () => {
    const { client, source, carried } = await grantedWholeCarry();
    socket().deliver(carried);
    client.flipSelected();
    client.cancelDraft();
    /* The piece goes back to its saved face, so its mesh finishes on the saved revision. */
    client.finishPieceFlip(source.id, 0);
    client.flipSelected(source.id);
    expect(command().action).toEqual({ kind: 'flip', pieceId: source.id });
  });

  test('a card drawn from a deck keeps turning over through a saved table update', async () => {
    const client = await connected();
    const snapshot = table(client).snapshot;
    client.beginGesture('treachery-deck', 'top');
    const begin = socket().sent.find((message) => message.type === 'begin');
    const draft = table(client).state.draftMove;
    if (!begin || !draft) {
      throw new Error('The draw did not start.');
    }
    const held = heldPieceFor(table(client).state, draft);
    if (!held) {
      throw new Error('The draw holds no card.');
    }
    socket().deliver({ type: 'carry', carryId: begin.carryId, draft });
    const carries = [
      {
        ...viewer,
        id: begin.carryId,
        held,
        withdrawnCounts: { 'treachery-deck': 1 },
        reservedIds: ['treachery-deck'],
        expiresAt: Date.now() + 8000,
      },
    ];
    socket().deliver(view({ snapshot, sequence: 1, carries }));
    const handFlips = () => socket().sent.flatMap((message) => (message.type === 'flip' ? [message.flips] : []));
    client.flipSelected();
    expect(handFlips()).toEqual([1]);
    const stackFlipped = nextSnapshot(
      snapshot,
      flipPieceInState(tableForViewer(snapshot, 'harkonnen'), 'harkonnen-force-stack')
    );
    socket().deliver(view({ snapshot: stackFlipped, sequence: 2, carries }));
    expect(table(client).state.draftMove?.flips).toBe(1);
    client.flipSelected();
    expect(handFlips()).toEqual([1]);
    client.finishPieceFlip(held.id, (held.flipRevision ?? 0) + 1);
    client.flipSelected();
    expect(handFlips()).toEqual([1, 2]);
  });

  test('a held piece does not hold back a seat command', async () => {
    const { client, carried } = await grantedWholeCarry();
    socket().deliver(carried);
    client.command({ kind: 'seat-depart' });
    const first = command();
    expect(first.action).toEqual({ kind: 'seat-depart' });
    client.command({ kind: 'seat-depart' });
    expect(command()).toBe(first);
    socket().deliver({ ...carried, completedCommandId: first.commandId });
    client.command({ kind: 'seat-depart' });
    expect(command()).not.toBe(first);
  });

  test('an approval refused because its request is settled approves nothing else', async () => {
    const client = await connected();
    client.command({ kind: 'seat-approve', requestId: 'seat-request-1' });
    const sent = command();
    expect(sent.action).toEqual({ kind: 'seat-approve', requestId: 'seat-request-1' });
    socket().deliver({
      type: 'rejected',
      requestId: sent.commandId,
      message: 'That seat request has already been resolved.',
    });
    expect(socket().sent.filter((message) => message.type === 'command')).toHaveLength(1);
    expect(table(client).seatCommandPending).toBe(false);
    expect(client.getSnapshot().error).toBe('That seat request has already been resolved.');
  });

  test('a competing carry and a pointer stay on a clock 9 s fast until the Worker removes them', async () => {
    const client = await connected();
    socket().deliver(view({ sequence: 1 }));
    const source = table(client).snapshot.table.pieces.find((piece) => piece.id === 'harkonnen-force-stack');
    if (!source) {
      throw new Error('Missing troop fixture.');
    }
    client.beginGesture(source.id, 'whole');
    socket().deliver({
      type: 'update',
      epoch: 'epoch-one',
      baseSequence: 1,
      sequence: 2,
      activity: {
        ...noActivity,
        pointers: [{ ...viewer, connectionId: 'other', position: [0, 0.38, 0], updatedAt: Date.now() }],
        carries: [
          {
            ...viewer,
            connectionId: 'other',
            id: 'other-carry',
            held: { ...source, position: [1, 0.38, 1] },
            withdrawnCounts: { [source.id]: source.items.length },
            reservedIds: [source.id],
            expiresAt: Date.now() + 8000,
          },
        ],
      },
    });
    expect(table(client).state.draftMove).toBeNull();
    vi.setSystemTime(Date.now() + 9000);
    await vi.advanceTimersByTimeAsync(1000);
    expect(table(client).renderedPieces.filter((piece) => piece.id === source.id)).toHaveLength(1);
    expect(table(client).renderedPieces.find((piece) => piece.id === source.id)?.position).toEqual([1, 0.38, 1]);
    expect(table(client).reservedPieceIds.has(source.id)).toBe(true);
    expect(client.getPointers()).toHaveLength(1);
    socket().deliver({
      type: 'update',
      epoch: 'epoch-one',
      baseSequence: 2,
      sequence: 3,
      activity: { ...noActivity, removedPointers: ['other'], removedCarries: ['other-carry'] },
    });
    expect(table(client).reservedPieceIds.size).toBe(0);
    expect(table(client).renderedPieces.find((piece) => piece.id === source.id)?.position).toEqual(source.position);
    expect(client.getPointers()).toHaveLength(0);
  });

  test('a clock 60 s fast keeps the own granted carry until a Worker frame no longer holds it', async () => {
    const { client, source, carried } = await grantedWholeCarry();
    socket().deliver(carried);
    vi.setSystemTime(Date.now() + 60_000);
    await vi.advanceTimersByTimeAsync(3000);
    expect(table(client).gestureActivePieceId).toBe(source.id);
    expect(socket().sent.filter((message) => message.type === 'renew')).toHaveLength(3);
    expect(socket().sent.some((message) => message.type === 'cancel')).toBe(false);
    socket().deliver({
      type: 'update',
      epoch: 'epoch-one',
      baseSequence: 1,
      sequence: 2,
      activity: { ...noActivity, removedCarries: carried.carries.map((carry) => carry.id) },
    });
    expect(table(client).gestureActivePieceId).toBeNull();
  });

  test('a delayed number-key draw cannot interrupt a newer carry', async () => {
    const client = await connected();
    client.beginGesture('harkonnen-force-stack', 'whole');
    const draft = table(client).state.draftMove;
    client.splitSelected(2, 'treachery-deck');
    expect(table(client).state.draftMove).toEqual(draft);
    expect(socket().sent.some((message) => message.type === 'command')).toBe(false);
  });

  test('hiding the page clears its pointer and cancels an unfinished carry', async () => {
    const client = await connected();
    client.publishPointer([0, 0.38, 0]);
    await vi.advanceTimersByTimeAsync(50);
    client.beginGesture('harkonnen-force-stack', 'whole');
    for (const listener of hidden) {
      listener();
    }
    expect(table(client).state.draftMove).toBeNull();
    expect(socket().sent).toContainEqual(expect.objectContaining({ type: 'pointer', position: null }));
    expect(socket().sent).toContainEqual(expect.objectContaining({ type: 'cancel' }));
  });
});

test('compact update gaps pause commands until a full resync restores the table', async () => {
  const client = await connected();
  const snapshot = initialSnapshot();
  socket().deliver(view({ sequence: 1, snapshot }));
  /* A view asks for nothing, so the admission is the only message before the gap. */
  expect(socket().sent).toEqual([{ type: 'admit', protocol: PLAY_PROTOCOL_VERSION, pass: 'pass.a' }]);
  deliverGap();
  expect(socket().sent.at(-1)).toEqual({ type: 'sync' });
  expect(table(client).canInteract).toBe(false);
  const sent = socket().sent.length;
  client.command({ kind: 'phase' });
  expect(socket().sent).toHaveLength(sent);
  socket().deliver(view({ sequence: 5, snapshot }));
  expect(table(client).canInteract).toBe(true);
  socket().deliver({
    type: 'update',
    epoch: 'epoch-one',
    baseSequence: 5,
    sequence: 6,
    activity: {
      ...noActivity,
      pointers: [
        {
          connectionId: 'other',
          viewerSeat: 'neutral',
          displayName: 'Observer',
          color: '#000',
          position: [1, 0, 0],
          updatedAt: Date.now(),
        },
      ],
    },
  });
  expect(client.getPointers()).toHaveLength(1);
  expect(table(client).snapshot).toEqual(snapshot);

  const spectator = { ...viewer, viewerSeat: 'neutral' };
  socket().deliver(view({ sequence: 1, snapshot, viewer: spectator }));
  deliverGap();
  const paused = socket().sent.length;
  client.command({ kind: 'seat-request' });
  expect(socket().sent).toHaveLength(paused);
  expect(client.getSnapshot().error).toBeNull();
  socket().deliver(view({ sequence: 9, snapshot, viewer: spectator }));
  client.command({ kind: 'seat-request' });
  expect(command().action).toEqual({ kind: 'seat-request' });
});

describe('private spice reserves and public transfers', () => {
  test('applies own-spice-reserve deltas and discards private playback when the current faction changes', async () => {
    const client = await connected();
    const initial = { ...initialSnapshot(), spiceReserve: { factionId: 'harkonnen', balance: 37 } };
    socket().deliver(view({ sequence: 0, snapshot: initial }));
    client.command({ kind: 'reserve-withdraw', amount: 1 });
    expect(command().action).toEqual({ kind: 'reserve-withdraw', amount: 1 });
    socket().deliver({
      type: 'update',
      epoch: 'epoch-one',
      baseSequence: 0,
      sequence: 1,
      activity: noActivity,
      snapshot: {
        baseRevision: 0,
        revision: 1,
        phase: 0,
        spiceReserve: { factionId: 'harkonnen', balance: 36 },
        table: {},
        pieces: [],
        removedPieces: [],
        versions: {},
        removedVersions: [],
      },
    });
    expect(table(client).snapshot.spiceReserve?.balance).toBe(36);
    client.requestHistory(0);
    socket().deliver({ type: 'history', step: 0, lastStep: 1, snapshot: initial });
    expect(table(client).snapshot.spiceReserve?.balance).toBe(37);
    authorize({ ...initialSnapshot(), revision: 1 }, { ...viewer, viewerSeat: 'neutral' });
    expect(table(client).snapshot).not.toHaveProperty('spiceReserve');
    expect(table(client).canInteract).toBe(false);
    socket().deliver({ type: 'history', step: 0, lastStep: 1, snapshot: initial });
    expect(table(client).snapshot).not.toHaveProperty('spiceReserve');
  });

  test('ignores old transfer pages after changing the requested page or returning to live', async () => {
    const client = await connected({ ...viewer, viewerSeat: 'neutral' });
    client.readSpiceHistory(20);
    expect(socket().sent.at(-1)).toEqual({ type: 'spice-history', before: 20 });
    client.readSpiceHistory(10);
    socket().deliver({ type: 'spice-history', before: 20, entries: [], more: true });
    expect(client.getSnapshot().spiceHistory).toBeUndefined();
    socket().deliver({ type: 'spice-history', before: 10, entries: [], more: false });
    expect(client.getSnapshot().spiceHistory?.before).toBe(10);
    client.readSpiceHistory();
    socket().deliver({ type: 'spice-history', before: 10, entries: [], more: false });
    expect(client.getSnapshot().spiceHistory).toBeUndefined();
  });
});

test("asks once for a seated faction's captured sheet and keeps each answer", async () => {
  const client = await connected({ ...viewer, viewerSeat: 'neutral' });
  const { leaders, rules, background, emblem } = assetPublishingFaction;
  client.readFaction('atreides');
  client.readFaction('atreides');
  expect(socket().sent.filter((message) => message.type === 'faction')).toEqual([
    { type: 'faction', factionId: 'atreides' },
  ]);
  socket().deliver({ type: 'faction', factionId: 'atreides', faction: { leaders, rules, background, emblem } });
  socket().deliver({ type: 'faction', factionId: 'fixture', faction: null });
  expect(client.getSnapshot().factions).toEqual({
    atreides: { leaders, rules, background, emblem },
    fixture: null,
  });
});

test('asks for a faction sheet again after a dropped connection lost the answer', async () => {
  const client = await connected({ ...viewer, viewerSeat: 'neutral' });
  client.readFaction('atreides');
  socket().close();
  await vi.advanceTimersByTimeAsync(1000);
  socket().open();
  authorize(initialSnapshot(), { ...viewer, viewerSeat: 'neutral' });
  client.readFaction('atreides');
  expect(socket().sent.filter((message) => message.type === 'faction')).toEqual([
    { type: 'faction', factionId: 'atreides' },
  ]);
});

function battleTable() {
  const plan = emptyBattlePlan(fixtureBattleFaces('harkonnen'));
  const snapshot: GameSnapshot = {
    ...initialSnapshot(),
    phase: 6,
    battlePlan: plan,
    battle: {
      id: 'battle-one',
      anchor: [0, 0, 0],
      territory: 'Marked territory',
      stage: 'preparing',
      deadline: null,
      sides: [{ factionId: 'harkonnen', ready: false, choice: null }, null],
    },
  };
  return { plan, snapshot };
}

test('the battle countdown ticks its own seconds and leaves the panels and the scene alone', async () => {
  const client = await connected();
  const { snapshot } = battleTable();
  const counting = { ...snapshot, battle: { ...snapshot.battle!, stage: 'countdown' as const } };
  socket().deliver({ ...view({ snapshot: counting }), battleCountdownMs: 3000 });
  expect(client.getBattleCountdownSeconds()).toBe(3);
  const panelListener = vi.fn();
  const sceneListener = vi.fn();
  const countdownListener = vi.fn();
  client.subscribe(panelListener);
  client.subscribeTable(sceneListener);
  client.subscribeBattleCountdown(countdownListener);

  vi.advanceTimersByTime(1000);
  expect(client.getBattleCountdownSeconds()).toBe(2);
  expect(countdownListener).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(2000);
  expect(client.getBattleCountdownSeconds()).toBe(0);
  expect(countdownListener).toHaveBeenCalledTimes(3);
  vi.advanceTimersByTime(1000);
  expect(countdownListener).toHaveBeenCalledTimes(3);
  expect(panelListener).not.toHaveBeenCalled();
  expect(sceneListener).not.toHaveBeenCalled();
});

test('a lost connection holds the battle countdown where it stopped', async () => {
  const client = await connected();
  const { snapshot } = battleTable();
  const counting = { ...snapshot, battle: { ...snapshot.battle!, stage: 'countdown' as const } };
  socket().deliver({ ...view({ snapshot: counting }), battleCountdownMs: 3000 });
  vi.advanceTimersByTime(1000);
  socket().close();
  vi.advanceTimersByTime(1000);
  expect(table(client).reconnecting).toBe(true);
  expect(client.getBattleCountdownSeconds()).toBe(2);
});

test('serializes quick private plan edits and waits for their acknowledgment before Ready', async () => {
  const client = await connected();
  const { plan, snapshot } = battleTable();
  authorize(snapshot);
  const index = socket().sent.length;
  client.editBattlePlan({ adjustment: -0.25 });
  const first = command();
  client.editBattlePlan({ troops: [{ faceId: 'harkonnen-front', undialed: 12, dialed: 0 }] });
  client.editBattlePlan({ cardIds: ['card-one', 'card-two'] });
  client.command({ kind: 'battle-ready', battleId: 'battle-one', ready: true });
  expect(
    socket()
      .sent.slice(index)
      .filter((message) => message.type === 'command')
  ).toHaveLength(1);
  expect(table(client).snapshot.battlePlan?.troops[0].undialed).toBe(12);
  const afterFirst = { ...snapshot, revision: 1, battlePlan: { ...plan, adjustment: -0.25 } };
  socket().deliver(view({ snapshot: afterFirst, completedCommandId: first.commandId }));
  const second = command();
  expect(second.expectedRevision).toBe(1);
  expect(second.action).toMatchObject({
    kind: 'battle-plan',
    plan: {
      adjustment: -0.25,
      cardIds: ['card-one', 'card-two'],
      troops: [{ faceId: 'harkonnen-front', undialed: 12, dialed: 0 }],
    },
  });
  if (second.action.kind !== 'battle-plan') {
    throw new Error('Expected queued plan.');
  }
  socket().deliver(
    view({
      snapshot: { ...afterFirst, revision: 2, battlePlan: { ...plan, ...second.action.plan } },
      completedCommandId: second.commandId,
    })
  );
  expect(command()).toMatchObject({
    expectedRevision: 2,
    action: { kind: 'battle-ready', battleId: 'battle-one', ready: true },
  });
});

test('holds an early reveal behind the plan edits made before it, in order with Ready', async () => {
  const client = await connected();
  const { plan, snapshot } = battleTable();
  authorize(snapshot);
  client.editBattlePlan({ adjustment: 1 });
  const first = command();
  client.editBattlePlan({ adjustment: 2 });
  const disclose = {
    kind: 'battle-disclose',
    battleId: 'battle-one',
    disclosure: { element: 'dial' },
    shown: true,
  } as const;
  client.command(disclose);
  client.command({ kind: 'battle-ready', battleId: 'battle-one', ready: true });
  const afterFirst = { ...snapshot, revision: 1, battlePlan: { ...plan, adjustment: 1 } };
  socket().deliver(view({ snapshot: afterFirst, completedCommandId: first.commandId }));
  const second = command();
  expect(second.action).toMatchObject({ kind: 'battle-plan', plan: { adjustment: 2 } });
  const index = socket().sent.length;
  socket().deliver(
    view({
      snapshot: { ...afterFirst, revision: 2, battlePlan: { ...plan, adjustment: 2 } },
      completedCommandId: second.commandId,
    })
  );
  expect(
    socket()
      .sent.slice(index)
      .flatMap((message) => (message.type === 'command' ? [message.action] : []))
  ).toEqual([disclose, { kind: 'battle-ready', battleId: 'battle-one', ready: true }]);
});

test('reveals queued behind a plan edit go out a few at a time, and Ready follows once the room answers', async () => {
  const client = await connected();
  const { plan, snapshot } = battleTable();
  authorize(snapshot);
  client.editBattlePlan({ adjustment: 1 });
  const first = command();
  const reveal = (disclosure: Disclosure) =>
    ({ kind: 'battle-disclose', battleId: 'battle-one', disclosure, shown: true }) as const;
  const reveals = [
    reveal({ element: 'leader' }),
    reveal({ element: 'dial' }),
    reveal({ element: 'card', cardId: 'card-one' }),
    reveal({ element: 'card', cardId: 'card-two' }),
  ];
  reveals.forEach((action) => client.command(action));
  const ready = { kind: 'battle-ready', battleId: 'battle-one', ready: true } as const;
  client.command(ready);
  const index = socket().sent.length;
  const afterFirst = { ...snapshot, revision: 1, battlePlan: { ...plan, adjustment: 1 } };
  socket().deliver(view({ snapshot: afterFirst, completedCommandId: first.commandId }));
  const sent = () =>
    socket()
      .sent.slice(index)
      .flatMap((message) => (message.type === 'command' ? [message] : []));
  expect(sent().map((message) => message.action)).toEqual(reveals);
  socket().deliver(view({ snapshot: { ...afterFirst, revision: 2 }, completedCommandId: sent()[0].commandId }));
  expect(sent().map((message) => message.action)).toEqual([...reveals, ready]);
});

test('shows a queued reveal as revealed at once, so its part locks before a later edit can overtake it', async () => {
  const client = await connected();
  const { snapshot } = battleTable();
  authorize(snapshot);
  client.editBattlePlan({ adjustment: 1 });
  command();
  client.command({ kind: 'battle-disclose', battleId: 'battle-one', disclosure: { element: 'leader' }, shown: true });
  client.command({
    kind: 'battle-disclose',
    battleId: 'battle-one',
    disclosure: { element: 'card', cardId: 'card-one' },
    shown: true,
  });
  expect(table(client).snapshot.battlePlan?.disclosed).toEqual({ leader: true, dial: false, cardIds: ['card-one'] });
});

test('keeps a reveal locked while it is on its way, until the room answers it', async () => {
  const client = await connected();
  const { plan, snapshot } = battleTable();
  authorize(snapshot);
  client.editBattlePlan({ adjustment: 1 });
  const first = command();
  client.command({ kind: 'battle-disclose', battleId: 'battle-one', disclosure: { element: 'dial' }, shown: true });
  const afterFirst = { ...snapshot, revision: 1, battlePlan: { ...plan, adjustment: 1 } };
  socket().deliver(view({ snapshot: afterFirst, completedCommandId: first.commandId }));
  const reveal = command();
  expect(reveal.action).toMatchObject({ kind: 'battle-disclose' });
  expect(table(client).snapshot.battlePlan?.disclosed.dial).toBe(true);
  socket().deliver(view({ snapshot: { ...afterFirst, revision: 2 }, completedCommandId: reveal.commandId }));
  expect(table(client).snapshot.battlePlan?.disclosed.dial).toBe(false);
});

test('sends a battle plan edit queued before a resync once the fresh view arrives', async () => {
  const client = await connected();
  const { plan, snapshot } = battleTable();
  authorize(snapshot);
  client.editBattlePlan({ adjustment: -0.25 });
  const first = command();
  client.editBattlePlan({ adjustment: 4 });
  deliverGap(first.commandId);
  socket().deliver(
    view({
      snapshot: { ...snapshot, revision: 1, battlePlan: { ...plan, adjustment: -0.25 } },
      sequence: 9,
    })
  );
  expect(command()).toMatchObject({ expectedRevision: 1, action: { kind: 'battle-plan', plan: { adjustment: 4 } } });
  expect(table(client).snapshot.battlePlan?.adjustment).toBe(4);
});

test('discards a paused battle edit when another battle replaces its target', async () => {
  const client = await connected();
  const { plan, snapshot } = battleTable();
  authorize(snapshot);
  client.editBattlePlan({ adjustment: -0.25 });
  const first = command();
  client.editBattlePlan({ adjustment: 4 });
  client.command({ kind: 'battle-ready', battleId: 'battle-one', ready: true });
  client.requestHistory(0);
  socket().deliver({ type: 'history', step: 0, lastStep: 1, snapshot });
  socket().deliver(
    view({
      snapshot: { ...snapshot, revision: 1, battlePlan: { ...plan, adjustment: -0.25 } },
      completedCommandId: first.commandId,
    })
  );
  socket().deliver(view({ snapshot: { ...snapshot, revision: 2, battle: { ...snapshot.battle!, id: 'battle-two' } } }));
  const index = socket().sent.length;
  client.resumeLive();
  expect(
    socket()
      .sent.slice(index)
      .filter((message) => message.type === 'command')
  ).toHaveLength(0);
  expect(table(client).snapshot.battlePlan?.adjustment).toBe(0);
});

describe('fresh reconnect recovery', () => {
  test.each([false, true])(
    'discards an uncertain drop, accepts the saved server position and asks the player to check it, committed: %s',
    async (committed) => {
      const { client, source } = await grantedWholeCarry();
      const snapshot = table(client).snapshot;
      const position: [number, number, number] = [1, 0.38, 1];
      client.finishGesture(position);
      const old = socket();
      expect(old.sent.some((message) => message.type === 'drop')).toBe(true);
      old.close(1006);
      expectLocked(client);
      await vi.advanceTimersByTimeAsync(1000);
      socket().open();
      const saved = committed
        ? {
            ...snapshot,
            revision: snapshot.revision + 1,
            table: {
              ...snapshot.table,
              pieces: snapshot.table.pieces.map((piece) => (piece.id === source.id ? { ...piece, position } : piece)),
            },
          }
        : snapshot;
      authorize(saved);
      expect(table(client).state.draftMove).toBeNull();
      expect(table(client).renderedPieces.find((piece) => piece.id === source.id)?.position).toEqual(
        committed ? position : source.position
      );
      expect(socket().sent).toEqual([
        { type: 'admit', protocol: PLAY_PROTOCOL_VERSION, pass: 'pass.a', replaces: 'connection-one' },
      ]);
      expect(client.getSnapshot().error).toBe('The connection dropped as you placed a piece. Check where it landed.');
    }
  );

  test('says a piece held through a paused connection went back, after the fresh view (#1696)', async () => {
    const { client, source } = await grantedWholeCarry();
    const snapshot = table(client).snapshot;
    client.updateGesture([1, 0.38, 1]);
    socket().close(1006);
    await vi.advanceTimersByTimeAsync(1000);
    socket().open();
    authorize(snapshot);
    expect(table(client).state.draftMove).toBeNull();
    expect(table(client).renderedPieces.find((piece) => piece.id === source.id)?.position).toEqual(source.position);
    expect(client.getSnapshot().error).toBe('The table paused while you held a piece. Pick it up again to continue.');
  });

  test('asks the player to check a drop sent just before the room restarted', async () => {
    const { client } = await grantedWholeCarry();
    const snapshot = table(client).snapshot;
    client.finishGesture([1, 0.38, 1]);
    socket().deliver(view({ snapshot, epoch: 'epoch-two' }));
    expect(table(client).state.draftMove).toBeNull();
    expect(client.getSnapshot().error).toBe('The room resumed as you placed a piece. Check where it landed.');
  });

  test('says nothing about a drop the server confirmed before the connection dropped', async () => {
    const { client, source } = await grantedWholeCarry();
    const saved = table(client).snapshot;
    client.finishGesture(dropPosition);
    const drop = socket().sent.find((message) => message.type === 'drop');
    deliverGap(drop?.commandId ?? '');
    socket().close(1006);
    await vi.advanceTimersByTimeAsync(1000);
    socket().open();
    const pieces = saved.table.pieces.map((piece) =>
      piece.id === source.id ? { ...piece, position: dropPosition } : piece
    );
    authorize({ ...saved, revision: saved.revision + 1, table: { ...saved.table, pieces } });
    expect(table(client).state.draftMove).toBeNull();
    expect(client.getSnapshot().error).toBeNull();
  });
});

describe('pointer moves', () => {
  const other = {
    connectionId: 'other',
    viewerSeat: 'atreides',
    displayName: 'Two',
    color: '#000',
    position: [1, 0, 0],
    updatedAt: 1,
  } satisfies ActivityChange['pointers'][number];
  const pointerUpdate = (sequence: number, activity: Partial<ActivityChange>) =>
    socket().deliver({
      type: 'update',
      epoch: 'epoch-one',
      baseSequence: sequence - 1,
      sequence,
      activity: { ...noActivity, ...activity },
    });

  /* Another player holding the Harkonnen stack. */
  const otherCarry = (client: TableSession) => {
    const source = table(client).snapshot.table.pieces.find((piece) => piece.id === 'harkonnen-force-stack')!;
    const carry = {
      ...viewer,
      connectionId: 'other',
      id: 'other-carry',
      held: { ...source, position: [1, 0.38, 1] },
      withdrawnCounts: { [source.id]: source.items.length },
      reservedIds: [source.id],
      expiresAt: Date.now() + 8000,
    } satisfies ActivityChange['carries'][number];
    return { source, carry };
  };

  test('a ping goes out from the table under the cursor, shows at once here, and waits out the interval before the next', async () => {
    const client = await connected();
    socket().deliver(view({ sequence: 1 }));
    const pings = vi.fn();
    client.subscribePings(pings);

    client.publishPointer([1, 0.38, 1]);
    expect(client.ping()).toBe(false);
    client.publishPointer([1, 0.38, 1], [1, 0.132, 1]);
    expect(client.ping()).toBe(true);
    expect(client.ping()).toBe(true);
    await vi.advanceTimersByTimeAsync(400);
    client.ping();
    await vi.advanceTimersByTimeAsync(400);
    client.ping('fart');

    expect(socket().sent.filter((message) => message.type === 'ping')).toEqual([
      { type: 'ping', position: [1, 0.132, 1] },
      { type: 'ping', position: [1, 0.132, 1] },
      { type: 'ping', position: [1, 0.132, 1], sound: 'fart' },
    ]);
    expect(pings).toHaveBeenCalledTimes(3);
    expect(pings).toHaveBeenNthCalledWith(2, expect.not.objectContaining({ sound: expect.anything() }));
    expect(pings).toHaveBeenLastCalledWith(
      expect.objectContaining({
        connectionId: viewer.connectionId,
        color: viewer.color,
        position: [1, 0.132, 1],
        sound: 'fart',
      })
    );
  });

  test('a connection that cannot carry pings leaves the ping key unused', async () => {
    const subscription = new GameSubscription('fixture-one', admission, runtime);
    const send = subscription.send.bind(subscription);
    vi.spyOn(subscription, 'send').mockImplementation((message) => message.type !== 'ping' && send(message));
    const client = new TableSession('fixture-one', subscription, runtime);
    disconnect = client.connect();
    await vi.advanceTimersByTimeAsync(0);
    socket().open();
    authorize(initialSnapshot(), viewer);
    socket().deliver(view({ sequence: 1 }));
    const pings = vi.fn();
    client.subscribePings(pings);

    client.publishPointer([1, 0.38, 1], [1, 0.132, 1]);

    expect(client.ping()).toBe(false);
    expect(pings).not.toHaveBeenCalled();
  });

  test("another player's ping reaches the ping listeners and leaves the table as it was", async () => {
    const client = await connected();
    socket().deliver(view({ sequence: 1 }));
    const before = client.getSnapshot();
    const tableListener = vi.fn();
    const pings = vi.fn();
    client.subscribe(tableListener);
    client.subscribePings(pings);
    const ping = {
      connectionId: 'other',
      viewerSeat: 'atreides',
      displayName: 'Two',
      color: '#000',
      position: [2, 0.38, 0],
    } satisfies TablePing;

    socket().deliver({ type: 'ping', ping });

    expect(pings).toHaveBeenCalledWith(ping);
    expect(client.getSnapshot()).toBe(before);
    expect(tableListener).not.toHaveBeenCalled();
  });

  test("another player's pointer moving leaves the table as it was and tells only the pointer listeners", async () => {
    const client = await connected();
    socket().deliver(view({ sequence: 1 }));
    pointerUpdate(2, { pointers: [other] });
    const before = client.getSnapshot();
    const tableListener = vi.fn();
    const pointerListener = vi.fn();
    client.subscribe(tableListener);
    client.subscribePointers(pointerListener);

    pointerUpdate(3, { pointerMoves: [{ connectionId: 'other', position: [2, 0, 0], updatedAt: 2 }] });

    expect(client.getSnapshot()).toBe(before);
    expect(tableListener).not.toHaveBeenCalled();
    expect(pointerListener).toHaveBeenCalledTimes(1);
    expect(client.getPointers()).toMatchObject([{ connectionId: 'other', position: [2, 0, 0] }]);
  });

  test('a pointer that moves with a carried piece still updates the table', async () => {
    const client = await connected();
    socket().deliver(view({ sequence: 1 }));
    const { source, carry } = otherCarry(client);
    pointerUpdate(2, { pointers: [other], carries: [carry] });
    const before = client.getTable();

    pointerUpdate(3, {
      pointerMoves: [{ connectionId: 'other', position: [2, 0, 0], updatedAt: 2 }],
      carryMoves: [{ id: 'other-carry', position: [2, 0.38, 2], orientation: 0, expiresAt: Date.now() + 8000 }],
    });

    expect(client.getTable()).not.toBe(before);
    expect(table(client).renderedPieces.find((piece) => piece.id === source.id)?.position).toEqual([2, 0.38, 2]);
  });

  test('hovering a piece updates the scene and leaves the panels as they are', async () => {
    const client = await connected();
    socket().deliver(view({ sequence: 1 }));
    const panels = client.getSnapshot();
    const panelListener = vi.fn();
    const sceneListener = vi.fn();
    client.subscribe(panelListener);
    client.subscribeTable(sceneListener);
    const [piece] = table(client).renderedPieces;

    client.setHoveredPiece(piece!.id);

    expect(client.getSnapshot()).toBe(panels);
    expect(panelListener).not.toHaveBeenCalled();
    expect(sceneListener).toHaveBeenCalledTimes(1);
    expect(client.getTable()?.hoveredPieceId).toBe(piece!.id);
  });

  test('a carried piece moving updates the scene and leaves the panels as they are', async () => {
    const client = await connected();
    socket().deliver(view({ sequence: 1 }));
    const { source, carry } = otherCarry(client);
    pointerUpdate(2, { carries: [carry] });
    expect(client.getSnapshot().table?.reservedPieceIds.has(source.id)).toBe(true);
    const panels = client.getSnapshot();
    const panelListener = vi.fn();
    const sceneListener = vi.fn();
    client.subscribe(panelListener);
    client.subscribeTable(sceneListener);

    pointerUpdate(3, {
      carryMoves: [{ id: 'other-carry', position: [2, 0.38, 2], orientation: 0, expiresAt: Date.now() + 8000 }],
    });

    expect(client.getSnapshot()).toBe(panels);
    expect(panelListener).not.toHaveBeenCalled();
    expect(sceneListener).toHaveBeenCalledTimes(1);
    expect(table(client).renderedPieces.find((piece) => piece.id === source.id)?.position).toEqual([2, 0.38, 2]);

    pointerUpdate(4, { removedCarries: ['other-carry'] });

    expect(client.getSnapshot()).not.toBe(panels);
    expect(client.getSnapshot().table?.reservedPieceIds.size).toBe(0);
  });

  test('a table hearing only pointer moves still re-saves its kept copy, a few seconds apart', async () => {
    const tables = { read: () => null, findGame: () => null, rememberAddress: vi.fn(), save: vi.fn(), clear: vi.fn() };
    const client = new TableSession(
      'fixture-one',
      new GameSubscription('fixture-one', admission, { ...runtime, tables }),
      { ...runtime, tables }
    );
    disconnect = client.connect();
    await vi.advanceTimersByTimeAsync(0);
    socket().open();
    authorize(initialSnapshot(), viewer);
    socket().deliver(view({ sequence: 1 }));
    pointerUpdate(2, { pointers: [other] });
    const move = (sequence: number) =>
      pointerUpdate(sequence, {
        pointerMoves: [{ connectionId: 'other', position: [sequence, 0, 0], updatedAt: sequence }],
      });

    /* The pointer arriving was itself a pointer-only update, so it saved. */
    tables.save.mockClear();
    move(3);
    move(4);
    expect(tables.save).not.toHaveBeenCalled();
    vi.advanceTimersByTime(5000);
    move(5);
    expect(tables.save).toHaveBeenCalledTimes(1);
    expect(tables.save).toHaveBeenLastCalledWith('fixture-one', expect.anything(), true);
    expect(client.getPointers()).toMatchObject([{ position: [5, 0, 0] }]);
  });

  test("a pointer move does not hide the phase cooldown's end", async () => {
    const client = await connected();
    socket().deliver({ ...view({ sequence: 1 }), phaseCooldownMs: 1500 });
    expect(table(client).phaseCooling).toBe(true);
    pointerUpdate(2, { pointers: [other] });
    vi.advanceTimersByTime(1600);
    pointerUpdate(3, { pointerMoves: [{ connectionId: 'other', position: [2, 0, 0], updatedAt: 2 }] });
    expect(table(client).phaseCooling).toBe(false);
  });

  test("the piece menu's controls keep their identity while another player's carry moves", async () => {
    const client = await connected();
    socket().deliver(
      view({ sequence: 1, snapshot: { ...initialSnapshot(), spiceReserve: { factionId: 'harkonnen', balance: 20 } } })
    );
    const { source, carry } = otherCarry(client);
    pointerUpdate(2, { carries: [carry] });
    const before = table(client);
    expect(
      before.spiceReserveControls && before.deckControls && before.deleteControls && before.peekControls
    ).toBeTruthy();

    pointerUpdate(3, {
      carryMoves: [{ id: 'other-carry', position: [2, 0.38, 2], orientation: 0, expiresAt: Date.now() + 8000 }],
    });

    const after = table(client);
    expect(after).not.toBe(before);
    for (const key of ['spiceReserveControls', 'deckControls', 'deleteControls', 'peekControls'] as const) {
      expect(after[key]).toBe(before[key]);
    }
    /* The reserve reads the table as it is when asked, so the kept control still knows the stack is in a hand. */
    expect(after.spiceReserveControls!.canCollect(source.id)).toBe(false);
    pointerUpdate(4, { removedCarries: ['other-carry'] });
    expect(table(client).spiceReserveControls).toBe(before.spiceReserveControls);
    expect(table(client).spiceReserveControls!.canCollect(source.id)).toBe(true);
  });

  test("this page's own carry tells the scene once a frame, and a drop tells it at once", async () => {
    const client = await connected();
    socket().deliver(view({ sequence: 1 }));
    client.beginGesture('harkonnen-force-stack', 'whole');
    const panelListener = vi.fn();
    const sceneListener = vi.fn();
    client.subscribe(panelListener);
    client.subscribeTable(sceneListener);

    client.updateGesture([0.2, 0.38, 0.2]);
    client.updateGesture([0.4, 0.38, 0.4]);

    /* The table follows every move at once; only the scene's notice waits for the frame. */
    expect(table(client).state.draftMove?.position).toEqual([0.4, 0.38, 0.4]);
    expect(sceneListener).not.toHaveBeenCalled();
    vi.advanceTimersByTime(16);
    expect(sceneListener).toHaveBeenCalledTimes(1);

    client.updateGesture([0.45, 0.38, 0.45]);
    client.finishGesture(dropPosition);

    expect(sceneListener).toHaveBeenCalledTimes(2);
    expect(socket().sent.at(-1)).toMatchObject({ type: 'drop', position: dropPosition });
    vi.advanceTimersByTime(16);
    expect(sceneListener).toHaveBeenCalledTimes(2);
    expect(panelListener).toHaveBeenCalled();
  });

  test('a cancelled carry tells the scene at once, with the move still waiting for its frame', async () => {
    const client = await connected();
    socket().deliver(view({ sequence: 1 }));
    client.beginGesture('harkonnen-force-stack', 'whole');
    const sceneListener = vi.fn();
    client.subscribeTable(sceneListener);

    client.updateGesture([0.2, 0.38, 0.2]);
    expect(sceneListener).not.toHaveBeenCalled();
    client.cancelDraft();

    expect(sceneListener).toHaveBeenCalledTimes(1);
    expect(table(client).state.draftMove).toBeNull();
    vi.advanceTimersByTime(16);
    expect(sceneListener).toHaveBeenCalledTimes(1);
  });
});

describe('Shipment and Movement order', () => {
  const shownOrder = (client: TableSession) => table(client).snapshot.movement?.order;

  test('a dragged order shows until the room answers it, refused or done', async () => {
    const client = await connected();
    socket().deliver(view({ snapshot: initialSnapshot() }));
    const before = table(client).snapshot;
    client.command({ kind: 'movement-order', order: ['harkonnen', 'atreides'] });
    const refused = command();
    expect(shownOrder(client)).toEqual(['harkonnen', 'atreides']);
    /* One copy per frame, so the projection holds still while the answer is out. */
    expect(table(client).snapshot).toBe(table(client).snapshot);
    /* A second drag before any frame shows at once too. */
    client.command({ kind: 'movement-order', order: ['atreides', 'harkonnen'] });
    const second = command();
    expect(shownOrder(client)).toEqual(['atreides', 'harkonnen']);
    socket().deliver({
      type: 'rejected',
      requestId: second.commandId,
      message: 'The factions done keep their places.',
    });

    socket().deliver({
      type: 'rejected',
      requestId: refused.commandId,
      message: 'The factions done keep their places.',
    });
    expect(table(client).snapshot.movement).toBe(before.movement);

    client.command({ kind: 'movement-order', order: ['atreides', 'harkonnen'] });
    const done = command();
    const movement = { done: [], order: ['atreides', 'harkonnen'] };
    socket().deliver(view({ snapshot: { ...initialSnapshot(), movement }, completedCommandId: done.commandId }));
    expect(table(client).snapshot.movement).toEqual(movement);

    /* The room's later order wins over one this page asked for long ago. */
    socket().deliver(view({ snapshot: { ...initialSnapshot(), movement: { done: [], order: ['harkonnen'] } } }));
    expect(shownOrder(client)).toEqual(['harkonnen']);
  });
});

describe('peeking', () => {
  const peeked = () => {
    const snapshot = initialSnapshot();
    const deck = snapshot.table.pieces.find((piece) => piece.id === 'treachery-deck')!;
    return { ...snapshot, spiceReserve: { factionId: 'harkonnen', balance: 20 }, peek: { piece: deck } };
  };
  const shownIds = (client: TableSession) => table(client).peek?.piece.items.map((item) => item.id);

  test('a rearranged deck shows the new order until the room refuses it, and takes one change at a time', async () => {
    const client = await connected();
    socket().deliver(view({ snapshot: peeked() }));
    const ids = shownIds(client)!;
    table(client).peekControls!.arrange('treachery-deck', [3, 2, 1, 0]);
    const arranged = command();
    expect(arranged.action).toEqual({ kind: 'peek-arrange', pieceId: 'treachery-deck', order: [3, 2, 1, 0] });
    expect(shownIds(client)).toEqual([...ids].reverse());

    /* Its places would count from an order the room does not hold yet. */
    const sent = socket().sent.length;
    table(client).peekControls!.arrange('treachery-deck', [1, 0, 2, 3]);
    table(client).peekControls!.pull('treachery-deck', 0);
    expect(socket().sent).toHaveLength(sent);

    socket().deliver({
      type: 'rejected',
      requestId: arranged.commandId,
      message: 'Unlock the deck before changing it.',
    });
    expect(shownIds(client)).toEqual(ids);
    table(client).peekControls!.pull('treachery-deck', 0);
    expect(command().action).toEqual({ kind: 'peek-pull', pieceId: 'treachery-deck', index: 0 });
  });

  test('a deck over the limit sends no arrangement or pull, which the room would refuse at the door', async () => {
    const client = await connected();
    const snapshot = peeked();
    const big = Array.from({ length: PEEK_DECK_LIMIT + 1 }, (_, index) => ({
      ...snapshot.peek.piece.items[0]!,
      id: `card-${index}`,
    }));
    socket().deliver(view({ snapshot: { ...snapshot, peek: { piece: { ...snapshot.peek.piece, items: big } } } }));
    const sent = socket().sent.length;
    table(client).peekControls!.arrange('treachery-deck', big.map((_, index) => index).reverse());
    table(client).peekControls!.pull('treachery-deck', 0);
    expect(socket().sent).toHaveLength(sent);
  });

  test('the room sending the deck again replaces the order asked for', async () => {
    const client = await connected();
    const snapshot = peeked();
    socket().deliver(view({ snapshot }));
    table(client).peekControls!.arrange('treachery-deck', [3, 2, 1, 0]);
    const items = snapshot.peek.piece.items.map((item, index) => ({ ...item, id: `rekeyed-${index}` }));
    socket().deliver(
      view({ snapshot: { ...snapshot, revision: 1, peek: { piece: { ...snapshot.peek.piece, items } } } })
    );
    expect(shownIds(client)).toEqual(items.map((item) => item.id));
  });

  test('closing a peek hides it at once, and peeking again shows it even before the room answers the close', async () => {
    const client = await connected();
    socket().deliver(view({ snapshot: peeked() }));
    table(client).closePeek!();
    expect(command().action).toEqual({ kind: 'peek-close' });
    expect(table(client).peek).toBeNull();
    table(client).peekControls!.peek('treachery-deck');
    expect(command().action).toEqual({ kind: 'peek', pieceId: 'treachery-deck' });
    expect(table(client).peek?.piece.id).toBe('treachery-deck');
  });

  test('a closed peek shows again once the room confirms the close, so a later peek at the same deck from another tab shows', async () => {
    const client = await connected();
    const snapshot = peeked();
    socket().deliver(view({ snapshot }));
    table(client).closePeek!();
    socket().deliver(view({ sequence: 2, snapshot: { ...snapshot, revision: 1, peek: undefined } }));
    expect(table(client).peek).toBeNull();
    socket().deliver(view({ sequence: 3, snapshot: { ...snapshot, revision: 2 } }));
    expect(table(client).peek?.piece.id).toBe('treachery-deck');
  });

  test('a refused close shows the peek again', async () => {
    const client = await connected();
    socket().deliver(view({ snapshot: peeked() }));
    table(client).closePeek!();
    expect(table(client).peek).toBeNull();
    socket().deliver({ type: 'rejected', requestId: command().commandId, message: 'The table changed.' });
    expect(table(client).peek?.piece.id).toBe('treachery-deck');
  });

  test('a peek can be closed while a piece is held', async () => {
    const { client, carried } = await grantedWholeCarry();
    const deck = initialSnapshot().table.pieces.find((piece) => piece.id === 'treachery-deck')!;
    socket().deliver({ ...carried, snapshot: { ...carried.snapshot, peek: { piece: deck } } });
    expect(table(client).gestureActivePieceId).not.toBeNull();
    table(client).closePeek!();
    expect(command().action).toEqual({ kind: 'peek-close' });
  });

  test('a peek held open when the game finishes can still be closed', async () => {
    const client = await connected();
    socket().deliver(
      view({
        snapshot: {
          ...peeked(),
          stage: 'finished',
          result: { kind: 'none', factionIds: [], by: { seat: 'harkonnen', name: 'One' }, declaredAt: 1 },
        },
      })
    );
    expect(table(client).peekControls).toBeUndefined();
    table(client).closePeek!();
    expect(command().action).toEqual({ kind: 'peek-close' });
  });
});

describe('a held rotation', () => {
  const deck = () => initialSnapshot().table.pieces.find((piece) => piece.id === 'treachery-deck')!;
  const turned = (steps: number) => deck().orientation - (steps * Math.PI) / 12;

  test('turns the piece on this page only, then sends the whole turn as one command', async () => {
    const client = await connected();
    const sent = socket().sent.length;
    for (let step = 0; step < 3; step++) {
      client.rotateSelected(1, deck().id);
    }
    expect(socket().sent).toHaveLength(sent);
    expect(renderedPiece(client, deck().id)?.orientation).toBeCloseTo(turned(3));

    client.finishRotation();
    expect(socket().sent).toHaveLength(sent + 1);
    expect(command().action).toEqual({ kind: 'rotate', pieceId: deck().id, direction: 1, steps: 3 });
    expect(renderedPiece(client, deck().id)?.orientation).toBeCloseTo(turned(3));
  });

  test('nothing at rest turns while a dropped piece is still landing', async () => {
    const { client, carried } = await grantedWholeCarry();
    socket().deliver(carried);
    client.finishGesture(dropPosition);
    client.rotateSelected(1, deck().id);
    expect(renderedPiece(client, deck().id)?.orientation).toBeCloseTo(turned(0));
  });

  test('the turn shows once when the room settles it, and springs back when the room refuses it', async () => {
    const client = await connected();
    client.rotateSelected(-1, deck().id);
    client.finishRotation();
    expect(command().action).toEqual({ kind: 'rotate', pieceId: deck().id, direction: -1 });
    const snapshot = initialSnapshot();
    const settled = {
      ...snapshot,
      revision: snapshot.revision + 1,
      table: {
        ...snapshot.table,
        pieces: snapshot.table.pieces.map((piece) =>
          piece.id === deck().id ? { ...piece, orientation: turned(-1) } : piece
        ),
      },
    };
    socket().deliver(view({ snapshot: settled, sequence: 2, completedCommandId: command().commandId }));
    expect(renderedPiece(client, deck().id)?.orientation).toBeCloseTo(turned(-1));

    client.rotateSelected(1, deck().id);
    client.rotateSelected(1, deck().id);
    client.finishRotation();
    expect(renderedPiece(client, deck().id)?.orientation).toBeCloseTo(turned(1));
    socket().deliver({ type: 'rejected', requestId: command().commandId, message: 'No room.' });
    expect(renderedPiece(client, deck().id)?.orientation).toBeCloseTo(turned(-1));
  });

  const withDeck = (change: (piece: ReturnType<typeof deck>) => ReturnType<typeof deck>) => {
    const snapshot = initialSnapshot();
    return {
      ...snapshot,
      revision: snapshot.revision + 1,
      table: {
        ...snapshot.table,
        pieces: snapshot.table.pieces.map((piece) => (piece.id === deck().id ? change(piece) : piece)),
      },
    };
  };

  test('a locked piece does not turn and sends nothing', async () => {
    const client = await connected();
    socket().deliver(view({ snapshot: withDeck((piece) => ({ ...piece, locked: true })), sequence: 2 }));
    const sent = socket().sent.length;
    client.rotateSelected(1, deck().id);
    expect(renderedPiece(client, deck().id)?.orientation).toBeCloseTo(deck().orientation);
    client.finishRotation();
    expect(socket().sent).toHaveLength(sent);
  });

  test('a turn held on a piece another player locks meanwhile stops showing and is never sent', async () => {
    const client = await connected();
    client.rotateSelected(1, deck().id);
    const sent = socket().sent.length;
    socket().deliver(view({ snapshot: withDeck((piece) => ({ ...piece, locked: true })), sequence: 2 }));
    expect(renderedPiece(client, deck().id)?.orientation).toBeCloseTo(deck().orientation);
    client.finishRotation();
    expect(socket().sent).toHaveLength(sent);
  });

  test('a turn let go of during a resync goes out with the fresh view', async () => {
    const client = await connected();
    client.rotateSelected(1, deck().id);
    client.rotateSelected(1, deck().id);
    deliverGap();
    client.finishRotation();
    expect(socket().sent.some((message) => message.type === 'command')).toBe(false);
    expect(renderedPiece(client, deck().id)?.orientation).toBeCloseTo(turned(2));

    socket().deliver(view({ sequence: 9 }));
    expect(command().action).toEqual({ kind: 'rotate', pieceId: deck().id, direction: 1, steps: 2 });
  });

  test('a turn let go of during a resync is dropped when the fresh view has locked the piece', async () => {
    const client = await connected();
    client.rotateSelected(1, deck().id);
    deliverGap();
    client.finishRotation();
    socket().deliver(view({ snapshot: withDeck((piece) => ({ ...piece, locked: true })), sequence: 9 }));
    expect(socket().sent.some((message) => message.type === 'command')).toBe(false);
    expect(renderedPiece(client, deck().id)?.orientation).toBeCloseTo(deck().orientation);
  });

  test('a turn held as the game finishes stops showing and is never sent', async () => {
    const client = await connected();
    client.rotateSelected(1, deck().id);
    const sent = socket().sent.length;
    socket().deliver(
      view({
        snapshot: {
          ...initialSnapshot(),
          stage: 'finished',
          result: { kind: 'none', factionIds: [], by: { seat: 'harkonnen', name: 'One' }, declaredAt: 1 },
        },
        sequence: 2,
      })
    );
    expect(renderedPiece(client, deck().id)?.orientation).toBeCloseTo(deck().orientation);
    client.finishRotation();
    expect(socket().sent).toHaveLength(sent);
  });

  test('a piece another player is carrying from does not turn and sends nothing', async () => {
    const client = await connected();
    socket().deliver(view({ sequence: 1 }));
    socket().deliver({
      type: 'update',
      epoch: 'epoch-one',
      baseSequence: 1,
      sequence: 2,
      activity: {
        ...noActivity,
        carries: [
          {
            ...viewer,
            connectionId: 'other',
            id: 'other-carry',
            held: { ...deck(), id: 'drawn-card', items: deck().items.slice(0, 1) },
            withdrawnCounts: { [deck().id]: 1 },
            reservedIds: [deck().id],
            expiresAt: Date.now() + 8000,
          },
        ],
      },
    });
    expect(table(client).reservedPieceIds.has(deck().id)).toBe(true);
    const sent = socket().sent.length;
    client.rotateSelected(1, deck().id);
    client.finishRotation();
    expect(socket().sent).toHaveLength(sent);
  });

  test('a turn the room did shows through the resync until the new table arrives', async () => {
    const client = await connected();
    client.rotateSelected(1, deck().id);
    client.finishRotation();
    deliverGap(command().commandId);
    expect(renderedPiece(client, deck().id)?.orientation).toBeCloseTo(turned(1));

    socket().deliver(view({ snapshot: withDeck((piece) => ({ ...piece, orientation: turned(1) })), sequence: 9 }));
    expect(renderedPiece(client, deck().id)?.orientation).toBeCloseTo(turned(1));
  });

  test('a look back in time shows the table without the turn this page holds on the live one', async () => {
    const client = await connected();
    client.rotateSelected(1, deck().id);
    client.requestHistory(0);
    socket().deliver({ type: 'history', step: 0, lastStep: 2, snapshot: initialSnapshot() });
    expect(table(client).playback?.step).toBe(0);
    expect(renderedPiece(client, deck().id)?.orientation).toBeCloseTo(deck().orientation);
  });

  test('a turn back to the start sends nothing, and more than half a turn goes the short way round', async () => {
    const client = await connected();
    const sent = socket().sent.length;
    client.rotateSelected(1, deck().id);
    client.rotateSelected(-1, deck().id);
    client.finishRotation();
    expect(socket().sent).toHaveLength(sent);

    for (let step = 0; step < 20; step++) {
      client.rotateSelected(1, deck().id);
    }
    client.finishRotation();
    expect(command().action).toEqual({ kind: 'rotate', pieceId: deck().id, direction: -1, steps: 4 });
  });
});

describe('unanswered commands', () => {
  test('past four waiting on the room, a further command is dropped until one is answered', async () => {
    const client = await connected();
    const commands = () => socket().sent.filter((message) => message.type === 'command');
    for (let press = 0; press < 10; press++) {
      client.moveStormBy(1);
    }
    expect(commands()).toHaveLength(4);

    socket().deliver({ type: 'rejected', requestId: commands()[0]!.commandId, message: 'The table changed.' });
    client.moveStormBy(1);
    expect(commands()).toHaveLength(5);
  });
});

describe('the Spice blow command', () => {
  /* One face-up spice card for each territory, side by side off the board. */
  const territories = ['broken_land', 'arsunt', 'hagga_basin', 'red_chasm', 'funeral_plain'];
  const loose = initialSnapshot().table.pieces.find((piece) => piece.id === 'treachery-card-loose')!;
  const spiceCards: TablePiece[] = [];
  for (const [index, territory] of territories.entries()) {
    spiceCards.push({
      ...loose,
      id: `spice-card-${index}`,
      inventory: undefined,
      battleOverlay: undefined,
      position: [5, 0.005, -2 + index],
      items: [
        {
          id: `spice-card-${index}-item`,
          faceUp: true,
          artwork: {
            back: 'https://dune.zone/spice.jpg',
            type: 'card-spice',
            spiceBlow: { amount: 2, territories: [territory] },
          },
        },
      ],
    });
  }
  /* A game in play with these spice cards on the table. */
  const playedWith = (cards: readonly TablePiece[]): GameSnapshot => {
    const snapshot = initialSnapshot();
    return {
      ...snapshot,
      stage: 'play',
      board: arrakisBoardCapture,
      table: { ...snapshot.table, pieces: [...snapshot.table.pieces, ...cards] },
    };
  };
  const blows = () =>
    socket().sent.flatMap((message) =>
      message.type === 'command' && message.action.kind === 'spice-blow' ? [message] : []
    );
  const rejectOthers = () => {
    for (const message of socket().sent.slice()) {
      if (message.type === 'command' && message.action.kind !== 'spice-blow') {
        socket().deliver({ type: 'rejected', requestId: message.commandId, message: 'The table changed.' });
      }
    }
  };
  /* Four storm moves fill the unanswered limit, so Spice blow holds its first card back. */
  const heldBack = async () => {
    const client = await connected();
    socket().deliver(view({ snapshot: playedWith(spiceCards.slice(0, 2)) }));
    for (let press = 0; press < 4; press++) {
      client.moveStormBy(1);
    }
    table(client).spiceBlowControls!.placeAll();
    expect(blows()).toHaveLength(0);
  };

  test('places every face-up spice card one after another, so none is dropped past the unanswered limit', async () => {
    const client = await connected();
    socket().deliver(view({ snapshot: playedWith(spiceCards) }));
    table(client).spiceBlowControls!.placeAll();
    expect(blows()).toHaveLength(1);
    for (let answered = 1; answered < territories.length; answered++) {
      socket().deliver({ type: 'rejected', requestId: blows().at(-1)!.commandId, message: 'The table changed.' });
      await vi.advanceTimersByTimeAsync(0);
      expect(blows()).toHaveLength(answered + 1);
    }
    expect(blows().map(({ action }) => ('territory' in action ? action.territory : null))).toEqual(territories);
  });

  test('a card held back by the unanswered limit goes out once any other command is answered', async () => {
    await heldBack();
    rejectOthers();
    await vi.advanceTimersByTimeAsync(0);
    expect(blows()).toHaveLength(1);
  });

  test('a seat change drops the cards still waiting, so none goes out under the new seat', async () => {
    await heldBack();
    socket().deliver(
      view({ viewer: { ...viewer, viewerSeat: 'atreides' }, snapshot: playedWith(spiceCards.slice(0, 2)) })
    );
    rejectOthers();
    await vi.advanceTimersByTimeAsync(0);
    expect(blows()).toHaveLength(0);
  });
});

describe('a plate another player carries', () => {
  const plateItem = {
    id: 'hms-item',
    faceUp: true,
    artwork: {
      front: 'https://dune.zone/hms.jpg',
      back: 'https://dune.zone/hms.jpg',
      name: 'HMS',
      type: 'token-pointer',
    },
  };
  const withPlate = (): GameSnapshot => {
    const snapshot = initialSnapshot();
    const troop = snapshot.table.pieces.find((piece) => piece.id === 'harkonnen-force-loose')!;
    const at = (x: number): TablePiece['position'] => [x, 0.132, 1];
    const pieces: TablePiece[] = [
      {
        ...troop,
        id: 'hms',
        items: [plateItem],
        stackKey: 'token:hms',
        position: at(0),
        orientation: 0,
        locked: false,
      },
      { ...troop, id: 'free', items: [{ id: 'free-item', faceUp: true }], position: at(-0.2), locked: false },
      {
        ...troop,
        id: 'held-from',
        items: [
          { id: 'held-a', faceUp: true },
          { id: 'held-b', faceUp: true },
        ],
        position: at(0.2),
        locked: false,
      },
    ];
    return { ...snapshot, table: { ...snapshot.table, pieces } };
  };
  const carry = (id: string, held: TablePiece, reservedIds: string[]) => ({
    ...viewer,
    connectionId: id,
    id,
    held,
    withdrawnCounts: {},
    reservedIds,
    expiresAt: Date.now() + 8000,
  });

  test('takes its riders along on this page, but not a stack someone else is taking from', async () => {
    const client = await connected();
    const snapshot = withPlate();
    const plate = snapshot.table.pieces.find((piece) => piece.id === 'hms')!;
    const heldFrom = snapshot.table.pieces.find((piece) => piece.id === 'held-from')!;
    socket().deliver(
      view({
        snapshot,
        carries: [
          carry('alice', { ...plate, position: [-2, 0.38, -1] }, ['hms']),
          carry('bob', { ...heldFrom, id: 'bob-held', items: heldFrom.items.slice(0, 1) }, ['held-from']),
        ],
      })
    );
    expect(renderedPiece(client, 'free')?.position).toEqual(
      [-2.2, 0.38 + 0.05, -1].map((value) => expect.closeTo(value))
    );
    expect(renderedPiece(client, 'held-from')?.position).toEqual(heldFrom.position);
    expect([...table(client).plateRiders]).toEqual([['free', 'hms']]);
  });

  test('leaves behind a troop set down where the plate lay after it was picked up, as the room does', async () => {
    const client = await connected();
    const snapshot = withPlate();
    const plate = snapshot.table.pieces.find((piece) => piece.id === 'hms')!;
    const free = snapshot.table.pieces.find((piece) => piece.id === 'free')!;
    /* The room says what rode the plate when it was picked up; a page that joins later learns it from the carry. */
    const carried = [
      { ...carry('alice', { ...plate, position: [-2, 0.38, -1] }, ['hms']), riderIds: ['free', 'held-from'] },
    ];
    const late: TablePiece = {
      ...free,
      id: 'late',
      items: [{ id: 'late-item', faceUp: true }],
      position: [-0.1, 0.132, 1],
    };
    const later = {
      ...snapshot,
      revision: snapshot.revision + 1,
      table: { ...snapshot.table, pieces: [...snapshot.table.pieces, late] },
    };
    socket().deliver(view({ snapshot: later, carries: carried }));
    expect(table(client).plateRiders.has('free')).toBe(true);
    expect(table(client).plateRiders.has('late')).toBe(false);
    const left = renderedPiece(client, 'late')!;
    expect([left.position[0], left.position[2]]).toEqual([late.position[0], late.position[2]]);
  });

  test('holds a piece one carried plate picked up without, though another carried plate it rode covers it too', async () => {
    const client = await connected();
    const snapshot = withPlate();
    const plate = snapshot.table.pieces.find((piece) => piece.id === 'hms')!;
    const other: TablePiece = { ...plate, id: 'hms-2', items: [{ ...plateItem, id: 'hms-2-item' }] };
    const both = { ...snapshot, table: { ...snapshot.table, pieces: [...snapshot.table.pieces, other] } };
    socket().deliver(
      view({
        snapshot: both,
        carries: [
          { ...carry('alice', { ...plate, position: [-2, 0.38, -1] }, ['hms']), riderIds: [] },
          { ...carry('bob', { ...other, position: [2, 0.38, -1] }, ['hms-2']), riderIds: ['free', 'held-from'] },
        ],
      })
    );
    expect(table(client).plateRiders.has('free')).toBe(false);
    const left = renderedPiece(client, 'free')!;
    const free = snapshot.table.pieces.find((piece) => piece.id === 'free')!;
    expect([left.position[0], left.position[2]]).toEqual([free.position[0], free.position[2]]);
  });

  test('leaves the stack this page is taking from behind', async () => {
    const client = await connected();
    const snapshot = withPlate();
    const plate = snapshot.table.pieces.find((piece) => piece.id === 'hms')!;
    const heldFrom = snapshot.table.pieces.find((piece) => piece.id === 'held-from')!;
    socket().deliver(view({ snapshot }));
    client.beginGesture('held-from', 'top');
    expect(table(client).state.draftMove?.sourcePieceId).toBe('held-from');
    socket().deliver(view({ snapshot, carries: [carry('alice', { ...plate, position: [-2, 0.38, -1] }, ['hms'])] }));
    const left = renderedPiece(client, 'held-from')!;
    expect([left.position[0], left.position[2]]).toEqual([heldFrom.position[0], heldFrom.position[2]]);
    expect([...table(client).plateRiders]).toEqual([['free', 'hms']]);
  });

  test("names the riders of a plate in this page's own hand too, so they keep up with it", async () => {
    const client = await connected();
    socket().deliver(view({ snapshot: withPlate() }));
    expect(table(client).plateRiders.size).toBe(0);
    client.beginGesture('hms', 'whole');
    expect([...table(client).plateRiders]).toEqual([
      ['free', 'hms'],
      ['held-from', 'hms'],
    ]);
  });
});

test('shared seeking correlates old rejections, retries failed reads and keeps the table frozen', async () => {
  const client = await connected();
  const initial = initialSnapshot();
  const recall = {
    id: 'recall',
    step: 0,
    context: 'First',
    proposer: { name: 'One', seat: viewer.viewerSeat },
    openedAt: 1,
    threshold: 1,
    ballots: [{ name: 'One', seat: viewer.viewerSeat, choice: 'review' as const }],
    startedAt: 1,
  };
  authorize({ ...initial, revision: 1, review: recall });
  const requests = () => socket().sent.filter((message) => message.type === 'history');
  const first = requests().at(-1)!;
  expect(table(client).canInteract).toBe(false);
  authorize({ ...initial, revision: 2, review: { ...recall, step: 1, context: 'Second' } });
  const second = requests().at(-1)!;
  expect(second.requestId).not.toBe(first.requestId);
  socket().deliver({ type: 'rejected', requestId: first.requestId!, message: 'Old checkpoint is no longer shared.' });
  expect(table(client).historyPending).toBe(true);
  expect(client.getSnapshot().error).toBeNull();
  socket().deliver({ type: 'history', requestId: second.requestId, step: 1, lastStep: 1, snapshot: initial });
  expect(table(client).playback?.step).toBe(1);
  expect(table(client).canInteract).toBe(false);
  authorize({ ...initial, revision: 3, review: { ...recall, step: 2, context: 'Third' } });
  const third = requests().at(-1)!;
  socket().deliver({ type: 'rejected', requestId: third.requestId!, message: 'Could not load this checkpoint.' });
  expect(table(client).historyPending).toBe(false);
  expect(table(client).canInteract).toBe(false);
  client.retryRecall();
  const retry = requests().at(-1)!;
  expect(retry.requestId).not.toBe(third.requestId);
  socket().deliver({ type: 'history', requestId: retry.requestId, step: 2, lastStep: 2, snapshot: initial });
  expect(table(client).playback?.step).toBe(2);
  expect(client.getSnapshot().error).toBeNull();
});

test('spectators receive public pings during live play and collective recall without publishing', async () => {
  const client = await connected();
  const watching = { ...viewer, viewerSeat: 'neutral' };
  const initial = initialSnapshot();
  const pings = vi.fn();
  client.subscribePings(pings);
  const ping: TablePing = {
    connectionId: 'other',
    viewerSeat: 'seat-2',
    displayName: 'Other',
    color: 'blue',
    position: [1, 0, 1],
  };
  authorize(initial, watching);
  socket().deliver({ type: 'ping', ping });
  expect(pings).toHaveBeenCalledTimes(1);
  const recall = {
    id: 'recall',
    step: 0,
    context: 'First',
    proposer: { name: 'One', seat: 'seat-1' },
    openedAt: 1,
    threshold: 1,
    ballots: [{ name: 'One', seat: 'seat-1', choice: 'review' as const }],
    startedAt: 1,
  };
  authorize({ ...initial, revision: 1, review: recall }, watching);
  const read = socket()
    .sent.filter((message) => message.type === 'history')
    .at(-1)!;
  socket().deliver({ type: 'history', requestId: read.requestId, step: 0, lastStep: 0, snapshot: initial });
  socket().deliver({ type: 'ping', ping });
  expect(pings).toHaveBeenCalledTimes(2);
  client.publishPointer([1, 0, 1], [1, 0, 1]);
  expect(client.ping()).toBe(false);
});

describe('spice let go over a faction token', () => {
  /* Harkonnen's own token and Atreides' stand side by side on the ring. */
  const ring: Record<'harkonnen' | 'atreides', Vector3Tuple> = {
    harkonnen: [0, 0.005, 4.39],
    atreides: [2, 0.005, 4.39],
  };
  const token = (factionId: keyof typeof ring): TablePiece => ({
    id: `token-${factionId}`,
    label: factionId,
    owner: 'shared',
    color: '#888888',
    accent: '#cccccc',
    items: [{ id: `token-${factionId}-1`, faceUp: true }],
    stackKey: factionTokenStackKey(factionId),
    position: ring[factionId],
    orientation: 0,
    flipRevision: 0,
    zoneId: null,
    locked: false,
    kind: 'force',
  });
  /* Harkonnen holds spice; its own token and Atreides' stand side by side on the ring. */
  async function carryingSpice() {
    const { client, spice } = await seatedWithSpice();
    client.beginGesture(spice.id, 'whole');
    const begin = socket().sent.find((message) => message.type === 'begin');
    const draft = table(client).state.draftMove;
    if (!begin || !draft) {
      throw new Error('The carry did not start.');
    }
    socket().deliver({ type: 'carry', carryId: begin.carryId, draft });
    return client;
  }
  async function seatedWithSpice() {
    const client = await connected();
    const spice = createSpiceStack(900, 2);
    const base = initialSnapshot();
    const snapshot: GameSnapshot = {
      ...base,
      spiceReserve: { factionId: 'harkonnen', balance: 20 },
      roster: {
        seatCount: 6,
        seats: [
          { id: 'harkonnen', position: 0, faction: { id: 'harkonnen', name: 'Harkonnen', color: '#ed927c' } },
          { id: 'atreides', position: 1, faction: { id: 'atreides', name: 'Atreides', color: '#4a7a3a' } },
        ],
      },
      table: { ...base.table, pieces: [...base.table.pieces, spice, token('harkonnen'), token('atreides')] },
    };
    socket().deliver(view({ snapshot }));
    return { client, spice };
  }
  /* A ray straight down through `point`, as a top-down camera casts it. */
  const rayDownAt = ([x, , z]: Vector3Tuple) => ({
    origin: [x, 10, z] as Vector3Tuple,
    direction: [0, -1, 0] as Vector3Tuple,
  });

  test('seen over a token it would not land on, it waits over that token, and the room is told where', async () => {
    const client = await carryingSpice();
    client.finishGesture([2.9, 0.62, 4.39], { x: 1, y: 1, ray: rayDownAt([2.3, 0, 4.39]) });
    expect(table(client).spiceGift).toMatchObject({ factionId: 'atreides' });
    expect(socket().sent.at(-1)).toMatchObject({ type: 'pose', position: [2, 0.62, 4.39] });
    expect(sentDrops()).toEqual([]);
  });

  test('what it is seen over wins over the own token it would land on', async () => {
    const client = await carryingSpice();
    client.finishGesture([0.2, 0.62, 4.39], { x: 1, y: 1, ray: rayDownAt([1.7, 0, 4.39]) });
    expect(table(client).spiceGift).toMatchObject({ factionId: 'atreides' });
  });

  test('landing on a token counts when the pointer is seen beside it', async () => {
    const client = await carryingSpice();
    client.finishGesture([2.3, 0.62, 4.39], { x: 1, y: 1, ray: rayDownAt([3, 0, 4.39]) });
    expect(table(client).spiceGift).toMatchObject({ factionId: 'atreides' });
    expect(socket().sent.at(-1)).toMatchObject({ type: 'pose', position: [2.3, 0.62, 4.39] });
  });

  test('over its own token, it waits there and asks the same question', async () => {
    const client = await carryingSpice();
    client.finishGesture([0.2, 0.62, 4.39], { x: 1, y: 1, ray: rayDownAt([0.1, 0, 4.39]) });
    expect(table(client).spiceGift).toMatchObject({ factionId: 'harkonnen', own: true });
    expect(sentDrops()).toEqual([]);
    client.giveSpice('payment');
    expect(sentDrops()).toEqual([
      expect.objectContaining({ give: { as: 'payment', factionId: 'harkonnen' }, position: [0.2, 0.62, 4.39] }),
    ]);
  });

  const reserveCommands = () =>
    socket().sent.filter((message) => message.type === 'command' && message.action.kind === 'reserve-withdraw');

  test('spice dragged from the reserve over a token asks first, then gives it from the reserve', async () => {
    const { client } = await seatedWithSpice();
    expect(client.offerSpiceFromReserve(5, [2.9, 0.18, 4.39], { x: 1, y: 1, ray: rayDownAt([2.3, 0, 4.39]) })).toBe(
      true
    );
    expect(table(client).spiceGift).toMatchObject({ factionId: 'atreides', own: false, amount: 5 });
    expect(reserveCommands()).toEqual([]);
    client.giveSpice('bribe');
    expect(table(client).spiceGift).toBeUndefined();
    expect(reserveCommands()).toEqual([
      expect.objectContaining({
        action: {
          kind: 'reserve-withdraw',
          amount: 5,
          position: [2, 0.18, 4.39],
          give: { as: 'bribe', factionId: 'atreides' },
        },
      }),
    ]);
  });

  test('spice dragged from the reserve and closed over a token stays in the reserve', async () => {
    const { client } = await seatedWithSpice();
    client.offerSpiceFromReserve(3, [0.1, 0.18, 4.39], { x: 1, y: 1, ray: rayDownAt([0.1, 0, 4.39]) });
    expect(table(client).spiceGift).toMatchObject({ factionId: 'harkonnen', own: true, amount: 3 });
    client.cancelDraft();
    expect(table(client).spiceGift).toBeUndefined();
    client.offerSpiceFromReserve(3, [0.1, 0.18, 4.39], { x: 1, y: 1, ray: rayDownAt([0.1, 0, 4.39]) });
    /* Paying the reserve into itself moves nothing, so nothing is sent. */
    client.giveSpice('payment');
    expect(table(client).spiceGift).toBeUndefined();
    expect(reserveCommands()).toEqual([]);
  });

  test('a reserve gift the table cannot take yet keeps its question open', async () => {
    const { client } = await seatedWithSpice();
    const offerOverAtreides = () =>
      client.offerSpiceFromReserve(1, [2.9, 0.18, 4.39], { x: 1, y: 1, ray: rayDownAt([2.3, 0, 4.39]) });
    /* Four gifts the room has not answered fill the unanswered limit. */
    for (let gift = 0; gift < 4; gift++) {
      offerOverAtreides();
      client.giveSpice('bribe');
    }
    expect(reserveCommands()).toHaveLength(4);
    offerOverAtreides();
    client.giveSpice('bribe');
    expect(reserveCommands()).toHaveLength(4);
    expect(table(client).spiceGift).toMatchObject({ factionId: 'atreides', amount: 1 });
  });

  test('no piece is picked up while a reserve gift waits for its answer', async () => {
    const { client, spice } = await seatedWithSpice();
    client.offerSpiceFromReserve(3, [2.9, 0.18, 4.39], { x: 1, y: 1, ray: rayDownAt([2.3, 0, 4.39]) });
    client.beginGesture(spice.id, 'whole');
    expect(socket().sent.filter((message) => message.type === 'begin')).toEqual([]);
    expect(table(client).spiceGift).toMatchObject({ factionId: 'atreides', amount: 3 });
  });

  test('spice dragged from the reserve away from every token is withdrawn as usual', async () => {
    const { client } = await seatedWithSpice();
    expect(client.offerSpiceFromReserve(3, [-3, 0.18, -1], { x: 1, y: 1, ray: rayDownAt([-3, 0, -1]) })).toBe(false);
    expect(table(client).spiceGift).toBeUndefined();
  });

  test('another faction’s token is not the viewer’s own', async () => {
    const client = await carryingSpice();
    client.finishGesture([2.9, 0.62, 4.39], { x: 1, y: 1, ray: rayDownAt([2.3, 0, 4.39]) });
    expect(table(client).spiceGift).toMatchObject({ factionId: 'atreides', own: false });
  });
});
