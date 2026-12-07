/// <reference types="vite/client" />
// @vitest-environment edge-runtime

import { describe, expect, test } from 'vite-plus/test';

import type { PlayDirectorySummary } from '../src/shared/play/directory';
import { api } from './_generated/api';
import { playPerson, playRuleset, playTest } from './play.test.fixture';

async function world() {
  const t = playTest();
  const seeded = await t.run(async (ctx) => {
    const admin = await playPerson(ctx, 'Administrator', { isAdmin: true });
    const member = await playPerson(ctx, 'Member');
    return { admin, member, rulesetId: await playRuleset(ctx, admin.userId) };
  });
  const admin = t.withIdentity({ subject: seeded.admin.subject });
  const created = await admin.mutation(api.playGames.createGame, { rulesetId: seeded.rulesetId, minimumPlayers: 4 });
  if (!created.ok) {
    throw new Error('Game not created');
  }
  const game = (await t.run(async (ctx) => {
    await ctx.db.patch(created.gameId, { state: 'ready', confirmed_at: Date.now() });
    return await ctx.db.get(created.gameId);
  }))!;
  const publish = (summary: Partial<PlayDirectorySummary>) =>
    t.mutation(api.playDirectory.publishSummary, {
      gameId: game._id,
      secret: game.secret,
      sequence: Date.now(),
      summary: {
        stage: 'drafting',
        seatCount: 4,
        seats: [
          {
            seat: 'seat-1',
            userId: seeded.admin.userId,
            faction: { id: 'faction-atreides', name: 'Atreides', color: '#4B4C0D' },
          },
          { seat: 'seat-2', userId: seeded.member.userId, faction: null },
        ],
        phase: null,
        lastActivityAt: 1000,
        result: null,
        ...summary,
      },
    });
  return { t, game, publish };
}

describe('a game invite link shows anyone the game it invites to', () => {
  test('a game under way previews its name, ruleset, host and taken seats without a session', async () => {
    const { t, game, publish } = await world();
    await publish({});
    expect(await t.query(api.playInvites.preview, { address: game.slug.toUpperCase() })).toEqual({
      name: game.name,
      rulesetName: 'Classic',
      host: expect.any(String),
      seatCount: 4,
      seats: [{ faction: { id: 'faction-atreides', name: 'Atreides', color: '#4B4C0D' } }, { faction: null }],
    });
  });

  test('a ruleset name past the preview limit is cut to it', async () => {
    const { t, game, publish } = await world();
    await publish({});
    await t.run(async (ctx) => {
      await ctx.db.patch(game.ruleset_id!, { name: 'R'.repeat(300) });
    });
    const preview = await t.query(api.playInvites.preview, { address: game.slug });
    expect(preview?.rulesetName).toHaveLength(160);
  });

  test('an unknown address, a game with no summary yet and a finished game preview nothing', async () => {
    const { t, game, publish } = await world();
    expect(await t.query(api.playInvites.preview, { address: game.slug })).toBeNull();
    expect(await t.query(api.playInvites.preview, { address: 'no-such-game' })).toBeNull();
    expect(await t.query(api.playInvites.preview, { address: '../create' })).toBeNull();
    await publish({ stage: 'finished' });
    expect(await t.query(api.playInvites.preview, { address: game.slug })).toBeNull();
  });
});
