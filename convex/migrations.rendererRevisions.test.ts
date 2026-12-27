// @vitest-environment edge-runtime

import { expect, test } from 'vite-plus/test';

import { CHECKED_IN_RENDERER_REVISIONS } from '../src/shared/asset-publishing/renderer-revisions';
import { internal } from './_generated/api';
import { applicationTest } from './application.test.fixture';

/* The migration bumps `updated_at` as an activation does, changes no other field, and a replay writes nothing. */
test('the enhance revision migration removes the retired key and keeps every live revision', async () => {
  const t = applicationTest();
  await t.run(async (ctx) => {
    await ctx.db.insert('admin_settings', {
      key: 'publication',
      publication_pickup_enabled: true,
      renderer_revisions: { ...CHECKED_IN_RENDERER_REVISIONS, 'token-enhance': 2 },
      updated_at: 1,
    });
  });
  const row = async () => await t.run(async (ctx) => (await ctx.db.query('admin_settings').collect())[0]);
  const before = await row();

  await t.mutation(internal.migrations.renderer_revisions_enhance_unset_v1, {});
  const after = await row();
  expect(after).toEqual({
    ...before,
    renderer_revisions: CHECKED_IN_RENDERER_REVISIONS,
    updated_at: expect.any(Number),
  });
  expect(after!.updated_at).toBeGreaterThan(1);

  await t.mutation(internal.migrations.renderer_revisions_enhance_unset_v1, { reset: true });
  expect(await row()).toEqual(after);
});
