import type { createBattleSpice } from './battleSpice';
import type { Binding, summary } from './forceDial';
import type { createPayments } from './payments';
import { wheelTag } from './plan';
import type { createPlan } from './plan';
import type { createPlanPieces, PlanPiece, PlanPiecesPlay } from './planPieces';
import type { createReadout } from './readout';
import type { createRevealFan, RevealSpot } from './revealFan';
import type { createRevealSpace } from './revealSpace';
import type { createTableKit } from './tableKit';

export { frozen } from './plan';

export type Point = { x: number; z: number };
export type Target = Point & { y: number };
export type Flip = { wheel: string; other?: string; inventory: string };
export type Seal = Flip & { opponent: string; other: string };
export type Pledge = Target & { wheel: string; zone: string; inventory: string; battle?: number; yaw: number };
export type Opening = Omit<RevealSpot, 'cards'> & {
  sy: number;
  sz: number;
  yaw: number;
  cardYaw: number;
  shiftX: number;
  shiftZ: number;
  wheel: string;
  opponent?: string;
  inventory?: string;
  home?: Pledge;
  closed?: boolean;
  battleStep?: number;
};
export type Spot = Opening & RevealSpot & { lift?: number };
export type TurnBacks = (this: void, fraction: number) => void;
export type Piece = PlanPiece;
export type Payment = {
  status: 'open' | 'sending' | 'check' | 'manual' | 'paid';
  wheel: string;
  step?: number;
};

/*
 * A bare strength has no troop declaration.
 * The save records false after an opening finishes.
 */
type Declaration = Extract<Parameters<typeof summary>[1], { counts: number[] }>;
type Bare = {
  value: number;
  counts?: undefined;
  spice?: undefined;
  strength?: undefined;
  supported?: undefined;
  bonus?: undefined;
};
export type Dial = (Declaration | Bare) & {
  pledge?: Pledge;
  seal?: Seal;
  opening?: Opening | false;
  turn?: Spot;
  revealed?: boolean;
  payment?: Payment;
  returned?: boolean;
  station?: string;
  floating?: string;
  battle?: number;
};
type Fan = ReturnType<typeof createRevealFan>;
type Side = { seat: number };
export type WheelPlay = Omit<PlanPiecesPlay, 'wheels'> &
  Parameters<ReturnType<typeof createPayments>['home']>[1] &
  Parameters<Fan['start']>[0] & {
    phaseStep?: number;
    phases?: { id: string; before?: string }[];
    battle?: { id: number; sides?: { left?: Side; right?: Side }; point?: Point; center?: Point };
    dials?: Partial<Record<string, Binding>>;
    wheels?: Partial<Record<string, Dial>>;
  };
export type Paint = (object: GObject, owner: string, dial?: Dial, play?: WheelPlay) => void;
type Kit = ReturnType<typeof createTableKit>;
export type WheelServices = Pick<Kit, 'seats' | 'pieces' | 'table' | 'files' | 'forces'> & {
  occupant: Kit['seating']['occupant'];
  fan: Fan;
  space: ReturnType<typeof createRevealSpace>;
  crestTurnSeconds: number;
  plan: Pick<ReturnType<typeof createPlan>, 'zoneOf' | 'paint' | 'change' | 'hide' | 'troop'>;
  readout: ReturnType<typeof createReadout>;
  planPieces: Pick<
    ReturnType<typeof createPlanPieces>,
    'start' | 'add' | 'owner' | 'list' | 'lock' | 'signature' | 'publish'
  >;
  spice: ReturnType<typeof createBattleSpice>;
  payments: Pick<ReturnType<typeof createPayments>, 'inBattle' | 'isSpice' | 'battleSeat' | 'home' | 'bank'>;
};

export function identify(object: GObject) {
  return wheelTag(object.getGMNotes() ?? '', 'dz:wheel:');
}

export function display(object: GObject) {
  return wheelTag(object.getGMNotes() ?? '', 'dz:reveal:');
}

export function committed(dial: Dial | undefined, play: WheelPlay) {
  return !!(dial?.pledge || dial?.opening || (dial?.battle !== undefined && dial.battle === play.battle?.id));
}

/*
 * Each pair has one seal.
 * An unrelated wheel cannot answer it.
 */
export function pending(play: WheelPlay, owner: string) {
  const wheels = play.wheels ?? {};
  for (const first in wheels) {
    const dial = wheels[first];
    if (dial?.seal) {
      const { seal } = dial;
      if (first === owner || seal.opponent === owner) {
        return { first, dial, seal };
      }
    }
  }
  return undefined;
}
