import { stripMarkup } from './label';
import { usesOnly } from './meshPaths';
import type { OpeningPlay } from './openingState';
import { stepOf } from './openingSteps';
import type { SetupTable } from './openingSteps';
import { seatField } from './spiceTags';

type Declaration = { id: string; type?: string; before: string };
export type Kit = {
  seat: number;
  variant: { name: string; variantName?: string; token: string };
  definition: {
    token?: string;
    emblemObj?: string;
    prediction?: string;
    cardbacks?: { prediction?: string };
    data: { themeColor?: string; extraPhases?: Declaration[] };
  };
};

export type Faction = { name: string; token: string; owner: PlayerSeatColor; emblemObj?: string };
export type Draft = { owner: PlayerSeatColor; front?: string; choice?: number; turn: number };
export type Row = Draft & {
  seat: number;
  order: number;
  id: string;
  back?: string;
  token: string;
  color?: string;
  sealed?: boolean;
  revealed?: boolean;
};
type Predictions = { roster: Faction[]; rows: Row[] };
export type Play = Pick<OpeningPlay, 'opening' | 'queue'> & Pick<SetupTable, 'inlays'> & { predictions?: Predictions };

const prefix = 'dz:prediction:';

// Collapse whitespace without trimming either end of a saved faction name.
function rosterName(variant: Kit['variant']) {
  const name = stripMarkup(`${variant.name} / ${variant.variantName ?? 'Original'}`);
  let result = '';
  let gap = false;
  for (let i = 0; i < name.length; i++) {
    const code = name.charCodeAt(i);
    const space = code === 32 || (code >= 9 && code <= 13);
    if (!space || !gap) {
      result += space ? ' ' : name[i];
    }
    gap = space;
  }
  return result;
}

// Saves identify a prediction by its seat, declaration ID and original one-based order.
export function prepare(kits: Kit[], seats: readonly PlayerSeatColor[], setupTargets: readonly string[]) {
  const roster: Faction[] = [];
  const rows: Row[] = [];
  for (const { seat, variant, definition } of kits) {
    const owner = seats[seat - 1];
    const token = definition.token ?? variant.token;
    roster.push({ name: rosterName(variant), token, owner, emblemObj: definition.emblemObj });
    const entries = definition.data.extraPhases ?? [];
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      if (entry.type === 'prediction' && setupTargets.includes(entry.before)) {
        rows.push({
          owner,
          seat,
          order: i + 1,
          id: entry.id,
          front: definition.prediction,
          back: definition.cardbacks?.prediction,
          token,
          color: definition.data.themeColor,
          turn: 1,
        });
      }
    }
  }
  if (rows.length > 0) {
    return { roster, rows };
  }
}

export function current({ opening, predictions }: Play) {
  const step = stepOf(opening);
  if (step?.kind === 'prediction') {
    return predictions?.rows.find((row) => row.seat === step.seat && row.id === step.id && row.order === step.order);
  }
}

export function ready(play: Play) {
  const row = current(play);
  return !row || row.sealed === true;
}

export function identify(object?: Partial<Pick<GObject, 'getGMNotes'>>): LuaMultiReturn<[number?, string?]> {
  if (!object?.getGMNotes) {
    return $multi();
  }
  const tag = object.getGMNotes() ?? '';
  const index = seatField(tag, prefix);
  if (index !== undefined) {
    const kind = tag.slice(tag.indexOf(':', prefix.length) + 1);
    if (usesOnly(kind, 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ')) {
      return $multi(index, kind);
    }
  }
  return $multi(undefined, undefined);
}
