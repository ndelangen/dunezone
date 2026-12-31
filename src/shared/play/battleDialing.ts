import type { BattleDialing } from '../rulesets/battleDialingModes';

/**
 * The room, the Battle plan window and Tabletop Simulator share these dialing rules.
 * Keep the arithmetic independent of the room so a save can carry it as one Lua module.
 */

/** GF9 2.0 spice strength: spending the spice adds the bonus, once the dialed troop strength reaches that spice. */
export const SPICE_STRENGTH_TIERS = [
  { spice: 2, bonus: 1 },
  { spice: 4, bonus: 2 },
  { spice: 8, bonus: 3 },
] as const;

/** KISS: the troops dialed for free before each further one costs a spice. */
export const KISS_FREE_TROOPS = 2;
/** KISS: the dial never shows more than this, elite troops included. */
export const KISS_DIAL_CAP = 20;

/* Both the Play plan and the TTS wheel supply these values. The rules need no board state. */
type Troops = readonly { faceId: string; dialed: number; undialed: number }[];
type BattleFace = { id: string; supportedStrength: number; supportCost: number };

type Strengths = { strength: number; supportedStrength: number };
const maxAllocations = 100_000;

type SupportCost = { supportCost: number; count: number };
type SupportGroup = Strengths & SupportCost;
type Allocation = { spice: number; gain: number } & (
  | { previous: undefined }
  | { previous: Allocation; index: number; quantity: number }
);

type SupportChoices = {
  limit: number;
  highest: number;
  amounts: number[];
  bySpice: Partial<Record<number, Allocation>>;
};

type SupportBatch = { index: number; quantity: number; cost: number; gain: number };

function offerSupport(choices: SupportChoices, from: Allocation, batch: SupportBatch) {
  const spice = from.spice + batch.cost;
  if (spice > choices.limit) {
    return true;
  }
  const gain = from.gain + batch.gain;
  const current = choices.bySpice[spice];
  const improves = !current || gain > current.gain;
  if (!improves) {
    return true;
  }
  if (!current) {
    if (choices.amounts.length >= maxAllocations) {
      return false;
    }
    choices.amounts.push(spice);
    choices.highest = Math.max(choices.highest, spice);
  }
  choices.bySpice[spice] = { spice, gain, previous: from, index: batch.index, quantity: batch.quantity };
  return true;
}

function addSupportBatch(choices: SupportChoices, face: SupportGroup, index: number, quantity: number) {
  const { amounts, bySpice } = choices;
  const batch = {
    index,
    quantity,
    cost: quantity * face.supportCost,
    gain: quantity * (face.supportedStrength - face.strength),
  };
  if (batch.cost > choices.limit) {
    return true;
  }
  /* Snapshot the previous choices so even free troops count only once per batch. */
  const previous = amounts.map((spent) => bySpice[spent]!);
  for (const from of previous) {
    if (!offerSupport(choices, from, batch)) {
      return false;
    }
  }
  return true;
}

/** Batches of 1, 2, 4 and the remainder can represent every count up to the total. */
function supportBatches(remaining: number) {
  const batches: number[] = [];
  let size = 1;
  while (remaining > 0) {
    const quantity = Math.min(size, remaining);
    batches.push(quantity);
    remaining -= quantity;
    size *= 2;
  }
  return batches;
}

/* Merge the current costs with those that include this batch. The engine considers
   all cheaper spends too. An amount beyond the first maxAllocations cannot pass,
   and adding later batches with nonnegative costs cannot make it eligible. */
function includeCost(amounts: readonly number[], cost: number, limit: number) {
  const next: number[] = [];
  let plain = 0;
  let extra = 0;
  while (extra < amounts.length && next.length < maxAllocations) {
    const added = amounts[extra] + cost;
    const keep = amounts[plain];
    if (plain < amounts.length && keep <= added) {
      next.push(keep);
      plain++;
      if (keep === added) {
        extra++;
      }
    } else if (added <= limit) {
      next.push(added);
      extra++;
    } else {
      break;
    }
  }
  return next;
}

/** List the exact spends the engine can allocate, lowest first. */
export function supportSpends(groups: readonly SupportCost[], limit: number) {
  let amounts = [0];
  for (const { count, supportCost } of groups) {
    const payable = supportCost > 0 ? Math.min(count, Math.floor(limit / supportCost)) : 0;
    for (const quantity of supportBatches(payable)) {
      amounts = includeCost(amounts, quantity * supportCost, limit);
    }
  }
  return amounts;
}

/** Keep the strongest allocation for each exact spend. Declaration order breaks ties. */
export function supportAllocations(groups: readonly SupportGroup[], limit: number) {
  /**
   * Only visit reachable amounts.
   * A homebrew face may cost far more than one spice.
   */
  const choices: SupportChoices = {
    limit,
    highest: 0,
    amounts: [0],
    bySpice: { 0: { spice: 0, gain: 0, previous: undefined } },
  };
  for (let index = 0; index < groups.length; index++) {
    const face = groups[index];
    for (const quantity of supportBatches(face.count)) {
      if (!addSupportBatch(choices, face, index, quantity)) {
        return undefined;
      }
    }
  }
  return { bySpice: choices.bySpice, highest: choices.highest };
}

/** Only the chosen spend needs a count for every printed face. Each link adds one batch. */
export function supportedTroops(allocation: Allocation, faceCount: number) {
  const supported: number[] = [];
  for (let index = 0; index < faceCount; index++) {
    supported.push(0);
  }
  let step = allocation;
  while (step.previous) {
    supported[step.index] += step.quantity;
    step = step.previous;
  }
  return supported;
}

/** Add each contribution in order. With fractional strengths, regrouping can change a half point. */
export function addTroopStrength(total: number, face: Strengths, unsupported: number, supported: number) {
  return total + unsupported * face.strength + supported * face.supportedStrength;
}

/** Whether the mechanism counts every troop at full strength, with no per-troop support to choose. */
export function dialsFlat(dialing: BattleDialing) {
  return dialing !== 'advanced';
}

/** What one troop of this face costs to dial: its support cost, which is 0 for a troop that fights for free (Fremen Fedaykin and troops, say). */
function troopCost(faceId: string, faces: readonly BattleFace[]) {
  return faces.find((face) => face.id === faceId)?.supportCost ?? 0;
}

/**
 * Whether the dialed troops never pay spice to fight: there are some, and every one has a dial cost of 0.
 * Under GF9 2.0 that dial takes its spice strength for free.
 */
export function dialsFree(troops: Troops, faces: readonly BattleFace[]) {
  const dialed = troops.filter((troop) => troop.undialed + troop.dialed > 0);
  return dialed.length > 0 && dialed.every((troop) => troopCost(troop.faceId, faces) === 0);
}

/** The dialed strength with every troop at full strength: its supported strength, which needs no spice here. */
export function flatStrength(troops: Troops, faces: readonly BattleFace[]) {
  return troops.reduce((total, troop) => {
    const face = faces.find((candidate) => candidate.id === troop.faceId);
    return total + (troop.undialed + troop.dialed) * (face?.supportedStrength ?? 0);
  }, 0);
}

/** The spice amounts GF9 2.0 lets a plan spend on spice strength at this dial, none first. A dial of troops that cost nothing spends none. */
export function spiceStrengthChoices(dial: number, free: boolean): number[] {
  return free ? [0] : [0, ...SPICE_STRENGTH_TIERS.filter((tier) => dial >= tier.spice).map((tier) => tier.spice)];
}

/** The spice strength a GF9 2.0 plan adds: the tier its spice buys, or for a dial of troops that cost nothing the highest it reaches. */
export function spiceStrength(dial: number, spice: number, free: boolean) {
  const reached = SPICE_STRENGTH_TIERS.filter((tier) => dial >= tier.spice);
  if (free) {
    return reached.at(-1)?.bonus ?? 0;
  }
  return reached.find((tier) => tier.spice === spice)?.bonus ?? 0;
}

/**
 * The spice a KISS dial costs: each troop its own dial cost, except the first 2 troops, which are free.
 * The free ones are the dearest, so a troop that costs nothing never uses up a free place.
 */
export function kissSpice(troops: Troops, faces: readonly BattleFace[]) {
  /* Per face rather than per troop, dearest first, so a declaration of any size costs one pass over its faces. */
  const byCost = troops
    .map((troop) => ({ count: troop.undialed + troop.dialed, cost: troopCost(troop.faceId, faces) }))
    .sort((a, b) => b.cost - a.cost);
  let freePlaces = KISS_FREE_TROOPS;
  let spice = 0;
  for (const { count, cost } of byCost) {
    const free = Math.min(freePlaces, count);
    freePlaces -= free;
    spice += (count - free) * cost;
  }
  return spice;
}

/** Both tables list reachable costs in ascending order. Some troops skip whole spice amounts. */
export function highestSpend(choices: readonly number[], limit: number) {
  for (let i = choices.length - 1; i >= 0; i--) {
    if (choices[i] <= limit) {
      return choices[i];
    }
  }
  return 0;
}

function tier(dial: number, free: boolean, requested: number, lower: boolean) {
  const spice = highestSpend(spiceStrengthChoices(dial, free), requested);
  if (!lower && spice !== requested) {
    return { invalidTier: true } as const;
  }
  const bonus = spiceStrength(dial, spice, free);
  return { strength: dial + bonus, spice, bonus };
}

/** Both tables use the same caps and spice costs. A troop edit can lower a previous GF9 choice. */
export function flatDial(
  mode: BattleDialing,
  troops: Troops,
  faces: readonly BattleFace[],
  requested: number,
  lower: boolean
) {
  const strength = flatStrength(troops, faces);
  if (strength === undefined) {
    return 'The troop strength is unavailable.';
  }
  if (mode === 'gf92') {
    return tier(strength, dialsFree(troops, faces), requested, lower);
  }
  if (mode === 'kiss') {
    if (strength > KISS_DIAL_CAP) {
      return `The dial stops at ${KISS_DIAL_CAP}.`;
    }
    return { strength, spice: kissSpice(troops, faces), bonus: 0 };
  }
  if (mode === 'basic') {
    return { strength, spice: 0, bonus: 0 };
  }
  return 'Unknown battle dialing rule.';
}
