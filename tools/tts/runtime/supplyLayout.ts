import type { Opening, Step } from './openingState';
import { vector } from './vector';

export const inside = 19.03;
export const outside = 21.36;
export const row = 3.34;

/* Each eye sits above the spice pile it forecasts. Leave reserve free for faction effects. */
export const wells = {
  treachery: { x: -inside, z: row, icon: 'projectile' },
  spent: { x: -outside, z: row, icon: 'flip' },
  waiting: { x: -outside, z: 0, icon: 'bidding_standalone' },
  reserve: { x: -outside, z: -row, icon: 'hand-receiving' },
  current: { x: -inside, z: 0, icon: 'hammer', tint: '#E8BA72' },
  spice: { x: inside, z: 2 * row, icon: 'spice-blow_standalone' },
  peekA: { x: inside, z: row, icon: 'eye', tint: '#759DA4' },
  peekB: { x: outside, z: row, icon: 'eye', tint: '#759DA4' },
  first: { x: inside, z: 0, icon: 'spice' },
  second: { x: outside, z: 0, icon: 'spice' },
  storm: { x: inside, z: -row, icon: 'storrm_standalone' },
  used: { x: outside, z: -row, icon: 'storrm_standalone' },
};
export type WellKey = keyof typeof wells;
export const wellKeys = Object.keys(wells) as WellKey[];
export type SupplyStage = 'all' | 'treachery' | 'none';
export type SupplyOpening = Partial<
  Pick<Opening, 'players' | 'index' | 'steps' | 'fate' | 'centerDeal' | 'shuffleOnArrival'>
>;
export type SupplyPlay = { opening?: SupplyOpening; queue?: GObjectData[] };

const supply = 'dz:supply:';

export function slotOf(tag?: string) {
  if (tag?.startsWith(supply)) {
    const end = tag.indexOf('|', supply.length);
    return tag.slice(supply.length, end < 0 ? tag.length : end);
  }
  return undefined;
}

export function isWell(slot?: string): slot is WellKey {
  const keys: readonly string[] = wellKeys;
  return slot !== undefined && keys.includes(slot);
}

export function near(x: number, z: number, cx: number, cz: number) {
  return x !== undefined && z !== undefined && (x - cx) ** 2 + (z - cz) ** 2 < 0.08 ** 2;
}

export type PlanServices = {
  case: (this: void, contents: GObjectData[]) => GObjectData;
  bankData: (this: void, front: string) => GObjectData;
  bankX: number;
  bankZ: number;
};
export type Shared = (GObjectData & { supplySlot?: string })[] & { draws?: object; skills?: Record<string, boolean> };
type Place = (this: void, plan: GObjectData[], piece: GObjectData, x: number, z: number, seat?: number) => void;

export function createPlan(services: PlanServices) {
  return (plan: GObjectData[], shared: Shared, spice: { front: string }, place: Place) => {
    const taken: Partial<Record<WellKey, boolean>> = {};
    const extras: GObjectData[] = [];
    for (const piece of shared) {
      // A single spice expansion card can already carry the main deck's weather tag.
      const slot = piece.supplySlot ?? slotOf(piece.GMNotes);
      delete piece.supplySlot;
      if (slot === 'treachery' || slot === 'fate') {
        for (const card of piece.ContainedObjects ?? [piece]) {
          card.GMNotes = piece.GMNotes;
        }
      }
      if (isWell(slot) && !taken[slot]) {
        const { x, z } = wells[slot];
        place(plan, piece, x, z);
        taken[slot] = true;
      } else {
        extras.push(piece);
      }
    }
    if (extras.length > 0 || shared.draws) {
      const storage = services.case(extras);
      place(plan, storage, 0, storage.Transform.posZ);
    }
    place(plan, services.bankData(spice.front), services.bankX, services.bankZ);
  };
}

function stageForStep(step: Step, past: boolean): SupplyStage | undefined {
  if (step.before) {
    return undefined;
  }
  if (step.kind === 'forces' || step.kind === 'storm') {
    return 'all';
  }
  if (step.kind === 'treachery') {
    return past ? 'all' : 'treachery';
  }
  return undefined;
}

/* Some saves place troops before the deal. A faction may also insert a prediction after it. */
export function stage({ opening }: Pick<SupplyPlay, 'opening'>): SupplyStage {
  const steps = opening?.steps;
  const current = (opening?.index ?? 1) - 1;
  if (!steps?.[current]) {
    return 'all';
  }
  for (let i = 0; i <= current; i++) {
    const visible = stageForStep(steps[i], i < current);
    if (visible) {
      return visible;
    }
  }
  return 'none';
}

/* The ninth crest starts a second row. Leave one card width between that row and the deal. */
export function dealSpot(opening: SupplyOpening, x: number) {
  return vector(x, 1.15, (opening.players?.length ?? 0) > 8 ? 5.25 : 4);
}

export function centerSpot(opening: SupplyOpening) {
  return dealSpot(opening, opening.fate ? -1.38 : 0);
}

export function treacherySpot(play: Pick<SupplyPlay, 'opening'>) {
  const { x, z } = wells.treachery;
  return play.opening && stage(play) !== 'all' ? centerSpot(play.opening) : vector(x, 0.96, z);
}
