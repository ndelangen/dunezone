/// <reference types="vite/client" />
// @vitest-environment edge-runtime

import migrationsTest from '@convex-dev/migrations/test';
import { describe, expect, test } from 'vite-plus/test';

import { api, internal } from './_generated/api';
import { variantsFixture } from './factionVariants.test.fixture';

/** Production's GF9 Harkonnen and its Dreamrules variant at their addresses, beside another author's Harkonnen design. */
async function harkonnenFixture() {
  const f = await variantsFixture();
  migrationsTest.register(f.t);
  const dreamrules = await f.addVariant('Dreamrules', f.root._id);
  const otherDesign = await f.stranger.mutation(api.factions.create, {
    data: await f.data(f.root._id),
    group_id: null,
  });
  await f.t.run(async (ctx) => {
    await ctx.db.patch('factions', f.root._id, { slug: 'harkonnen-gf9' });
    await ctx.db.patch('factions', dreamrules.id, { slug: 'harkonnen-dreamrules' });
    await ctx.db.patch('factions', otherDesign._id, { slug: 'harkonnen-2-original' });
  });
  const run = async (migration: typeof internal.factionTreacheryMigrations.harkonnen_hand_limit_v1, reset: boolean) => {
    await f.t.mutation(migration, reset ? { reset } : {});
    await f.t.finishAllScheduledFunctions(() => {});
  };
  const migrate = (reset = false) => run(internal.factionTreacheryMigrations.harkonnen_treachery_count_v1, reset);
  const migrateHandLimit = (reset = false) => run(internal.factionTreacheryMigrations.harkonnen_hand_limit_v1, reset);
  return { ...f, dreamrules, otherDesign, migrate, migrateHandLimit };
}

describe('giving the GF9 Harkonnen two starting Treachery cards', () => {
  test('writes two on the listed variants only; a replay changes nothing', async () => {
    const f = await harkonnenFixture();
    await f.migrate();

    expect((await f.data(f.root._id)).rules.treacheryCount).toBe(2);
    expect((await f.data(f.dreamrules.id)).rules.treacheryCount).toBe(2);
    expect((await f.data(f.otherDesign._id)).rules.treacheryCount).toBeUndefined();

    const before = await f.row(f.root._id);
    await f.migrate(true);
    expect(await f.row(f.root._id)).toEqual(before);
  });

  test('keeps a number the variant already names', async () => {
    const f = await harkonnenFixture();
    const data = await f.data(f.root._id);
    await f.t.run(async (ctx) => {
      await ctx.db.patch('factions', f.root._id, { data: { ...data, rules: { ...data.rules, treacheryCount: 3 } } });
    });
    await f.migrate();

    expect((await f.data(f.root._id)).rules.treacheryCount).toBe(3);
  });
});

describe('giving the GF9 Harkonnen a hand limit of eight', () => {
  test("writes eight on every listed Harkonnen, another author's design too; a replay changes nothing", async () => {
    const f = await harkonnenFixture();
    /* A faction at an address the list does not name, with no parent to inherit the limit from. */
    const unlisted = await f.stranger.mutation(api.factions.create, { data: await f.data(f.root._id), group_id: null });
    await f.migrateHandLimit();

    expect((await f.data(f.root._id)).rules.handLimit).toBe(8);
    expect((await f.data(f.dreamrules.id)).rules.handLimit).toBe(8);
    expect((await f.data(f.otherDesign._id)).rules.handLimit).toBe(8);
    expect((await f.data(unlisted._id)).rules.handLimit).toBeUndefined();

    const before = await f.row(f.root._id);
    await f.migrateHandLimit(true);
    expect(await f.row(f.root._id)).toEqual(before);
  });

  test('keeps a hand limit the variant already names', async () => {
    const f = await harkonnenFixture();
    const data = await f.data(f.root._id);
    await f.t.run(async (ctx) => {
      await ctx.db.patch('factions', f.root._id, { data: { ...data, rules: { ...data.rules, handLimit: 6 } } });
    });
    await f.migrateHandLimit();

    expect((await f.data(f.root._id)).rules.handLimit).toBe(6);
  });
});
