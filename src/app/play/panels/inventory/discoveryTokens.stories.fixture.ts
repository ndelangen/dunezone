import { publishedHref } from '@shared/asset-publishing/publicationTargets';
import type { StoredPiece } from '@shared/play/model';

/*
 * The live Discovery tokens as the ruleset's Discovery token bundle delivers them: marked as Discovery tokens, twice a troop's width, two Hiereg and two Smuggler.
 * Their faces and backs are dune.zone's published pictures, by catalogue id, which Storybook shows when started with STORYBOOK_LIVE_PUBLISHED=1.
 */
export const LIVE_DISCOVERY_TOKENS = [
  {
    id: 'ns70ga4v7e4z4j0701kb5h8b3x8gmbn0',
    slug: 'cistern',
    name: 'Cistern',
    back: 'ns70ga4v7e4z4j0701kb5h8b3x8gmbn0',
  },
  { id: 'ns78sqzwt8bjwan5nrwh2da38n8gmp91', slug: 'shrine', name: 'Shrine', back: 'ns70ga4v7e4z4j0701kb5h8b3x8gmbn0' },
  {
    id: 'ns71am9sbvtjte3pxg1h9vcd0d8gn94n',
    slug: 'ornithopter',
    name: 'Ornithopter',
    back: 'ns71am9sbvtjte3pxg1h9vcd0d8gn94n',
  },
  {
    id: 'ns7fspnt2jjyj3p1gwhtz6gmyn8gmn2r',
    slug: 'spice-stash',
    name: 'Spice Stash',
    back: 'ns71am9sbvtjte3pxg1h9vcd0d8gn94n',
  },
] as const;

/** A live Discovery token's published face, or its pile's back. */
export const liveFace = (id: string) => new URL(publishedHref('token-disc', id), location.origin).href;
export const liveBack = (back: string) => new URL(publishedHref('token-disc', `${back}.back`), location.origin).href;

/** The four live Discovery tokens in the game box, face up, as Hide leaves them turned back over: two in the Hiereg pile and two in the Smuggler pile. */
export function discoveryTokenPieces(): StoredPiece[] {
  return LIVE_DISCOVERY_TOKENS.map((token) => {
    const id = `discovery-${token.slug}`;
    return {
      id,
      label: token.name,
      kind: 'force',
      owner: 'shared',
      inventory: 'shared',
      color: '#d5ba8c',
      accent: '#ead9bb',
      items: [
        {
          id: `${id}-1`,
          faceUp: true,
          artwork: {
            front: liveFace(token.id),
            back: liveBack(token.back),
            name: token.name,
            type: 'token-disc',
            /* Twice a troop's width, as the live tokens are authored. */
            size: 2,
            discovery: true,
          },
        },
      ],
      stackKey: `token:${id}`,
      position: [-25, 0, -25],
      orientation: 0,
      zoneId: null,
      locked: false,
    };
  });
}
