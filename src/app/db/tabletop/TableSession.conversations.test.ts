import { initialSnapshot } from '@shared/play/commands';
import type { GameSnapshot, ServerMessage, Viewer } from '@shared/play/protocol';
import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';

import { GameSubscription } from '@db/tabletop/GameSubscription';

import { ConversationSession } from './ConversationSession';
import { hidden, runtime, Socket } from './gameRuntime.test.fixture';
import { TableSession } from './TableSession';

let stop: (() => void) | undefined;
beforeEach(() => {
  vi.useFakeTimers();
  Socket.instances = [];
});
afterEach(() => {
  stop?.();
  hidden.clear();
  vi.useRealTimers();
});
const viewer: Viewer = {
  connectionId: 'connection',
  userId: 'user',
  viewerSeat: 'seat-1',
  displayName: 'One',
  color: 'red',
};
const snapshot: GameSnapshot = {
  ...initialSnapshot(),
  stage: 'setup',
  roster: {
    seatCount: 2,
    seats: [
      { id: 'seat-1', position: 0, faction: { id: 'one', name: 'One', color: 'red' } },
      { id: 'seat-2', position: 1, faction: { id: 'two', name: 'Two', color: 'blue' } },
    ],
  },
};
const socket = () => Socket.instances.at(-1)!;
function authorize(identity = viewer) {
  socket().deliver({
    type: 'view',
    viewer: identity,
    epoch: 'epoch',
    snapshot,
    carries: [],
    pointers: [],
  });
}
async function connect() {
  const client = new TableSession(
    'game',
    new GameSubscription('game', async () => ({ ok: true, pass: 'pass.a' }), runtime),
    runtime
  );
  stop = client.connect();
  await vi.advanceTimersByTimeAsync(0);
  socket().open();
  authorize();
  return client;
}
function sent() {
  return socket().sent.filter((entry) => entry.type === 'conversation-send');
}
const saved = (requestId: string) => ({
  sequence: 1,
  requestId,
  senderFactionId: 'one',
  author: 'One',
  text: 'A plan',
  savedAt: Date.now(),
});

test('queues offline, retries a lost acknowledgment with the same ID, and calls a message sent only after saving', async () => {
  const client = await connect();
  client.conversations.submit({ peerId: 'two', text: 'A plan' });
  const first = sent()[0]!;
  expect(client.getSnapshot().conversations.pending[0]?.delivery.state).toBe('sent');
  socket().close();
  client.conversations.submit({ peerId: 'two', text: 'Another plan' });
  expect(client.getSnapshot().conversations.pending).toHaveLength(2);
  await vi.advanceTimersByTimeAsync(1000);
  socket().open();
  expect(sent()).toHaveLength(0);
  authorize();
  expect(sent()[0]).toEqual(first);
  expect(sent()).toHaveLength(2);
  socket().deliver({ type: 'conversation-message', factionId: 'one', peerId: 'two', message: saved(first.requestId) });
  expect(client.getSnapshot().conversations.pending).toHaveLength(1);
  await vi.advanceTimersByTimeAsync(15_000);
  const failed = client.getSnapshot().conversations.pending[0]!;
  expect(failed.delivery.state).toBe('failed');
  client.conversations.retry(failed.request.requestId);
  expect(sent().at(-1)).toEqual(failed.request);
});

test('a rejected message stays Failed with its reason across a reconnect and is not resent', async () => {
  const client = await connect();
  client.conversations.submit({ peerId: 'two', text: 'A plan' });
  socket().deliver({ type: 'rejected', requestId: sent()[0]!.requestId, message: 'Conversations are closed.' });
  socket().close();
  await vi.advanceTimersByTimeAsync(15_000);
  socket().open();
  authorize();
  await vi.advanceTimersByTimeAsync(15_000);
  expect(sent()).toHaveLength(0);
  const [failed] = client.getSnapshot().conversations.pending;
  expect(failed?.delivery).toEqual({ state: 'failed', error: 'Conversations are closed.' });
});

test.each(['neutral', 'seat-2'])(
  'discards old private history and queued sends when reconnect assigns %s',
  async (viewerSeat) => {
    const client = await connect();
    client.conversations.load({ peerId: 'two' });
    const request = socket().sent.find((entry) => entry.type === 'conversation-history')!;
    socket().deliver({
      ...request,
      type: 'conversation-history',
      factionId: 'one',
      peerId: 'two',
      before: Number.MAX_SAFE_INTEGER,
      entries: [saved('saved')],
      more: false,
    } as ServerMessage);
    expect(client.getSnapshot().conversations.pages.two?.entries).toHaveLength(1);
    socket().close();
    client.conversations.submit({ peerId: 'two', text: 'Never send under a different faction' });
    expect(client.getSnapshot().conversations.pages).toEqual({});
    await vi.advanceTimersByTimeAsync(1000);
    socket().open();
    authorize({ ...viewer, viewerSeat });
    expect(sent()).toHaveLength(0);
    expect(client.getSnapshot().conversations.pending).toEqual([]);
    expect(client.getSnapshot().conversations.pages).toEqual({});
  }
);

test('clears private history immediately on a live seat change and an identity scrub', async () => {
  const client = await connect();
  socket().deliver({
    type: 'conversations',
    factionId: 'one',
    generation: 0,
    entries: [{ peerId: 'two', latest: 1, unread: 1, cleared: 0 }],
  });
  client.conversations.load({ peerId: 'two' });
  const request = socket().sent.find((entry) => entry.type === 'conversation-history')!;
  socket().deliver({
    ...request,
    type: 'conversation-history',
    factionId: 'one',
    peerId: 'two',
    before: Number.MAX_SAFE_INTEGER,
    entries: [saved('saved')],
    more: false,
  } as ServerMessage);
  expect(client.getSnapshot().conversations.pages.two?.entries).toHaveLength(1);
  expect(socket().sent.some((entry) => entry.type === 'conversation-read')).toBe(false);
  socket().deliver({
    type: 'conversations',
    factionId: 'one',
    generation: 1,
    entries: [{ peerId: 'two', latest: 1, unread: 1, cleared: 0 }],
  });
  expect(client.getSnapshot().conversations.pages).toEqual({});
  client.conversations.submit({ peerId: 'two', text: 'A plan' });
  authorize({ ...viewer, viewerSeat: 'neutral' });
  /* Without a faction the viewer reads the table's chat as a spectator, with nothing of the faction's kept. */
  expect(client.getSnapshot().conversations.context).toMatchObject({ factionId: '@spectators', spectating: true });
  expect(client.getSnapshot().conversations.pages).toEqual({});
  expect(client.getSnapshot().conversations.pending).toEqual([]);
});

test('a spectator reads the table chat only, counts what is new on the page, and never writes, reads or clears on the room', async () => {
  const client = await connect();
  authorize({ ...viewer, viewerSeat: 'neutral' });
  const { conversations } = client;
  expect(conversations.reaches('@table')).toBe(true);
  expect(conversations.reaches('one')).toBe(false);
  socket().deliver({
    type: 'conversations',
    factionId: '@spectators',
    generation: 0,
    entries: [{ peerId: '@table', latest: 1, unread: 0, cleared: 0 }],
  });
  conversations.load({ peerId: '@table' });
  const request = socket().sent.find((entry) => entry.type === 'conversation-history')!;
  expect(request).toMatchObject({ factionId: '@spectators', peerId: '@table' });
  socket().deliver({
    ...request,
    type: 'conversation-history',
    entries: [saved('first')],
    more: false,
  } as ServerMessage);
  expect(client.getSnapshot().conversations.pages['@table']?.entries).toHaveLength(1);
  const heard: string[] = [];
  conversations.subscribeMessages((_peer, message) => heard.push(message.requestId));
  const live = (sequence: number, extra = {}) =>
    socket().deliver({
      type: 'conversation-message',
      factionId: '@spectators',
      peerId: '@table',
      message: { ...saved(`live-${sequence}`), sequence, senderFactionId: 'two', ...extra },
    });
  live(2);
  live(3, { text: '', author: '', whisperTo: 'one' });
  expect(heard).toEqual(['live-2', 'live-3']);
  /* A whisper notice is never unread, as for a faction. */
  expect(client.getSnapshot().conversations.summaries[0]?.unread).toBe(1);
  socket().deliver({
    type: 'conversations',
    factionId: '@spectators',
    generation: 0,
    entries: [{ peerId: '@table', latest: 3, unread: 0, cleared: 0 }],
  });
  expect(client.getSnapshot().conversations.summaries[0]).toMatchObject({ latest: 3, unread: 1 });
  conversations.read({ peerId: '@table', through: 3 });
  expect(client.getSnapshot().conversations.summaries[0]?.unread).toBe(0);
  expect(conversations.submit({ peerId: '@table', text: 'Hello' })).toBe(false);
  expect(conversations.clearChat({ peerId: '@table' })).toBeUndefined();
  /* Nothing is owed to the automatic clear at a new turn, as a spectator never clears. */
  expect(conversations.clearAllChats({ ownView: true })).toEqual({});
  expect(conversations.clearable()).toBe(false);
  expect(
    socket().sent.filter((entry) =>
      ['conversation-send', 'conversation-read', 'conversation-clear'].includes(entry.type)
    )
  ).toEqual([]);
});

test('a forward wall-clock jump leaves a sent message and a history load waiting', async () => {
  const client = await connect();
  client.conversations.submit({ peerId: 'two', text: 'A plan' });
  client.conversations.load({ peerId: 'two' });
  vi.setSystemTime(Date.now() + 60_000);
  await vi.advanceTimersByTimeAsync(1000);
  const { pending, pages } = client.getSnapshot().conversations;
  expect(pending.map((entry) => entry.delivery.state)).toEqual(['sent']);
  expect(pages.two?.load.state).toBe('loading');
});

test('offers history retry after a response is lost and ignores the late page', async () => {
  const client = await connect();
  client.conversations.load({ peerId: 'two' });
  const request = socket().sent.find((entry) => entry.type === 'conversation-history')!;
  await vi.advanceTimersByTimeAsync(15_000);
  expect(client.getSnapshot().conversations.pages.two?.load).toEqual({
    state: 'failed',
    error: 'History could not load. Try again.',
    before: Number.MAX_SAFE_INTEGER,
  });
  client.conversations.load({ peerId: 'two' });
  socket().deliver({
    ...request,
    type: 'conversation-history',
    factionId: 'one',
    peerId: 'two',
    before: Number.MAX_SAFE_INTEGER,
    entries: [saved('late')],
    more: false,
  } as ServerMessage);
  expect(client.getSnapshot().conversations.pages.two?.entries).toEqual([]);
});

test('retries the earlier conversation page after a refusal or timeout, retaining the messages already loaded', async () => {
  const client = await connect();
  const historyRequests = () => socket().sent.filter((entry) => entry.type === 'conversation-history');
  client.conversations.load({ peerId: 'two' });
  const first = historyRequests().at(-1)!;
  socket().deliver({
    ...first,
    entries: [{ ...saved('latest'), sequence: 101 }],
    more: true,
  });
  client.conversations.load({ peerId: 'two', before: 101 });
  const older = historyRequests().at(-1)!;
  socket().deliver({ type: 'rejected', requestId: older.requestId, message: 'History temporarily unavailable.' });
  client.conversations.load({ peerId: 'two' });
  expect(historyRequests().at(-1)).toMatchObject({ before: 101 });
  await vi.advanceTimersByTimeAsync(15_000);
  client.conversations.load({ peerId: 'two' });
  const retry = historyRequests().at(-1)!;
  expect(retry).toMatchObject({ before: 101 });
  socket().deliver({ ...retry, entries: [{ ...saved('earlier'), sequence: 51 }], more: true });
  expect(client.getSnapshot().conversations.pages.two?.entries.map((entry) => entry.sequence)).toEqual([51, 101]);
});

test('a snapshot that changes nothing the conversations show keeps their view, and a renamed peer replaces it', async () => {
  const client = await connect();
  client.conversations.submit({ peerId: 'two', text: 'A plan' });
  const shown = client.getSnapshot().conversations;
  const view = (next: GameSnapshot) =>
    socket().deliver({ type: 'view', viewer, epoch: 'epoch', snapshot: next, carries: [], pointers: [] });

  view({ ...structuredClone(snapshot), revision: 1 });
  expect(client.getSnapshot().conversations).toBe(shown);

  const renamed = structuredClone(snapshot);
  renamed.roster!.seats[1]!.faction!.name = 'Renamed';
  view({ ...renamed, revision: 2 });
  expect(client.getSnapshot().conversations).not.toBe(shown);
  expect(client.getSnapshot().conversations.context?.peers).toEqual([{ id: 'two', name: 'Renamed', color: 'blue' }]);
  expect(client.getSnapshot().conversations.pending).toBe(shown.pending);
});

test('recall chat clears messages, drafts and queued sends on close while preserving ordinary drafts', async () => {
  const client = await connect();
  const recall = {
    id: 'recall-one',
    step: 0,
    context: 'Setup',
    proposer: { name: 'One', seat: 'seat-1' },
    openedAt: 1,
    threshold: 1,
    ballots: [{ name: 'One', seat: 'seat-1', choice: 'review' as const }],
    startedAt: 1,
  };
  const deliver = (review: typeof recall | null, revision: number) =>
    socket().deliver({
      type: 'view',
      viewer,
      epoch: 'epoch',
      snapshot: { ...snapshot, revision, review },
      carries: [],
      pointers: [],
    });
  socket().close();
  expect(client.conversations.submit({ peerId: '@table', text: 'Queued before recall' })).toBe(true);
  await vi.advanceTimersByTimeAsync(1000);
  socket().open();
  deliver(recall, 1);
  expect(sent()).toEqual([]);
  const peerId = '@recall:recall-one';
  client.conversations.load({ peerId });
  const request = socket()
    .sent.filter((message) => message.type === 'conversation-history')
    .at(-1)!;
  socket().deliver({ ...request, entries: [saved('earlier')], more: false });
  client.conversations.drafts.set(`one:${peerId}`, 'Temporary draft');
  client.conversations.drafts.set('one:two', 'Normal draft');
  expect(client.conversations.submit({ peerId: '@table', text: 'Not the recall chat' })).toBe(false);
  expect(client.conversations.submit({ peerId, text: 'Temporary pending message' })).toBe(true);
  expect(client.conversations.unconfirmed()).toHaveLength(1);
  expect(client.conversations.unconfirmed()[0]?.text).toBe('Queued before recall');
  expect(client.getSnapshot().conversations.pages[peerId]?.entries).toHaveLength(1);
  deliver(null, 2);
  expect(client.getSnapshot().conversations.pages[peerId]).toBeUndefined();
  expect(client.getSnapshot().conversations.pending).toHaveLength(1);
  expect(sent().at(-1)).toMatchObject({ peerId: '@table', text: 'Queued before recall' });
  expect(client.conversations.drafts.has(`one:${peerId}`)).toBe(false);
  expect(client.conversations.drafts.get('one:two')).toBe('Normal draft');
  socket().deliver({ type: 'conversation-message', factionId: 'one', peerId, message: saved('late') });
  expect(client.getSnapshot().conversations.pages[peerId]).toBeUndefined();
  expect(client.conversations.reaches(peerId)).toBe(false);
});

test('clearing a chat hides it at once, other tabs drop it with their summaries, and a refusal brings it back', async () => {
  const client = await connect();
  const summaries = (cleared: number) =>
    socket().deliver({
      type: 'conversations',
      factionId: 'one',
      generation: 0,
      entries: [{ peerId: 'two', latest: 2, unread: 0, cleared }],
    });
  const loadHistory = () => {
    client.conversations.load({ peerId: 'two' });
    const request = socket()
      .sent.filter((entry) => entry.type === 'conversation-history')
      .at(-1)!;
    socket().deliver({
      ...request,
      type: 'conversation-history',
      factionId: 'one',
      peerId: 'two',
      before: Number.MAX_SAFE_INTEGER,
      entries: [
        { ...saved('first'), sequence: 1 },
        { ...saved('second'), sequence: 2 },
      ],
      more: false,
    } as ServerMessage);
  };
  summaries(0);
  loadHistory();
  expect(client.conversations.clearable()).toBe(true);
  client.conversations.clearAllChats();
  const clear = socket().sent.find((entry) => entry.type === 'conversation-clear')!;
  expect(clear).toMatchObject({ factionId: 'one', peerId: 'two', through: 2 });
  expect(client.getSnapshot().conversations.pages.two?.entries).toEqual([]);
  socket().deliver({ type: 'rejected', requestId: clear.requestId, message: 'This message is not available.' });
  expect(client.getSnapshot().conversations.pages.two).toBeUndefined();
  /* Another tab of the same faction cleared through the first message. */
  loadHistory();
  summaries(1);
  expect(client.getSnapshot().conversations.pages.two?.entries.map((entry) => entry.sequence)).toEqual([2]);
  summaries(2);
  expect(client.conversations.clearable()).toBe(false);
});

test('a cleared message stays cleared when a retried send or a history page brings it back', async () => {
  const client = await connect();
  socket().deliver({
    type: 'conversations',
    factionId: 'one',
    generation: 0,
    entries: [{ peerId: 'two', latest: 2, unread: 0, cleared: 2 }],
  });
  expect(client.conversations.submit({ peerId: 'two', text: 'Sent before the other tab cleared' })).toBe(true);
  const send = socket()
    .sent.filter((entry) => entry.type === 'conversation-send')
    .at(-1)!;
  client.conversations.load({ peerId: 'two' });
  const request = socket()
    .sent.filter((entry) => entry.type === 'conversation-history')
    .at(-1)!;
  socket().deliver({
    ...request,
    type: 'conversation-history',
    factionId: 'one',
    peerId: 'two',
    before: Number.MAX_SAFE_INTEGER,
    entries: [{ ...saved('cleared-elsewhere'), sequence: 1 }],
    more: false,
  } as ServerMessage);
  expect(client.getSnapshot().conversations.pages.two?.entries).toEqual([]);
  /* The room answers the retried send with the message it saved before the clear. */
  socket().deliver({
    type: 'conversation-message',
    factionId: 'one',
    peerId: 'two',
    message: { ...saved(send.requestId), sequence: 2 },
  });
  expect(client.getSnapshot().conversations.pages.two?.entries).toEqual([]);
  expect(client.getSnapshot().conversations.pending).toEqual([]);
});

test('clearing every chat names the position meant for each one, even when the clear cannot go out yet', () => {
  /* The table is resyncing, so the transport refuses every request until it is ready again. */
  let ready = false;
  const sent: unknown[] = [];
  const conversations = new ConversationSession(
    (request) => ready && sent.push(request) > 0,
    () => {},
    () => 0
  );
  conversations.authority(snapshot, viewer);
  conversations.receive({
    type: 'conversations',
    factionId: 'one',
    generation: 0,
    entries: [
      { peerId: 'two', latest: 4, unread: 0, cleared: 0 },
      { peerId: '@table', latest: 2, unread: 0, cleared: 2 },
    ],
  });
  expect(conversations.clearAllChats()).toEqual({ two: 4 });
  /* The chat reads as cleared at once, and the clear goes out once the table is ready. */
  expect(conversations.clearedThrough('two')).toBe(4);
  expect(conversations.clearChat({ peerId: 'two' })).toBeUndefined();
  ready = true;
  conversations.tick();
  expect(sent).toEqual([expect.objectContaining({ type: 'conversation-clear', peerId: 'two', through: 4 })]);
  conversations.tick();
  expect(sent).toHaveLength(1);
});

test('a clear of this view alone, lost with the connection, never goes out again as one for both sides', async () => {
  const client = await connect();
  const summaries = () =>
    socket().deliver({
      type: 'conversations',
      factionId: 'one',
      generation: 0,
      entries: [{ peerId: 'two', latest: 2, unread: 0, cleared: 0 }],
    });
  summaries();
  client.conversations.clearAllChats({ ownView: true });
  socket().close();
  await vi.advanceTimersByTimeAsync(1000);
  socket().open();
  authorize();
  summaries();
  expect(socket().sent.filter((entry) => entry.type === 'conversation-clear')).toEqual([
    expect.objectContaining({ peerId: 'two', through: 2, ownView: true }),
  ]);
});

test('a clear lost with the connection goes out again once the summaries are back', async () => {
  const client = await connect();
  const summaries = (cleared: number) =>
    socket().deliver({
      type: 'conversations',
      factionId: 'one',
      generation: 0,
      entries: [{ peerId: 'two', latest: 2, unread: 0, cleared }],
    });
  summaries(0);
  client.conversations.clearChat({ peerId: 'two' });
  expect(socket().sent.filter((entry) => entry.type === 'conversation-clear')).toHaveLength(1);
  socket().close();
  await vi.advanceTimersByTimeAsync(1000);
  socket().open();
  authorize();
  summaries(0);
  expect(socket().sent.filter((entry) => entry.type === 'conversation-clear')).toEqual([
    expect.objectContaining({ peerId: 'two', through: 2 }),
  ]);
  summaries(2);
  expect(client.conversations.clearedThrough('two')).toBe(2);
});

test("another faction's message is heard once as it arrives, in any order; the viewer's own messages are not", async () => {
  const client = await connect();
  const heard: [string, string][] = [];
  client.conversations.subscribeMessages((peerId, message) => heard.push([peerId, message.text]));
  const from = (sequence: number, senderFactionId: string, text: string) => ({
    ...saved(`request-${sequence}`),
    sequence,
    senderFactionId,
    text,
  });
  socket().deliver({ type: 'conversation-message', factionId: 'one', peerId: 'two', message: from(1, 'two', 'Hi') });
  socket().deliver({ type: 'conversation-message', factionId: 'one', peerId: 'two', message: from(1, 'two', 'Hi') });
  socket().deliver({ type: 'conversation-message', factionId: 'one', peerId: 'two', message: from(2, 'one', 'Mine') });
  socket().deliver({
    type: 'conversation-message',
    factionId: 'one',
    peerId: '@table',
    message: from(3, 'two', '@One'),
  });
  expect(heard).toEqual([
    ['two', 'Hi'],
    ['@table', '@One'],
  ]);
});

test('the other side erasing a private chat drops its messages here, keeps the erase notice, and is never heard as a message', async () => {
  const client = await connect();
  const heard: string[] = [];
  client.conversations.subscribeMessages((_peerId, message) => heard.push(message.text));
  socket().deliver({
    type: 'conversations',
    factionId: 'one',
    generation: 0,
    entries: [{ peerId: 'two', latest: 2, unread: 0, cleared: 0 }],
  });
  client.conversations.load({ peerId: 'two' });
  const request = socket()
    .sent.filter((entry) => entry.type === 'conversation-history')
    .at(-1)!;
  socket().deliver({
    ...request,
    type: 'conversation-history',
    factionId: 'one',
    peerId: 'two',
    before: Number.MAX_SAFE_INTEGER,
    entries: [
      { ...saved('first'), sequence: 1 },
      { ...saved('second'), sequence: 2, senderFactionId: 'two' },
    ],
    more: false,
  } as ServerMessage);
  /* As the room sends an erase: the notice, then summaries cleared through the last erased message. */
  socket().deliver({
    type: 'conversation-message',
    factionId: 'one',
    peerId: 'two',
    message: { ...saved('erase-2'), sequence: 3, senderFactionId: 'two', author: 'Two', text: '', erased: true },
  });
  socket().deliver({
    type: 'conversations',
    factionId: 'one',
    generation: 0,
    entries: [{ peerId: 'two', latest: 3, unread: 1, cleared: 2 }],
  });
  expect(client.getSnapshot().conversations.pages.two?.entries).toEqual([
    expect.objectContaining({ sequence: 3, erased: true }),
  ]);
  expect(heard).toEqual([]);
});

test('says whether a private message is announced to the table by the live stage the room goes by', () => {
  const conversations = new ConversationSession(
    () => true,
    () => {},
    () => 0
  );
  conversations.authority(snapshot, viewer);
  expect(conversations.view().context?.announced).toBeUndefined();
  conversations.authority({ ...snapshot, announceWhispers: true }, viewer);
  expect(conversations.view().context?.announced).toBe(true);
  conversations.authority({ ...snapshot, announceWhispers: true, stage: 'finished' }, viewer);
  expect(conversations.view().context?.announced).toBeUndefined();
});
