/* @vitest-environment edge-runtime */

import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';

import { api, internal } from './_generated/api';
import type { Id } from './_generated/dataModel';
import { playPerson } from './play.test.fixture';
import type { playTest } from './play.test.fixture';
import { configureDiscord, discordStub, voiceWorld } from './playDiscord.test.fixture';
import { transactionNow } from './testClock.test.fixture';

type TestWorld = ReturnType<typeof playTest>;
type Administrator = ReturnType<TestWorld['withIdentity']>;

beforeEach(() => {
  vi.useFakeTimers();
  configureDiscord();
});
afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

async function administrator(t: TestWorld) {
  const person = await t.run(async (ctx) => await playPerson(ctx, 'Moderator', { isAdmin: true }));
  return t.withIdentity({ subject: person.subject });
}

async function banOwnedGames(t: TestWorld, admin: Administrator, sourceUserId: Id<'users'>) {
  const { operationId } = await admin.mutation(api.accountDeletion.adminBan, {
    sourceUserId,
    replacementUserId: null,
  });
  await t.mutation(internal.playDeletion.queueBanGames, { operationId });
  return operationId;
}

test.each(['ban', 'discard'] as const)('pending voice creation is cancelled after %s', async (removal) => {
  const discord = discordStub();
  const world = await voiceWorld();
  expect(await world.channel()).toMatchObject({ state: 'pending' });

  if (removal === 'ban') {
    await banOwnedGames(world.t, await administrator(world.t), world.identity.userId);
  } else {
    await world.publish(2, world.summary(undefined, { stage: 'discarded' }));
  }
  await world.reconcile();
  expect(await world.channel()).toMatchObject({ state: 'deleted' });
  expect(discord.calls).toEqual([]);
});

test('a ready channel is deleted after a ban before the game cleanup runs', async () => {
  const discord = discordStub();
  const world = await voiceWorld();
  await world.reconcile();
  const admin = await administrator(world.t);
  await admin.mutation(api.accountDeletion.adminBan, {
    sourceUserId: world.identity.userId,
    replacementUserId: null,
  });
  expect(await world.t.run((ctx) => ctx.db.get(world.gameId))).toMatchObject({ state: 'ready' });

  await world.reconcile();

  expect(await world.channel()).toMatchObject({ state: 'deleted' });
  expect(discord.calls.filter((call) => call.method === 'DELETE')).toHaveLength(1);
});

function banDuringCreateAndFailFirstDelete(
  discord: ReturnType<typeof discordStub>,
  world: Awaited<ReturnType<typeof voiceWorld>>,
  admin: Administrator
) {
  const normal = discord.fetch.getMockImplementation()!;
  const race: { operationId?: Id<'account_deletion_operations'>; deleteAttempts: number } = { deleteAttempts: 0 };
  discord.fetch.mockImplementation(async (input, options) => {
    if (options?.method === 'DELETE' && race.deleteAttempts++ === 0) {
      return Response.json({}, { status: 503 });
    }
    const response = await normal(input, options);
    if (input === 'https://discord.com/api/v10/guilds/100/channels' && options?.method === 'POST') {
      race.operationId = await banOwnedGames(world.t, admin, world.identity.userId);
    }
    return response;
  });
  return race;
}

test('a channel ID returned after ban survives a failed delete and never gains an invite', async () => {
  const discord = discordStub();
  const world = await voiceWorld();
  const admin = await administrator(world.t);
  const race = banDuringCreateAndFailFirstDelete(discord, world, admin);

  await world.reconcile();
  expect(race.operationId).toBeDefined();
  expect(await world.channel()).toMatchObject({
    state: 'pending',
    channel_id: '300',
    ban_operation_id: race.operationId,
    next_attempt_at: transactionNow(),
  });
  expect(race.deleteAttempts).toBe(0);
  expect((await world.channel())?.invite_url).toBeUndefined();
  await world.reconcile();
  expect(await world.channel()).toMatchObject({
    state: 'deleting',
    channel_id: '300',
    ban_operation_id: race.operationId,
  });
  expect((await world.channel())?.invite_url).toBeUndefined();
  vi.setSystemTime((await world.channel())!.next_attempt_at);
  await world.reconcile();

  expect(await world.channel()).toMatchObject({
    state: 'deleted',
    channel_id: '300',
    ban_operation_id: race.operationId,
  });
  expect(race.deleteAttempts).toBe(2);
  expect(discord.calls.filter((call) => call.path.endsWith('/invites'))).toEqual([]);
  expect(discord.calls.filter((call) => call.method === 'POST' && call.path === '/guilds/100/channels')).toHaveLength(
    1
  );
});

test('banning a merged owner removes the transferred game and voice channel under its original actor', async () => {
  const discord = discordStub();
  const world = await voiceWorld();
  await world.reconcile();
  const admin = await administrator(world.t);
  const target = await world.t.run(async (ctx) => await playPerson(ctx, 'Retained'));
  const mergeId = await admin.mutation(api.accounts.merge, {
    sourceUserId: world.identity.userId,
    targetUserId: target.userId,
  });
  for (let batch = 0; batch < 100; batch += 1) {
    const merge = await world.t.run(async (ctx) => await ctx.db.get(mergeId));
    if (merge?.state === 'completed') {
      break;
    }
    await world.t.mutation(internal.accounts.advanceBatch, { operationId: mergeId });
  }
  expect(await world.t.run(async (ctx) => await ctx.db.get(mergeId))).toMatchObject({ state: 'completed' });
  expect(await world.t.run(async (ctx) => await ctx.db.get(world.gameId))).toMatchObject({
    creator_id: target.userId,
    creator_actor_id: world.identity.userId,
  });
  expect(await world.channel()).toMatchObject({ state: 'ready' });

  const operationId = await banOwnedGames(world.t, admin, target.userId);
  await world.reconcile();
  expect(await world.channel()).toMatchObject({
    state: 'deleted',
    ban_operation_id: operationId,
  });
  expect(await world.t.run(async (ctx) => await ctx.db.get(world.gameId))).toMatchObject({
    creator_id: target.userId,
    creator_actor_id: world.identity.userId,
    state: 'expired',
    ban_operation_id: operationId,
  });
  expect(
    await world.t.withIdentity({ subject: world.spectator.subject }).query(api.playGameDirectory.getGameByAddress, {
      address: 'quiet-sietch',
    })
  ).toEqual({ status: 'not_found' });
  expect(discord.calls.filter((call) => call.method === 'DELETE' && call.path === '/channels/300')).toHaveLength(1);
});
