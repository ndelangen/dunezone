import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';

import { FEEDBACK_MAX_LENGTH } from '../src/shared/play/feedback';
import { api } from './_generated/api';
import { applicationTest } from './application.test.fixture';

const ISSUE = 'https://github.com/ndelangen/dunezone/issues/7';

/* Sending schedules the issue, so time only moves when a test says so. */
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv('SITE_URL', 'https://dune.zone');
  vi.stubEnv('PLAY_SERVICE_URL', 'https://dune.zone');
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const firstPage = { paginationOpts: { numItems: 25, cursor: null } };

async function people() {
  const t = applicationTest();
  const ids = await t.run(async (ctx) => {
    const now = new Date().toISOString();
    const player = await ctx.db.insert('users', { account_state: 'active', name: 'Player', isAdmin: false });
    await ctx.db.insert('profiles', {
      user_id: player,
      account_state: 'active',
      slug: 'player',
      username: 'Player',
      created_at: now,
      updated_at: now,
    });
    return { player, admin: await ctx.db.insert('users', { account_state: 'active', name: 'Admin', isAdmin: true }) };
  });
  return { t, player: t.withIdentity({ subject: ids.player }), admin: t.withIdentity({ subject: ids.admin }) };
}

test('an admin reads what a player sent, with their name, and deletes it once dealt with', async () => {
  const { player, admin } = await people();
  await player.mutation(api.playFeedback.send, { kind: 'idea', text: '  A second board.  ' });
  const { page } = await admin.query(api.playFeedback.list, firstPage);
  expect(page).toMatchObject([
    { kind: 'idea', text: 'A second board.', sentBy: { slug: 'player', username: 'Player' } },
  ]);
  await admin.mutation(api.playFeedback.remove, { feedbackId: page[0]!.id });
  await expect(admin.query(api.playFeedback.list, firstPage)).resolves.toMatchObject({ page: [] });
});

test('only an admin reads or deletes feedback, and only an account sends it', async () => {
  const { t, player, admin } = await people();
  await expect(t.mutation(api.playFeedback.send, { kind: 'idea', text: 'Hello.' })).rejects.toThrow();
  await player.mutation(api.playFeedback.send, { kind: 'praise', text: 'The storm.' });
  await expect(player.query(api.playFeedback.list, firstPage)).rejects.toThrow();
  const { page } = await admin.query(api.playFeedback.list, firstPage);
  await expect(player.mutation(api.playFeedback.remove, { feedbackId: page[0]!.id })).rejects.toThrow();
});

test('empty and overlong feedback is refused, and so is more than twenty a day', async () => {
  const { player } = await people();
  const send = (text: string) => player.mutation(api.playFeedback.send, { kind: 'friction', text });
  await expect(send('   ')).rejects.toThrow('Write your feedback first.');
  await expect(send('a'.repeat(FEEDBACK_MAX_LENGTH + 1))).rejects.toThrow('characters');
  for (let sent = 0; sent < 20; sent++) {
    await send(`Thought ${sent}`);
  }
  await expect(send('One more')).rejects.toThrow('enough feedback for one day');
});

test('a message becomes a GitHub issue: the Worker reads it once with its claim, and never learns who sent it', async () => {
  const { t, player, admin } = await people();
  const taken: unknown[] = [];
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    const request = JSON.parse(init.body as string) as { feedbackId: string; claim: string };
    taken.push(await t.mutation(api.playFeedbackIssues.take, { ...request, claim: 'b'.repeat(64) }));
    taken.push(await t.mutation(api.playFeedbackIssues.take, request));
    taken.push(await t.mutation(api.playFeedbackIssues.take, request));
    return Response.json({ issueUrl: ISSUE });
  });
  await player.mutation(api.playFeedback.send, { kind: 'idea', text: 'A second board.', public: true });
  await t.finishAllScheduledFunctions(() => vi.runAllTimers());
  expect(taken).toEqual([null, { kind: 'idea', text: 'A second board.', sentAt: expect.any(Number) }, null]);
  await expect(admin.query(api.playFeedback.list, firstPage)).resolves.toMatchObject({ page: [{ issueUrl: ISSUE }] });
});

test('a page that promised privacy keeps the message off GitHub', async () => {
  const { t, player } = await people();
  const worker = vi.fn();
  vi.stubGlobal('fetch', worker);
  await player.mutation(api.playFeedback.send, { kind: 'idea', text: 'Between us.' });
  await t.finishAllScheduledFunctions(() => vi.runAllTimers());
  expect(worker).not.toHaveBeenCalled();
});

test('an issue that was not confirmed is asked for again, a bounded number of times', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const { t, player, admin } = await people();
  const worker = vi.fn(async () => new Response(null, { status: 429 }));
  vi.stubGlobal('fetch', worker);
  await player.mutation(api.playFeedback.send, { kind: 'idea', text: 'A second board.', public: true });
  await t.finishAllScheduledFunctions(() => vi.runAllTimers());
  expect(worker).toHaveBeenCalledTimes(5);
  await expect(admin.query(api.playFeedback.list, firstPage)).resolves.toMatchObject({ page: [{ issueUrl: null }] });
});

test('a message an admin deletes before its issue is open gets none', async () => {
  const { t, player, admin } = await people();
  const worker = vi.fn();
  vi.stubGlobal('fetch', worker);
  await player.mutation(api.playFeedback.send, { kind: 'idea', text: 'A second board.', public: true });
  const { page } = await admin.query(api.playFeedback.list, firstPage);
  await admin.mutation(api.playFeedback.remove, { feedbackId: page[0]!.id });
  await t.finishAllScheduledFunctions(() => vi.runAllTimers());
  expect(worker).not.toHaveBeenCalled();
});
