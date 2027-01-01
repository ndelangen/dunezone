import { resolveAsset } from '@shared/media/resolveAsset';
import { describe, expect, it } from 'vite-plus/test';

import baseFactions from '../../../../content/gf9/base-factions.json';
import { BASE_FACTION_TOKENS } from './baseFactionTokens';

describe('the homepage base faction tokens', () => {
  it('match the GF9 base factions in the content file', () => {
    expect(BASE_FACTION_TOKENS.map(({ name, token }) => ({ name: `GF9 ${name}`, ...token }))).toEqual(
      baseFactions.map(({ name, emblem, background }) => ({ name, emblem, background }))
    );
  });

  /* The page hands the renderer each texture's small-tier address in place of its key (see `smallTexture` in index.tsx). */
  it('resolve their textures to small-tier addresses the renderer passes through unchanged', () => {
    const textures = [...BASE_FACTION_TOKENS.map(({ token }) => token.background.image), '/image/texture/021.jpg'];
    for (const key of textures) {
      const small = resolveAsset(key, 'small');
      expect(small).toMatch(/^\/m\//u);
      expect(resolveAsset(small, 'large')).toBe(small);
    }
  });
});
