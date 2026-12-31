/**
 * How a ruleset's battle wheels count troops and spice.
 * - `advanced`: spice dialing.
 * A troop fights at full strength when one spice supports it and at its unsupported strength (usually half) without;
 * the dial can show halves.
 * - `basic`: no spice in battle.
 * Every dialed troop fights at full strength.
 * - `gf92`: GF9 2.0.
 * Troops fight at full strength;
 * spice buys a flat bonus, +1 for 2 spice, +2 for 4 or +3 for 8, each only once the dial reaches that spice.
 * - `kiss`: KISS simple dialing.
 * Troops fight at full strength and the first 2 troops dialed are free;
 * each further troop costs 1 spice.
 * The dial never passes 20.
 * A troop whose dial cost is 0 (Fremen troops, say) dials for free under every mechanism that charges spice.
 * A ruleset that has not chosen reads as `advanced`, how every game counted battles before rulesets chose.
 */
export const BATTLE_DIALING = ['advanced', 'basic', 'gf92', 'kiss'] as const;
export type BattleDialing = (typeof BATTLE_DIALING)[number];
