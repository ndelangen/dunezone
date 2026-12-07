/// <reference types="vite/client" />
// @vitest-environment edge-runtime

import migrationsTest from '@convex-dev/migrations/test';
import { afterEach, beforeEach, describe, expect, test } from 'vite-plus/test';

import { internal } from './_generated/api';
import { account, restoreAuthEnvironment, setup, stubAuthEnvironment } from './authAccount.test.fixture';

beforeEach(stubAuthEnvironment);
afterEach(restoreAuthEnvironment);

const STAMP = '2026-12-01T00:00:00.000Z';

async function legacyFixture() {
  const t = setup();
  migrationsTest.register(t);
  const user = await account(t, 'homepage-retirement', 'discord');
  const ids = await t.run(async (ctx) => {
    const operation = (fields: { homepage_cutoff_token?: string; homepage_cutoff_at?: number }) =>
      ctx.db.insert('account_deletion_operations', {
        kind: 'ban',
        source_user_id: user.userId,
        source_profile_id: user.profileId,
        replacement_user_id: null,
        state: 'completed',
        phase: 'complete',
        snapshot_kind: null,
        snapshot_cursor: null,
        retry_count: 0,
        error: null,
        created_at: STAMP,
        updated_at: STAMP,
        completed_at: STAMP,
        ...fields,
      });
    const ticket = await ctx.db.insert('homepage_tickets', {
      digest: 'a'.repeat(64),
      user_id: user.userId,
      session_id: user.sessionId,
      expires_at: 0,
    });
    return {
      ticket,
      /* A delivered cutoff keeps its stamp after the token is cleared, as production's bans do. */
      delivered: await operation({ homepage_cutoff_at: 1 }),
      pending: await operation({ homepage_cutoff_token: 'b'.repeat(64), homepage_cutoff_at: 2 }),
      /* Already in the retired shape, as a snapshot load replays it. */
      migrated: await operation({}),
    };
  });
  const operations = () =>
    t.run(async (ctx) => ({
      delivered: await ctx.db.get(ids.delivered),
      pending: await ctx.db.get(ids.pending),
      migrated: await ctx.db.get(ids.migrated),
    }));
  const migrate = async () => {
    await t.mutation(internal.migrations.homepage_tickets_delete_v1, {});
    await t.mutation(internal.migrations.homepage_cutoff_unset_v1, {});
  };
  return { t, ids, operations, migrate };
}

describe('the homepage demo table retirement', () => {
  test('deletes every ticket, unsets both cutoff fields, and a replay writes nothing', async () => {
    const f = await legacyFixture();
    const before = await f.operations();

    await f.migrate();
    expect(await f.t.run((ctx) => ctx.db.query('homepage_tickets').collect())).toEqual([]);
    const migrated = await f.operations();
    for (const [key, row] of Object.entries(migrated)) {
      expect(row, key).not.toHaveProperty('homepage_cutoff_token');
      expect(row, key).not.toHaveProperty('homepage_cutoff_at');
      expect(row?.state, key).toBe('completed');
    }
    /* A row without the fields is never patched, so it keeps its exact stored shape. */
    expect(migrated.migrated).toEqual(before.migrated);

    await f.migrate();
    expect(await f.operations()).toEqual(migrated);
  });
});
