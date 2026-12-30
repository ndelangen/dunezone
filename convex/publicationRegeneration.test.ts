// @vitest-environment edge-runtime

import { expect, test } from 'vite-plus/test';

import { CHECKED_IN_RENDERER_REVISIONS } from '../src/shared/asset-publishing/renderer-revisions';
import { internal } from './_generated/api';
import { applicationTest } from './application.test.fixture';

function scan(assetType: string) {
  return applicationTest().mutation(internal.publicationRegeneration.scan, {
    assetType,
    cursor: null,
    scanned: 0,
    enqueued: 0,
  });
}

test.each(Object.keys(CHECKED_IN_RENDERER_REVISIONS))('the regeneration scan handles %s', async (assetType) => {
  await expect(scan(assetType)).resolves.toBeNull();
});

test('the regeneration scan rejects unknown renderer types', async () => {
  await expect(scan('unknown')).rejects.toThrow('Unsupported Publication asset type: unknown');
});
