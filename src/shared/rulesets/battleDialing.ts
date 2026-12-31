import { z } from 'zod';

import { BATTLE_DIALING } from './battleDialingModes';
import type { BattleDialing } from './battleDialingModes';

export { BATTLE_DIALING, type BattleDialing };
export const battleDialingSchema = z.enum(BATTLE_DIALING);
export const DEFAULT_BATTLE_DIALING: BattleDialing = 'advanced';

/** Each mechanism's name and its rule in a few short lines, one thought each, for the ruleset editor and the Battle plan window's help. */
export const BATTLE_DIALING_OPTIONS: Readonly<Record<BattleDialing, { label: string; description: string }>> = {
  advanced: {
    label: 'Advanced',
    description: 'Spice dialing: a troop fights at full strength with 1 spice, at half strength without.',
  },
  basic: {
    label: 'Basic',
    description: 'No spice in battle: every troop dialed fights at full strength.',
  },
  gf92: {
    label: 'GF9 2.0',
    description:
      'Troops fight at full strength.\nSpice strength: 2 spice adds +1, 4 adds +2, 8 adds +3, once the dial reaches it.',
  },
  kiss: {
    label: 'KISS',
    description:
      'Troops fight at full strength.\nThe first 2 troops are free; each further troop costs 1 spice.\nThe dial stops at 20.',
  },
};

/** The ruleset's choice, or the default where a ruleset has not chosen. */
export function battleDialingOf(value: BattleDialing | null | undefined): BattleDialing {
  return value ?? DEFAULT_BATTLE_DIALING;
}
