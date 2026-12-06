/// <reference types="vite/client" />
// @vitest-environment edge-runtime

import migrationsTest from '@convex-dev/migrations/test';
import { describe, expect, test } from 'vite-plus/test';

import { internal } from './_generated/api';
import { rulesetTest, storedCover } from './rulesets.test.fixture';

const STAMP = '2026-12-01T00:00:00.000Z';
const DELIVERY_URL = `https://dune.zone/user-images/${'a'.repeat(64)}.jpg`;

async function legacyFixture() {
  const t = rulesetTest();
  migrationsTest.register(t);
  const ids = await t.run(async (ctx) => {
    const ownerId = await ctx.db.insert('users', { name: 'Cover owner' });
    const base = { about: '', owner_id: ownerId, group_id: null, created_at: STAMP, updated_at: STAMP };
    const row = (slug: string, fields: Record<string, unknown>) =>
      ctx.db.insert('rulesets', { ...base, name: slug, slug, is_deleted: false, ...fields });
    return {
      /* The dual-written shape every rehosted row holds in production. */
      dualWritten: await row('dual-written', { cover: storedCover(DELIVERY_URL), image_cover: DELIVERY_URL }),
      cleared: await row('cleared', { cover: null, image_cover: null }),
      deleted: await row('deleted', { cover: null, image_cover: null, is_deleted: true }),
      /* Already in the retired shape, as a snapshot load replays it. */
      migrated: await row('migrated', { cover: storedCover(DELIVERY_URL) }),
    };
  });
  const rows = () =>
    t.run(async (ctx) =>
      Object.fromEntries(
        await Promise.all(Object.entries(ids).map(async ([key, id]) => [key, await ctx.db.get(id)] as const))
      )
    );
  const migrate = () => t.mutation(internal.migrations.ruleset_image_cover_unset_v1, {});
  return { t, ids, rows, migrate };
}

describe('the ruleset image_cover retirement', () => {
  test('unsets image_cover on every row, keeps each stored cover, and a replay writes nothing', async () => {
    const f = await legacyFixture();
    const before = await f.rows();

    await f.migrate();
    const migrated = await f.rows();
    for (const [key, row] of Object.entries(migrated)) {
      expect(row, key).not.toHaveProperty('image_cover');
      expect(row?.cover, key).toEqual(before[key]?.cover);
    }
    /* A row without the field is never patched, so it keeps its exact stored shape. */
    expect(migrated.migrated).toEqual(before.migrated);

    await f.migrate();
    expect(await f.rows()).toEqual(migrated);
  });
});
