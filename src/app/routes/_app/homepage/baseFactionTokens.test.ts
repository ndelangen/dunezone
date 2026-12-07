import { describe, expect, it } from 'vite-plus/test';

import baseFactions from '../../../../../content/gf9/base-factions.json';
import { BASE_FACTION_TOKENS } from './baseFactionTokens';

describe('the homepage base faction tokens', () => {
  it('match the GF9 base factions their faction pages draw', () => {
    expect(BASE_FACTION_TOKENS.map(({ name, token }) => ({ name: `GF9 ${name}`, ...token }))).toEqual(
      baseFactions.map(({ name, emblem, background }) => ({ name, emblem, background }))
    );
  });
});
