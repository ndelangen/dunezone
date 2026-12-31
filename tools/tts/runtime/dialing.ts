import * as rules from '../../../src/shared/play/battleDialing';
import type { BattleDialing } from '../../../src/shared/rulesets/battleDialingModes';

type Face = { strength: number; supportedStrength: number; supportCost?: number };
type Faces = readonly Face[];
/* A saved wheel uses one-based printed face numbers and can omit any empty face. */
type Counts = Partial<Record<number, number>>;
type Result = { strength: number; spice: number; bonus: number; supported?: number[] };

function whole(n: number) {
  return typeof n === 'number' && n >= 0 && n <= Number.MAX_SAFE_INTEGER && n === Math.floor(n);
}

function validCounts(faces: Faces, counts: Counts) {
  if (typeof counts !== 'object') {
    return false;
  }
  /* Lua permits both 1 and "1" as keys. Only numeric keys map to printed faces. */
  let found = 0;
  for (let id = 1; id <= faces.length; id++) {
    const value = counts[id];
    if (value !== undefined) {
      if (!whole(value)) {
        return false;
      }
      found++;
    }
  }
  return found === Object.keys(counts).length;
}

function validFace(face: Face) {
  if (typeof face !== 'object' || !Number.isFinite(face.strength) || !Number.isFinite(face.supportedStrength)) {
    return false;
  }
  return face.supportCost === undefined || whole(face.supportCost);
}

function valid(faces: Faces, counts: Counts) {
  return typeof faces === 'object' && validCounts(faces, counts) && faces.every((face) => validFace(face));
}

function declaration(faces: Faces, counts: Counts) {
  const troops = faces.map((_, i) => ({ faceId: String(i + 1), undialed: counts[i + 1] ?? 0, dialed: 0 }));
  const types = faces.map((face, i) => ({
    id: String(i + 1),
    supportedStrength: face.supportedStrength,
    supportCost: face.supportCost ?? 1,
  }));
  return { troops, types };
}

function allocations(faces: Faces, counts: Counts, limit: number) {
  const groups = faces.map((face, i) => ({
    count: counts[i + 1] ?? 0,
    strength: face.strength,
    supportedStrength: face.supportedStrength,
    supportCost: face.supportCost ?? 1,
  }));
  return rules.supportAllocations(groups, limit);
}

function manual(faces: Faces, counts: Counts, support: Counts) {
  if (!validCounts(faces, support)) {
    return 'Choose whole numbers of troops to support.';
  }
  const numbers = faces.map((_, i) => support[i + 1] ?? 0);
  if (numbers.some((n, i) => n > (counts[i + 1] ?? 0))) {
    return 'Only dialed troops can receive support.';
  }
  return numbers;
}

function automatic(faces: Faces, counts: Counts, spice: number, lower: boolean) {
  const states = allocations(faces, counts, spice);
  if (!states) {
    return 'Choose fewer troops for this battle.';
  }
  const exact = states.bySpice[spice];
  const allocation = exact ?? (lower ? states.bySpice[states.highest] : undefined);
  if (!allocation) {
    return 'That exact amount of spice cannot support these troops.';
  }
  return rules.supportedTroops(allocation, faces.length);
}

function advanced(faces: Faces, counts: Counts, spice: number, support: Counts | undefined, lower: boolean) {
  const supported = support ? manual(faces, counts, support) : automatic(faces, counts, spice, lower);
  if (typeof supported === 'string') {
    return supported;
  }
  let strength = 0;
  let spent = 0;
  for (let i = 0; i < faces.length; i++) {
    const face = faces[i];
    const n = supported[i];
    strength = rules.addTroopStrength(strength, face, (counts[i + 1] ?? 0) - n, n);
    spent += n * (face.supportCost ?? 1);
  }
  return { strength, spice: spent, bonus: 0, supported };
}

function checked(result: Result | string) {
  if (typeof result === 'string') {
    return result;
  }
  if (!whole(result.spice)) {
    return 'The spice cost is too large.';
  }
  if (!Number.isFinite(result.strength)) {
    return 'The declared strength is too large.';
  }
  return result;
}

export function calculate(
  mode: BattleDialing = 'advanced',
  faces: Faces,
  counts: Counts,
  spice = 0,
  support?: Counts,
  lower = false
): Result | string {
  if (!valid(faces, counts) || !whole(spice)) {
    return 'Check the troop and spice counts.';
  }
  if (mode === 'advanced') {
    return checked(advanced(faces, counts, spice, support, lower));
  }
  const { troops, types } = declaration(faces, counts);
  const result = rules.flatDial(mode, troops, types, spice, lower);
  if (typeof result === 'object' && 'invalidTier' in result) {
    return 'Choose a spice bonus this dial can reach.';
  }
  return checked(result);
}

function supportedChoices(faces: Faces, counts: Counts) {
  const states = allocations(faces, counts, 500);
  if (!states) {
    return [];
  }
  const amounts = [0];
  for (let spend = 1; spend <= 500; spend++) {
    if (states.bySpice[spend]) {
      amounts.push(spend);
    }
  }
  return amounts;
}

export function choices(mode: BattleDialing = 'advanced', faces: Faces, counts: Counts) {
  if (!valid(faces, counts)) {
    return [];
  }
  if (mode === 'advanced') {
    return supportedChoices(faces, counts);
  }
  if (mode === 'gf92') {
    const { troops, types } = declaration(faces, counts);
    const dial = rules.flatStrength(troops, types);
    return Number.isFinite(dial) ? rules.spiceStrengthChoices(dial, rules.dialsFree(troops, types)) : [];
  }
  return [0];
}
