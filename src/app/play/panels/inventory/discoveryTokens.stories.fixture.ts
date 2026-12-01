import type { StoredPiece } from '@shared/play/model';

const href = (file: string) => new URL(`/play-fixtures/product/${file}`, location.origin).href;

/*
 * The Discovery tokens as the ruleset's Discovery token bundle delivers them: marked as Discovery tokens, twice a troop's width, different faces behind two backs.
 * The stories have no capture of the published tokens, so faction tokens stand in for the art:
 * the Fremen and Spacing Guild emblems for the Hiereg and Smuggler backs, which wear those emblems, and four other factions for the faces.
 */
const DISCOVERY_TOKENS = [
  { slug: 'cistern', name: 'Cistern', front: 'house-atreides-token.jpg', back: 'fremen-token.jpg' },
  { slug: 'shrine', name: 'Shrine', front: 'bene-gesserit-token.jpg', back: 'fremen-token.jpg' },
  { slug: 'sietch', name: 'Sietch', front: 'emperor-token.jpg', back: 'fremen-token.jpg' },
  { slug: 'ornithopter', name: 'Ornithopter', front: 'house-harkonnen-token.jpg', back: 'spacing-guild-token.jpg' },
  { slug: 'spice-stash', name: 'Spice Stash', front: 'emperor-token-back.jpg', back: 'spacing-guild-token.jpg' },
] as const;

/** Five Discovery tokens in the game box, face up, as Hide leaves them turned back over: three in one pile and two in another. */
export function discoveryTokenPieces(): StoredPiece[] {
  return DISCOVERY_TOKENS.map((token) => {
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
            front: href(token.front),
            back: href(token.back),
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
