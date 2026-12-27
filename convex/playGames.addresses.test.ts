/* @vitest-environment edge-runtime */
import { describe, expect, test } from 'vite-plus/test';

import { GUEST_PASS } from '../src/shared/play/seatPass';
import { api } from './_generated/api';
import { applicationTriggers } from './lib/applicationTriggers';
import { playPerson, playRuleset, playTest } from './play.test.fixture';

async function world() {
  const t = playTest();
  const seeded = await t.run(async (rawCtx) => {
    /* Through the write triggers, so the game gets the entry projection its address resolves through. */
    const ctx = applicationTriggers.wrapDB(rawCtx);
    const person = await playPerson(ctx, 'Player');
    const rulesetId = await playRuleset(ctx, person.userId);
    const gameId = await ctx.db.insert('play_games', {
      name: 'Hidden Sietch',
      slug: 'hidden-sietch',
      ruleset_id: rulesetId,
      creator_id: person.userId,
      minimum_players: 2,
      state: 'pending',
      secret: 'private-secret',
      attempt_id: 'private-attempt',
      created_at: 0,
      provision_expires_at: 100,
    });
    return { ...person, gameId };
  });
  return { t, ...seeded, player: t.withIdentity({ subject: seeded.subject }) };
}

describe('Game directory addresses', () => {
  const directory = api.playGameDirectory;
  test.each(['pending', 'expired', 'ready'] as const)(
    'an address in any letter case finds the authorized %s game',
    async (state) => {
      const { t, player, gameId } = await world();
      await t.run(async (ctx) => applicationTriggers.wrapDB(ctx).db.patch(gameId, { state }));
      const bySlug = await player.query(directory.getGameByAddress, { address: 'hidden-sietch' });
      expect(await player.query(directory.getGameByAddress, { address: 'Hidden-Sietch' })).toEqual(bySlug);
      expect(bySlug).toMatchObject({
        gameId,
        name: 'Hidden Sietch',
        slug: 'hidden-sietch',
        status: { pending: 'preparing', expired: 'unavailable', ready: 'ready' }[state],
      });
      expect(bySlug).not.toHaveProperty('secret');
      expect(bySlug).not.toHaveProperty('attempt_id');
    }
  );

  test('a game ID is no address', async () => {
    const { player, gameId } = await world();
    expect(await player.query(directory.getGameByAddress, { address: gameId })).toEqual({ status: 'not_found' });
  });

  test('a signed-out visitor resolves an address to watch it, and an inactive account learns no address metadata', async () => {
    const { t, player, userId, gameId } = await world();
    await t.run(async (ctx) => applicationTriggers.wrapDB(ctx).db.patch(gameId, { state: 'ready' }));
    /* The guest pass seats nobody and proves nothing; the room admits them only to watch. */
    expect(await t.query(directory.getGameByAddress, { address: 'hidden-sietch' })).toMatchObject({
      status: 'ready',
      slug: 'hidden-sietch',
      pass: GUEST_PASS,
    });
    expect(await t.query(directory.getGameByAddress, { address: 'unknown' })).toEqual({ status: 'not_found' });
    await t.run(async (ctx) => ctx.db.patch(userId, { account_state: 'deleted' }));
    expect(await player.query(directory.getGameByAddress, { address: 'hidden-sietch' })).toEqual({
      status: 'sign_in_required',
    });
  });

  test('reserved and unknown addresses, and denied hosted fixtures, reveal no game', async () => {
    const { t, player, gameId } = await world();
    for (const address of ['create', 'demo', 'hosted', 'unknown']) {
      expect(await player.query(directory.getGameByAddress, { address })).toEqual({ status: 'not_found' });
    }
    await t.run(async (ctx) =>
      applicationTriggers.wrapDB(ctx).db.patch(gameId, { ruleset_id: undefined, fixture_key: 'hosted' })
    );
    expect(await player.query(directory.getGameByAddress, { address: 'hidden-sietch' })).toEqual({
      status: 'not_found',
    });
  });
});
