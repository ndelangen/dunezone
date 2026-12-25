/// <reference types="vite/client" />
// @vitest-environment edge-runtime

import { afterEach, beforeEach, describe, expect, test, vi } from 'vite-plus/test';

import { internal } from './_generated/api';
import { applicationTest } from './application.test.fixture';
import { insertPendingGame } from './lib/playProvisioningSchedule';

/* A game row with its room credential: the export reads nothing else. */
async function game() {
  const t = applicationTest();
  const created = await t.run(async (ctx) => {
    const stamp = new Date().toISOString();
    const userId = await ctx.db.insert('users', { account_state: 'active' });
    const rulesetId = await ctx.db.insert('rulesets', {
      name: 'Classic',
      slug: 'classic',
      about: '',
      created_at: stamp,
      updated_at: stamp,
      owner_id: userId,
      group_id: null,
      is_deleted: false,
    });
    return await insertPendingGame(ctx, { ruleset_id: rulesetId, minimum_players: 4, creator_id: userId });
  });
  return { t, ...created };
}

beforeEach(() => {
  vi.stubEnv('SITE_URL', 'https://dune.zone');
  vi.stubEnv('PLAY_SERVICE_URL', 'https://dune.zone');
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("An operator's game export", () => {
  test("asks the game's own room with its credential and hands back the room's answer", async () => {
    const { t, gameId, secret } = await game();
    const fetch = vi.fn(async () => new Response('{"format":"dunezone-game-report-v1"}', { status: 200 }));
    vi.stubGlobal('fetch', fetch);

    expect(await t.action(internal.playAdmin.exportGame, { gameId })).toBe('{"format":"dunezone-game-report-v1"}');
    expect(fetch).toHaveBeenCalledWith(
      `https://dune.zone/__play/games/${gameId}/export`,
      expect.objectContaining({ method: 'POST', body: JSON.stringify({ gameId, secret }), redirect: 'error' })
    );
  });

  test('answers null when the room refuses', async () => {
    const { t, gameId } = await game();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('', { status: 403 }))
    );

    expect(await t.action(internal.playAdmin.exportGame, { gameId })).toBeNull();
  });
});
