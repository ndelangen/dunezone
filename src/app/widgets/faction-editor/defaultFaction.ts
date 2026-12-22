import { LEADERS, EMBLEM, TROOP } from '@shared/assetIds';
import { recalculateFactionComplexity } from '@shared/factions/complexity';
import { FactionInputSchema } from '@shared/factions/schema';

import type { Faction } from '@db/factions';

const defaultFactionInput = {
  name: 'New faction',
  emblem: EMBLEM.options[0],
  colors: ['Green', 'Teal'],
  background: {
    image: '/image/texture/021.jpg',
    colors: ['#444444', '#222222'],
    invert: true,
    definition: 0.5,
    influence: 1,
  },
  themeColor: '#444444',
  factionLeader: {
    name: 'Faction leader',
    image: LEADERS.options[0],
  },
  leaders: [
    {
      name: 'Leader',
      strength: '2',
      image: LEADERS.options[0],
    },
  ],
  decals: [],
  planet: [],
  troops: [
    {
      name: 'Troop',
      image: TROOP.enum['/vector/troop/atreides.svg'],
      description: 'Troop',
      count: 20,
    },
  ],
  rules: {
    startText: 'Starting rules text.',
    revivalText: 'Revival rules text.',
    spiceCount: 10,
    treacheryCount: 1,
    advantages: [],
    alliance: {
      text: 'Alliance rules text.',
    },
    fate: {
      text: 'Special rule text.',
    },
  },
} satisfies Omit<Faction, 'complexity'>;

/** Valid starter document for the faction editor (create + reset). */
export const defaultFaction: Faction = FactionInputSchema.parse(recalculateFactionComplexity(defaultFactionInput));
