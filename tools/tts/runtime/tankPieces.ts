import { hasHolder } from './hands';
import type { Mark } from './inlay';
import { strengths } from './leaders';
import type { createLeaders } from './leaders';
import { phaseAt } from './order';
import type { createPieces } from './pieces';
import type { createPlanPieces, PlanPiecesPlay } from './planPieces';
import { taggedSeat } from './ring';
import type { createSeating } from './seating';
import { digits } from './spiceTags';
import type { createTabletop } from './tabletop';
import type { createVats } from './vats';
import { vector } from './vector';

type Kit = {
  seat: number;
  variant: { name: string };
  definition: Parameters<typeof strengths>[0] & {
    data: { themeColor?: string; troops?: { name: string }[]; rules?: { revivalText?: string } };
  };
};
export type Troop = { name: string; home?: VectorTuple; width?: number };
export type Row = {
  seat: number;
  name?: string;
  color?: string;
  revival?: string;
  troops?: Troop[];
  strengths?: (number | false)[];
  centered?: boolean;
  selected?: string;
};
type Leaders = ReturnType<typeof createLeaders>;
export type Vats = ReturnType<typeof createVats>;
export type Play = Pick<PlanPiecesPlay, 'plans'> &
  Parameters<Leaders['ranks']>[0] & {
    tanks?: Row[];
    tankSizes?: Partial<Record<string, VectorTuple>>;
    manualTanks?: boolean;
    phases?: NonNullable<Parameters<typeof phaseAt>[0]>;
    phaseStep?: number;
    battle?: object;
    inlays?: Mark[];
  };
export type Services = {
  seats: (this: void) => readonly PlayerSeatColor[];
  table: Pick<
    ReturnType<typeof createTabletop>,
    'notify' | 'scale' | 'station' | 'radius' | 'shipmentDepth' | 'participating' | 'inHandOrHidden'
  >;
  pieces: Pick<ReturnType<typeof createPieces>, 'tint' | 'deposit' | 'looseTiles'>;
  leaders: Pick<Leaders, 'ranks' | 'sort' | 'atHome'>;
  vats: Vats;
  occupant: ReturnType<typeof createSeating>['occupant'];
  planPieces: Pick<ReturnType<typeof createPlanPieces>, 'owner'>;
};
export type Group = {
  row: Row;
  angle: number;
  leaders: GObject[];
  troops: Record<string, GObject[]>;
  kinds: string[];
  moving?: boolean;
};
export type Bay = { row: Row; ranks: ReturnType<Leaders['ranks']>; busy?: boolean; returning?: string };
export type Source = { seat: number; kind: string; count: number; parent?: Source; picked?: boolean };
export type Session = {
  bays: Partial<Record<number, Bay>>;
  sources: Partial<Record<string, Source>>;
  fromTanks: Partial<Record<string, true>>;
  outside: Partial<Record<string, true>>;
  flipping: Partial<Record<string, (this: void) => void>>;
  trackedStep?: number;
  deferred?: Play;
};

/* Seat and troop numbers distinguish homebrew units with identical names. */
export function roster(kits: Kit[], plan: GObjectData[] = []) {
  const homes: Partial<Record<string, GObjectData['Transform']>> = {};
  for (const piece of plan) {
    if (piece.GMNotes?.startsWith('dz:troop:')) {
      homes[piece.GMNotes] = piece.Transform;
    }
  }
  return kits.map(({ seat, variant, definition }) => {
    const { data } = definition;
    const troops = (data.troops ?? []).map(({ name }, i) => {
      const t = homes['dz:troop:' + seat + ':' + (i + 1)];
      return { name, home: t && vector(t.posX, 1, t.posZ), width: t && 2 * t.scaleX };
    });
    return {
      seat,
      name: variant.name,
      color: data.themeColor,
      revival: data.rules?.revivalText,
      troops,
      centered: true,
      strengths: strengths(definition),
    };
  });
}

export function revival(session: Session, play: Play) {
  const phase = phaseAt(play.phases, play.phaseStep ?? 0);
  return session.deferred !== play && phase?.id === 'revival' && !phase.before;
}

export function tracking(session: Session, play: Play) {
  return session.trackedStep === (play.phaseStep ?? 0) && revival(session, play) && !play.queue && !play.battle;
}

export function held(piece: GObject) {
  return hasHolder(piece.held_by_color);
}

/* A tile already on its way home must stay out of the next sort. */
export function destination(piece: GObject) {
  return piece.getPositionSmooth?.() ?? piece.getPosition();
}

export function inside(vats: Vats, piece: GObject, edge = vats.inner) {
  const { x, z } = destination(piece);
  if (x === undefined || z === undefined) {
    return false;
  }
  const r = Math.sqrt(x * x + z * z);
  return r >= edge && r <= vats.outer && -z * Math.tan(vats.halfAngle) >= Math.abs(x);
}

function nativeTile(piece: GObject) {
  return piece.type === 'Tile' || piece.type === 'Custom_Tile' || piece.type === 'Custom_Tile_Stack';
}

const troopPrefix = 'dz:troop:';

/* A native stack may carry the tag on its members only.
   Mixed stacks stay put. */
function pieceTag(piece: GObject) {
  const notes = piece.getGMNotes() ?? '';
  if (piece.type !== 'Stack') {
    return nativeTile(piece) ? notes : undefined;
  }
  const members = (piece.getObjects() ?? []) as ObjectData[];
  if (members.length === 0) {
    return undefined;
  }
  const tag = notes === '' ? (members[0].gm_notes ?? '') : notes;
  if (members.every((item) => item.gm_notes === tag)) {
    return tag;
  }
  return undefined;
}

export function identity(piece: GObject): LuaMultiReturn<[] | [number, string]> {
  const notes = pieceTag(piece);
  if (notes === undefined) {
    return $multi();
  }
  const leader = taggedSeat(notes, 'dz:leader:');
  if (leader !== undefined) {
    return $multi(leader, 'leader');
  }
  if (notes.startsWith(troopPrefix)) {
    const end = notes.indexOf(':', troopPrefix.length);
    const seat = digits(notes.slice(troopPrefix.length, end < 0 ? notes.length : end));
    /* Older troops have no kind.
       Keep the empty string as a selectable key. */
    const kind = end < 0 ? '' : notes.slice(end + 1);
    if (seat !== undefined && (kind === '' || digits(kind) !== undefined)) {
      return $multi(seat, kind);
    }
  }
  return $multi();
}

export function matching(piece: GObject, seat: number, kind: string) {
  if (piece.type === 'Stack') {
    const [owner, id] = identity(piece);
    return owner === seat && id === kind && piece.getObjects().length === piece.getQuantity();
  }
  const tag = troopPrefix + seat + (kind === '' ? '' : ':' + kind);
  if (!nativeTile(piece) || piece.getGMNotes() !== tag) {
    return false;
  }
  return piece.getQuantity() <= 1 || (piece.getData().ContainedObjects ?? []).every((member) => member.GMNotes === tag);
}

export function valid(piece: GObject, row: Row, kind: string) {
  if (kind === 'leader') {
    return piece.getQuantity() <= 1;
  }
  return (!row.troops || row.troops[Number(kind) - 1] !== undefined) && matching(piece, row.seat, kind);
}

export function troopSize(piece: GObject, diameter: number) {
  const scale = piece.getScale();
  if (Math.abs(scale.x * 2 - diameter) > 0.001) {
    piece.setScale(vector(diameter / 2, scale.y, diameter / 2));
  }
}

export function middle(vats: Vats, index: number, count: number) {
  return vats.halfAngle * ((2 * index + 1) / count - 1);
}

function nextKind(kinds: string[], current: string, change: number) {
  const saved = Number(current);
  const selected = Number.isNaN(saved) ? 0 : saved;
  let next = change > 0 ? kinds[0] : kinds.at(-1)!;
  for (const kind of kinds) {
    const index = Number(kind);
    if (change > 0 && index > selected) {
      return kind;
    }
    if (change < 0 && index < selected) {
      next = kind;
    }
  }
  return next;
}

/* A pickup hides a stack from the layout.
   Only a turn of the medal or an explicit pick changes the saved choice. */
export function selectTroop(row: Row, { kinds, troops }: Group, change: number) {
  if (kinds.length === 0) {
    return undefined;
  }
  row.selected ??= kinds[0];
  if (change !== 0) {
    row.selected = nextKind(kinds, row.selected, change);
  }
  return troops[row.selected];
}
