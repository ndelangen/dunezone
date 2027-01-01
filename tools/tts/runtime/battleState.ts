import type { BattleOutcome } from '../../../src/shared/play/battleCalls';
import { stripMarkup } from './label';
import type { Row } from './orderRows';
import type { Play as TerrainPlay } from './terrain';

export type Point = { x: number; y: number; z: number };
export type SideKey = 'left' | 'right';
export type Control = BattleOutcome | 'control' | 'plan';
export type Side = { seat: number; ready: boolean; choice?: BattleOutcome };
export type Battle = {
  id: number;
  above?: boolean;
  stage: 'preparing' | 'countdown' | 'opening' | 'revealed';
  sides: Partial<Record<SideKey, Side>>;
  point: Point;
  center: Point;
  index?: number;
  name: string;
  tableChoice?: BattleOutcome;
};

type Wheel = { opening?: object | false; turn?: object; revealed?: boolean };
type Result = { name: string; left: number; right: number; outcome: BattleOutcome };
export type Play = TerrainPlay & {
  count: number;
  phaseStep?: number;
  phases?: { id: string }[];
  order?: Row[];
  battle?: Battle;
  battleSerial?: number;
  battleResults?: Result[];
  wheels?: Partial<Record<PlayerSeatColor, Wheel>>;
  queue?: object;
  result?: object;
};

export const sides: readonly SideKey[] = ['left', 'right'];
export const slots = { left: -3.312, right: 3.312 };

export function hit(battle: Battle, point: Pick<Point, 'x' | 'z'>) {
  if (battle.stage === 'preparing') {
    for (const key of sides) {
      if ((point.x - battle.center.x - slots[key]) ** 2 + (point.z - battle.center.z) ** 2 < 2.16 ** 2) {
        return key;
      }
    }
  }
  return undefined;
}

export function faction(play: Play, side?: Side) {
  if (side) {
    return play.order?.find((row) => row.seat === side.seat);
  }
  return undefined;
}

/* Both seats stay in the save even when the table calls no winner. */
export function recordResult(play: Play, battle: Battle, outcome: BattleOutcome) {
  const { name, sides } = battle;
  const results = (play.battleResults ??= []);
  results.unshift({ name, left: sides.left!.seat, right: sides.right!.seat, outcome });
  if (results.length > 20) {
    results.pop();
  }
}

export function announcement(play: Play, battle: Battle, outcome: BattleOutcome) {
  const winner = outcome !== 'none' && faction(play, battle.sides[outcome]);
  const result = winner ? winner.name + ' wins' : 'No winner';
  return stripMarkup(battle.name + '   ·   ' + result, '');
}
