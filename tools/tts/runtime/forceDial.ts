import type { BattleDialing } from '../../../src/shared/rulesets/battleDialingModes';
import { calculate, choices } from './dialing';
import { cleanName } from './label';

export type TroopFace = Parameters<typeof calculate>[1][number] & { name: string; side: 'front' | 'back' };
type Face = TroopFace & { troop: number; limit?: number };
export type Binding = {
  mode: BattleDialing;
  faces: Face[];
  canSupport?: boolean;
  spiceDisc?: boolean;
  spots: Partial<Record<string, [number, number, number, number]>>;
};
type Declaration = Exclude<ReturnType<typeof calculate>, string> & { counts: number[]; manual: boolean; value: number };
type Dial = Partial<Declaration> & { value: number };
type Edit = LuaMultiReturn<[Declaration] | [undefined, string]>;
const names = { basic: 'Basic', advanced: 'Advanced', gf92: 'GF9 2.0', kiss: 'KISS' };

export function faceName(face: TroopFace) {
  const name = cleanName(face.name, 'collapse');
  return (name === '' ? 'Troops' : name) + (face.side === 'back' ? ' (back)' : '');
}

function adjustable(binding: Binding, face: Face) {
  return (
    binding.mode === 'advanced' &&
    binding.canSupport !== false &&
    (face.supportCost !== 0 || face.strength !== face.supportedStrength)
  );
}

export function description(binding: Binding, id: number) {
  const mode = names[binding.mode] + '   /   ';
  if (id === 0) {
    const hint = binding.mode === 'gf92' ? 'Flip to spend zero.' : 'Flip for automatic support.';
    return mode + 'Click or press E to spend more. Q spends less. Type a cost to set it. ' + hint;
  }
  const hint = mode + 'Click or press E to add one. Q removes one. Type a troop count to set it. ';
  if (!adjustable(binding, binding.faces[id - 1])) {
    return hint + 'Flip to clear.';
  }
  return (
    hint +
    'Flip to support one more. ' +
    (binding.spiceDisc !== false
      ? 'Flip the spice dial for automatic support.'
      : 'Clear all troops for automatic support.')
  );
}

// Dialing accepts sparse counts keyed by printed face number. Wheel saves use dense arrays.
export function numbered(values: number[]) {
  const counts: Record<number, number> = {};
  for (let i = 0; i < values.length; i++) {
    counts[i + 1] = values[i];
  }
  return counts;
}

function supplyError(faces: Face[], counts: number[], index: number) {
  const face = faces[index];
  // Old saves predate troop limits. Both sides of a printed tile draw on the same supply.
  if (face.limit === undefined) {
    return undefined;
  }
  const other = faces.findIndex((candidate, i) => i !== index && candidate.troop === face.troop);
  const limit = face.limit - (other < 0 ? 0 : counts[other]);
  if (counts[index] > limit) {
    const shared = limit < face.limit ? ' Both faces share the same troops.' : '';
    return (
      'You can dial up to ' +
      limit +
      ' on this face.' +
      shared +
      ' For exceptions, turn the wheel or type a strength on it.'
    );
  }
  return undefined;
}

type Change = { amount?: number; step: number; flip?: boolean };

function editSpice({ mode, faces }: Binding, counts: number[], spend: number, { flip, amount, step }: Change) {
  if (flip) {
    return mode === 'gf92' ? 0 : spend;
  }
  if (amount !== undefined) {
    return amount;
  }
  const options = choices(mode, faces, numbered(counts));
  if (options.length === 0) {
    return undefined;
  }
  let current = 0;
  for (let i = 0; i < options.length; i++) {
    if (options[i] <= spend) {
      current = i;
    }
  }
  return options[Math.max(0, Math.min(options.length - 1, current + step))];
}

function editTroop(binding: Binding, dial: Dial, counts: number[], index: number, { flip, amount, step }: Change) {
  const { faces } = binding;
  if (!faces[index]) {
    return 'That face cannot fight.';
  }
  const cycleSupport = flip && adjustable(binding, faces[index]);
  const manual = dial.manual || cycleSupport ? faces.map((_, i) => dial.supported?.[i] ?? 0) : undefined;
  if (cycleSupport && manual) {
    manual[index] = (manual[index] + 1) % (counts[index] + 1);
  } else {
    counts[index] = flip ? 0 : (amount ?? Math.max(0, counts[index] + step));
    const error = supplyError(faces, counts, index);
    if (error) {
      return error;
    }
    if (manual) {
      manual[index] = Math.min(manual[index], counts[index]);
    }
  }
  if (manual && binding.spiceDisc === false && !counts.some((n) => n > 0)) {
    return undefined;
  }
  return manual;
}

export function edit(binding: Binding, dial: Dial, id: number, amount?: number, step = 0, flip?: boolean): Edit {
  const { faces, mode } = binding;
  const counts = faces.map((_, i) => dial.counts?.[i] ?? 0);
  const change = { amount, step, flip };
  let spend = dial.spice ?? 0;
  let manual: number[] | undefined;
  if (id === 0) {
    const cost = editSpice(binding, counts, spend, change);
    if (cost === undefined) {
      return $multi(undefined, 'Choose fewer troops.');
    }
    spend = cost;
  } else {
    const support = editTroop(binding, dial, counts, id - 1, change);
    if (typeof support === 'string') {
      return $multi(undefined, support);
    }
    manual = support;
  }
  const result = calculate(mode, faces, numbered(counts), {
    spice: spend,
    support: manual && numbered(manual),
    lower: id !== 0,
  });
  if (typeof result === 'string') {
    return $multi(undefined, result);
  }
  // An adjustment belongs to the plan and survives edits to its troops and spice.
  const adjustment = dial.strength === undefined ? 0 : dial.value - dial.strength;
  return $multi({ ...result, counts, manual: manual !== undefined, value: result.strength + adjustment });
}

export function support(binding: Binding | undefined, dial: Dial, id: number) {
  const face = binding?.faces[id - 1];
  if (binding && face && !adjustable(binding, face)) {
    return undefined;
  }
  return dial.supported?.[id - 1];
}

export function strength(n: number) {
  if (Math.abs(n) % 1 !== 0.5) {
    return String(n);
  }
  const whole = Math.floor(Math.abs(n));
  return (n < 0 ? '-' : '') + (whole > 0 ? String(whole) : '') + '½';
}

function listTroops(labels: string[], binding: Binding, dial: Declaration) {
  for (let i = 0; i < dial.counts.length; i++) {
    const count = dial.counts[i];
    if (count > 0) {
      const supported = support(binding, dial, i + 1);
      const suffix = supported === undefined ? '' : ' (' + supported + ' supported)';
      labels.push(count + ' ' + faceName(binding.faces[i]) + suffix);
    }
  }
}

export function summary(binding: Binding, dial: Declaration | { value: number; counts?: undefined }) {
  const labels = [names[binding.mode] + '   /   Strength ' + strength(dial.value)];
  if (dial.counts) {
    listTroops(labels, binding, dial);
    if (binding.mode !== 'basic') {
      labels.push(dial.spice + ' spice');
    }
    if (dial.bonus > 0) {
      labels.push('+' + dial.bonus + ' bonus');
    }
    if (dial.manual) {
      labels.push('Manual support');
    }
    if (dial.value !== dial.strength) {
      labels.push('Adjusted from ' + strength(dial.strength));
    }
  }
  return labels.join('   /   ');
}
