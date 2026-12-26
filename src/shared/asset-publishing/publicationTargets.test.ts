import { describe, expect, test } from 'vite-plus/test';

import { getRulebookSize, rulebookSizeCatalogue } from '../rulebooks/settings';
import {
  matchPublishedFile,
  matchPublishedPath,
  PUBLICATION_ASSET_TYPES,
  PUBLICATION_TARGETS,
  publishedHref,
  publishedPath,
  publishedR2Key,
  resolvePublicationCapture,
} from './publicationTargets';

const factionId = 'k1'.repeat(12);

describe('publication targets', () => {
  test('standalone leaders publish one 600px square without a back address', () => {
    expect(resolvePublicationCapture('token-leader')).toMatchObject({ output: 'image', widthPx: 600, heightPx: 600 });
    const path = publishedPath('token-leader', factionId);
    expect(path).toBe(`/published/leader-tokens/${factionId}/token.jpg`);
    expect(matchPublishedPath(`/published/leader-tokens/${factionId}.back/token.jpg`)).toBeNull();
  });

  test('first-page raster captures use integer pixels while physical formats retain their precision', () => {
    expect(getRulebookSize('gf9-expansion')).toMatchObject({ widthMm: 132.08, heightMm: 254 });
    expect(resolvePublicationCapture('rulebook-first-page', 'gf9-expansion')).toMatchObject({
      output: 'image',
      widthPx: 528,
      heightPx: 1016,
    });
    for (const size of rulebookSizeCatalogue) {
      const capture = resolvePublicationCapture('rulebook-first-page', size.id);
      expect(capture.output).toBe('image');
      if (capture.output === 'image') {
        expect(Number.isInteger(capture.widthPx)).toBe(true);
        expect(Number.isInteger(capture.heightPx)).toBe(true);
        expect(Math.abs(capture.widthPx - size.widthMm * 4)).toBeLessThanOrEqual(0.5);
        expect(Math.abs(capture.heightPx - size.heightMm * 4)).toBeLessThanOrEqual(0.5);
      }
    }
  });

  test('the public path and the R2 key stay two views of one location', () => {
    for (const assetType of PUBLICATION_ASSET_TYPES) {
      const assetId =
        assetType === 'cardback-preset'
          ? 'traitor'
          : assetType === 'faction-leader' || assetType === 'faction-troop' || assetType === 'faction-traitor'
            ? `${factionId}.10000000-1000-4000-8000-100000000001`
            : factionId;
      const path = publishedPath(assetType, assetId);
      expect(path).toBe(`/published/${publishedR2Key(assetType, assetId)}`);
      expect(matchPublishedPath(path)).toEqual({ assetType, assetId });
    }
  });

  test('a troop publishes its front under its identity and its authored back beside it, and nothing looser', () => {
    const troopId = '20000000-2000-4000-8000-200000000002';
    expect(publishedPath('faction-troop', `${factionId}.${troopId}`)).toBe(
      `/published/faction-troops/${factionId}.${troopId}/troop.jpg`
    );
    expect(matchPublishedPath(`/published/faction-troops/${factionId}.${troopId}.back/troop.jpg`)).toEqual({
      assetType: 'faction-troop',
      assetId: `${factionId}.${troopId}.back`,
    });
    for (const assetId of [
      factionId,
      `${factionId}.${troopId}.front`,
      `${factionId}.not-a-troop`,
      `${factionId}.${troopId}.back.back`,
    ]) {
      expect(matchPublishedPath(`/published/faction-troops/${assetId}/troop.jpg`)).toBeNull();
    }
  });

  test('a traitor front publishes under its leader identity, and the alliance front under the bare faction id', () => {
    const memberId = '10000000-1000-4000-8000-100000000001';
    expect(publishedPath('faction-traitor', `${factionId}.${memberId}`)).toBe(
      `/published/traitor-cards/${factionId}.${memberId}/card.jpg`
    );
    expect(publishedPath('faction-alliance', factionId)).toBe(`/published/alliance-cards/${factionId}/card.jpg`);
    for (const path of [
      `/published/traitor-cards/${factionId}/card.jpg`,
      `/published/traitor-cards/${factionId}.${memberId}.back/card.jpg`,
      `/published/alliance-cards/${factionId}.back/card.jpg`,
      `/published/alliance-cards/${factionId}.${memberId}/card.jpg`,
    ]) {
      expect(matchPublishedPath(path)).toBeNull();
    }
  });

  test('the faction sheet keeps the URL it published under before the table existed', () => {
    expect(publishedPath('faction_sheet', factionId)).toBe(`/published/factions/${factionId}/sheet.pdf`);
    expect(publishedR2Key('faction_sheet', factionId)).toBe(`factions/${factionId}/sheet.pdf`);
    expect(publishedHref('faction_sheet', factionId, 'v1.token')).toBe(
      `/published/factions/${factionId}/sheet.pdf?v=v1.token`
    );
  });

  test('public links allow bare paths and encode an optional unsigned cache buster', () => {
    const path = `/published/factions/${factionId}/sheet.pdf`;
    expect(publishedHref('faction_sheet', factionId)).toBe(path);
    expect(publishedHref('faction_sheet', factionId, '123')).toBe(`${path}?v=123`);
    expect(publishedHref('faction_sheet', factionId, '')).toBe(`${path}?v=`);
    expect(publishedHref('faction_sheet', factionId, 'a&b#c')).toBe(`${path}?v=a%26b%23c`);
  });

  test('the Rulebook first page uses an immutable Edition-specific location', () => {
    const editionId = '000000000010010rulebook_editions';
    expect(publishedPath('rulebook-first-page', editionId)).toBe(`/published/rulebooks/${editionId}/first-page.jpg`);
    expect(matchPublishedPath(`/published/rulebooks/${editionId}/first-page.jpg`)).toEqual({
      assetType: 'rulebook-first-page',
      assetId: editionId,
    });
  });

  test('near misses under /published are not artifacts', () => {
    expect(matchPublishedPath('/published/factions/short/sheet.pdf')).toBeNull();
    expect(matchPublishedPath(`/published/leaders/${factionId}/leader.jpg`)).toBeNull();
    expect(matchPublishedPath(`/published/leaders/${factionId}.not-a-member/leader.jpg`)).toBeNull();
    expect(
      matchPublishedPath(`/published/leaders/${factionId}.10000000-1000-4000-8000-100000000001.back/leader.jpg`)
    ).toBeNull();
    expect(matchPublishedPath(`/published/factions/${factionId}/sheet.png`)).toBeNull();
    expect(matchPublishedPath(`/published/cards/${factionId}/sheet.pdf`)).toBeNull();
    /* An id position may not carry a path of its own, or the key escapes its prefix. */
    expect(matchPublishedPath(`/published/factions/nested/${factionId}/sheet.pdf`)).toBeNull();
  });

  test('no two types share a location', () => {
    /* `matchPublishedPath` matches on collection and file alone, so a duplicate pair would resolve to whichever row came first. */
    const locations = PUBLICATION_ASSET_TYPES.map(
      (assetType) => `${PUBLICATION_TARGETS[assetType].collection}/${PUBLICATION_TARGETS[assetType].file}`
    );
    expect(new Set(locations).size).toBe(locations.length);
  });

  test('a retired type still matches its published files, and only well-formed ids', () => {
    const id = 'ns78mth8xp26cpkaw1t4gc0es58cwx0p';
    expect(matchPublishedFile(`/published/rectangle-tokens/${id}/token.jpg`)).toMatchObject({
      assetType: 'token-enhance',
      key: `rectangle-tokens/${id}/token.jpg`,
    });
    expect(matchPublishedFile(`/published/rectangle-tokens/${id}.back/token.jpg`)?.key).toBe(
      `rectangle-tokens/${id}.back/token.jpg`
    );
    for (const assetId of [
      '..',
      '..back',
      `${id}..back`,
      `${id}.back.back`,
      `nested/${id}`,
      `${id}%2F`,
      id.toUpperCase(),
      '',
    ]) {
      expect(matchPublishedFile(`/published/rectangle-tokens/${assetId}/token.jpg`), assetId).toBeNull();
    }
    /* A live type resolves as before. */
    expect(matchPublishedFile(publishedPath('token-leader', factionId))?.key).toBe(
      publishedR2Key('token-leader', factionId)
    );
  });

  test('a custom skin image publishes under its 64-hex id, apart from the built-in skins, and never changes', () => {
    const imageId = 'ab'.repeat(32);
    const path = publishedPath('board-custom-skin', imageId);
    expect(path).toBe(`/published/custom-board-skins/${imageId}/skin.jpg`);
    expect(matchPublishedPath(path)).toEqual({ assetType: 'board-custom-skin', assetId: imageId });
    expect(matchPublishedPath(`/published/custom-board-skins/${imageId}.gf9/skin.jpg`)).toBeNull();
    expect(PUBLICATION_TARGETS['board-custom-skin']).toMatchObject({ immutable: true });
    expect(resolvePublicationCapture('board-custom-skin')).toMatchObject({ widthPx: 2048, heightPx: 2048 });
  });

  test('a key that would escape its prefix is refused', () => {
    expect(() => publishedR2Key('faction_sheet', '../elsewhere')).toThrow(/invalid/i);
    expect(() => publishedR2Key('faction_sheet', '')).toThrow(/invalid/i);
  });
});
