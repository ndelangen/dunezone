/// <reference types="vite/client" />
// @vitest-environment edge-runtime

import { expect, test } from 'vite-plus/test';

import { CHECKED_IN_RENDERER_REVISIONS } from '../src/shared/asset-publishing/renderer-revisions';
import { internal } from './_generated/api';
import { applicationTest } from './application.test.fixture';

test('the enhance revision migration removes the retired key and keeps every live revision', async () => {
  const t = applicationTest();
  await t.mutation(internal.publicationAdmin.initialize, {
    rendererRevisions: { ...CHECKED_IN_RENDERER_REVISIONS, 'token-enhance': 2 },
  });
  const stored = async () => await t.query(internal.publicationAdmin.readRevisions, {});

  await t.mutation(internal.migrations.renderer_revisions_enhance_unset_v1, {});
  expect(await stored()).toEqual(CHECKED_IN_RENDERER_REVISIONS);

  await t.mutation(internal.migrations.renderer_revisions_enhance_unset_v1, { reset: true });
  expect(await stored()).toEqual(CHECKED_IN_RENDERER_REVISIONS);
});
