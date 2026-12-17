/* @vitest-environment edge-runtime */

import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';

import { verifySeatPass } from '../src/shared/play/seatPass';
import { api, internal } from './_generated/api';
import { applicationTriggers } from './lib/applicationTriggers';
import { enrolment, playGameEntry } from './lib/playSeatPass';
import { configureDiscord, discordStub, voiceWorld } from './playDiscord.test.fixture';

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

test('seated players and spectators get the same invite without connecting Discord', async () => {
  const discord = discordStub();
  const world = await voiceWorld();
  expect(await world.menu()).toMatchObject({ voice: null });
  await world.reconcile();
  const calls = discord.calls.length;
  const spectator = world.t.withIdentity({ subject: world.spectator.subject });
  const seated = await world.menu();
  const watching = await spectator.query(api.playGameDirectory.getGameByAddress, { address: 'quiet-sietch' });
  expect(seated).toMatchObject({ voice: { url: 'https://discord.gg/shared-room' } });
  expect(watching).toMatchObject({ voice: { url: 'https://discord.gg/shared-room' } });
  expect(discord.calls).toHaveLength(calls);
  expect(discord.calls.some((call) => /permissions|members/.test(call.path))).toBe(false);
  await world.t.run(async (ctx) => {
    for (const userId of [world.identity.userId, world.spectator.userId]) {
      const account = await ctx.db
        .query('authAccounts')
        .withIndex('userIdAndProvider', (q) => q.eq('userId', userId).eq('provider', 'discord'))
        .first();
      expect(account).toBeNull();
    }
  });
});

test('leaving a seat does not change the shared voice link or call Discord', async () => {
  const discord = discordStub();
  const world = await voiceWorld();
  await world.reconcile();
  const calls = discord.calls.length;
  await world.publish(2, world.summary([]));
  await world.reconcile();
  expect(await world.menu()).toMatchObject({ voice: { url: 'https://discord.gg/shared-room' } });
  expect(discord.calls).toHaveLength(calls);
});

test.each([false, undefined])(
  'a game without opt-in %s does not expose a retained room invite',
  async (discordVoice) => {
    const discord = discordStub();
    const world = await voiceWorld({ discordVoice: false });
    await world.t.run(async (ctx) => {
      await ctx.db.patch(world.gameId, { discord_voice: discordVoice });
      await ctx.db.insert('play_game_discord_channels', {
        game_id: world.gameId,
        guild_id: '100',
        category_ids: ['200'],
        channel_id: '300',
        invite_url: 'https://discord.gg/shared-room',
        state: 'ready',
        created_at: Date.now(),
        cleanup_at: Date.now() + 14 * 86_400_000,
        next_attempt_at: Date.now() + 14 * 86_400_000,
      });
    });
    expect(await world.channel()).toMatchObject({ state: 'ready' });
    expect(await world.menu()).toMatchObject({ voice: null });
    expect(discord.calls).toHaveLength(0);
  }
);

test('lobby summaries keep the admission projection stable until the voice availability changes', async () => {
  discordStub();
  const world = await voiceWorld();
  await world.reconcile();
  const entry = () => world.t.run((ctx) => playGameEntry(ctx, world.gameId));
  const before = await entry();
  const beforeChannel = await world.channel();
  expect(before).toMatchObject({ shows_voice: true, voice_invite: 'https://discord.gg/shared-room' });

  await world.publish(2, world.summary(undefined, { phase: 1, lastActivityAt: Date.now() + 2000 }));
  expect((await world.channel())?.cleanup_at).not.toBe(beforeChannel?.cleanup_at);
  expect(await entry()).toEqual(before);
  expect(await world.menu()).toMatchObject({ voice: { url: 'https://discord.gg/shared-room' } });

  await world.publish(3, world.summary([], { stage: 'finished', phase: null }));
  expect(await world.menu()).toMatchObject({ voice: null });
  await world.publish(4, world.summary());
  expect(await world.menu()).toMatchObject({ voice: { url: 'https://discord.gg/shared-room' } });

  await world.t.run(async (ctx) => {
    await ctx.db.delete('play_game_entries', before!._id);
  });
  expect(await world.menu()).toMatchObject({ voice: { url: 'https://discord.gg/shared-room' } });
  await world.t.mutation(internal.migrations.play_game_entries_v1, {});
  expect(await entry()).toMatchObject({ shows_voice: true, voice_invite: 'https://discord.gg/shared-room' });

  await world.t.run((ctx) => applicationTriggers.wrapDB(ctx).db.patch(world.gameId, { state: 'expired' }));
  expect(await world.menu()).toMatchObject({ status: 'unavailable' });
});

test('the admission projection preserves which actor a merged account plays as', async () => {
  const world = await voiceWorld({ discordVoice: false });
  const principal = world.identity.userId;
  const formerActor = world.spectator.userId;
  const readPass = async () => {
    const access = await world.menu();
    const pass = access.status === 'ready' && access.pass;
    return pass ? await verifySeatPass(world.credentials.secret, pass) : null;
  };
  expect(await world.player.mutation(api.playAdmission.enrolPlayer, { gameId: world.gameId })).toMatchObject({
    ok: true,
  });
  await world.t.run(async (ctx) => {
    const routing = await enrolment(ctx, world.gameId, principal);
    await ctx.db.patch('play_game_accounts', routing!._id, { actor_user_ids: [principal, formerActor] });
  });

  const seats = [formerActor, principal];
  await world.publish(2, world.summary(seats));
  expect(await readPass()).toMatchObject({ actorId: formerActor, principalId: principal });

  const entry = () => world.t.run((ctx) => playGameEntry(ctx, world.gameId));
  const before = await entry();
  await world.publish(3, world.summary(seats, { phase: 1 }));
  expect(await entry()).toEqual(before);
  expect(await readPass()).toMatchObject({ actorId: formerActor, principalId: principal });

  await world.publish(4, world.summary([principal, formerActor]));
  expect(await readPass()).toMatchObject({ actorId: principal, principalId: principal });
});
