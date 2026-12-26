import { describe, expect, test } from 'vite-plus/test';

import { publisherCaptureSnapshotSchema } from '../../src/shared/asset-publishing/publisher-snapshot';
import { blankBoard } from '../../src/shared/boards/geometry';
import { skinOutline } from '../../src/shared/boards/skins/skinOutline';
import { assetPublishingFaction } from '../../src/shared/factions/fixtures/assetPublishingFaction';

const productionEnvelope = {
  ok: true,
  payload: {
    factionId: 'k17faction',
    slug: 'test-faction',
    faction: assetPublishingFaction,
  },
  payloadHash: 'a'.repeat(64),
} as const;

describe('protected publisher snapshot contract', () => {
  test('retains strict unknown-key and slug validation', () => {
    expect(() => publisherCaptureSnapshotSchema.parse({ ...productionEnvelope, unexpected: true })).toThrow();
    expect(() =>
      publisherCaptureSnapshotSchema.parse({
        ...productionEnvelope,
        payload: { ...productionEnvelope.payload, slug: 'Not A URL Slug' },
      })
    ).toThrow();
  });
});

describe('custom board skin snapshot', () => {
  const texture = (hex: string, origin = 'https://dune.zone') => ({
    url: `${origin}/user-images/${hex.repeat(64)}.jpg`,
    source_url: 'https://images.example/texture.png',
    width: 512,
    height: 512,
  });
  const envelope = (textures: Record<string, unknown>) => ({
    ok: true,
    assetType: 'board-custom-skin',
    payload: { outline: skinOutline(blankBoard()), textures },
    payloadHash: 'a'.repeat(64),
  });

  test('carries the board outline and the skin textures the capture page paints with', () => {
    const textures = { sand: texture('a'), rock: texture('b'), stronghold: texture('c') };
    expect(publisherCaptureSnapshotSchema.parse(envelope(textures))).toMatchObject({
      assetType: 'board-custom-skin',
      payload: { textures },
    });
  });

  test('refuses a texture that is not one of our stored images, or a missing terrain', () => {
    const stored = { sand: texture('a'), rock: texture('b'), stronghold: texture('c') };
    expect(() =>
      publisherCaptureSnapshotSchema.parse(envelope({ ...stored, rock: texture('b', 'https://images.example') }))
    ).toThrow();
    const { stronghold: _missing, ...partial } = stored;
    expect(() => publisherCaptureSnapshotSchema.parse(envelope(partial))).toThrow();
  });
});
