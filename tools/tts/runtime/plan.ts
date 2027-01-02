import { usesOnly } from '../../../src/shared/ascii';
import { api, barePath } from './files';
import { hasHolder, isFog, tagOwner } from './hands';
import { busy } from './motion';
import { taggedSeat } from './ring';
import type { Occupant } from './seatPlan';
import type { createTableKit } from './tableKit';

type Kit = ReturnType<typeof createTableKit>;
type Services = {
  seats: Kit['seats'];
  table: Pick<Kit['table'], 'covers'>;
  pieces: Pick<Kit['pieces'], 'tileFront' | 'rounded'>;
  seating: Pick<Kit['seating'], 'occupant'>;
  forces: Pick<Kit['forces'], 'identify'>;
};
type Side = { seat: number; ready: boolean };
export type PlanDial = { revealed?: boolean; opening?: object | false; pledge?: object };
export type PlanPlay = {
  previews?: { leaders?: Partial<Record<string, string[]>> };
  battle?: { stage: string; sides: Partial<Record<'left' | 'right', Side>> };
  queue?: object;
  wheels?: Partial<Record<string, PlanDial>>;
};
type Row = {
  owner: string;
  ink: string;
  wheel?: GObject;
  public?: boolean;
  paused?: boolean;
  actor?: Occupant;
  author?: Occupant;
  returning?: { battle: NonNullable<PlanPlay['battle']>; waitingForVacancy: boolean };
  lockId?: string;
  side?: Side;
  assets?: CustomAsset[];
  faces?: Partial<Record<number, string>>;
};

export function frozen(dial?: PlanDial) {
  return !!(dial?.revealed || dial?.opening || dial?.pledge);
}

const modeCharacters = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

// Keep the alphanumeric mode recorded in the tag, even on older wheels.
export function wheelTag(tag: string, prefix = 'dz:wheel:') {
  const owner = tagOwner(tag, prefix);
  if (owner !== undefined) {
    const mode = tag.slice(prefix.length + owner.length + 1);
    if (usesOnly(mode, modeCharacters)) {
      return { owner, mode };
    }
  }
  return undefined;
}

function zoneOf(object?: GObject) {
  if (!object || object.isDestroyed() || hasHolder(object.held_by_color)) {
    return undefined;
  }
  let shield: GObject | undefined;
  for (const zone of object.getZones()) {
    if (zone.getGMNotes() === 'dz:private') {
      if (shield || zone.isDestroyed()) {
        return undefined;
      }
      shield = zone;
    }
  }
  return shield;
}

// A locked wheel or card may disappear from getZones. Its saved shield must still be the only one here.
export function overlapsFog(savedZone: string, p: Vector, covers: Kit['table']['covers']) {
  for (const other of getObjects()) {
    if (
      other.getGUID() !== savedZone &&
      isFog(other) &&
      Math.abs(p.y - other.getPosition().y) <= other.getScale().y / 2 &&
      covers(other, p, 0)
    ) {
      return true;
    }
  }
  return false;
}

function clearSavedLabels() {
  for (const object of getObjects()) {
    const tag = object.getGMNotes() ?? '';
    if (tag.startsWith('dz:wheel:') || tag.startsWith('dz:dial:')) {
      object.UI.setXml('');
    }
  }
}

export function createPlan({ seats, table: { covers }, pieces, seating, forces }: Services) {
  let play: PlanPlay = {};
  let rows: Partial<Record<string, Row>> = {};
  let nextTarget = 0;

  // A portrait keeps its printed slot while the player uses it in a battle.
  function prepare(objects: GObjectData[]) {
    const leaders: Partial<Record<string, string[]>> = {};
    for (const piece of objects) {
      const seat = taggedSeat(piece.GMNotes, 'dz:leader:');
      const owner = seat === undefined ? undefined : seats()[seat - 1];
      if (owner && piece.CustomImage) {
        const list = (leaders[owner] ??= []);
        const front = pieces.tileFront(piece);
        if (front !== undefined) {
          list.push(front);
        }
      }
    }
    return { leaders };
  }

  // TTS may resolve a name from another wheel's assets. Load each seat's faces once, under unique names.
  function catalogue(owner: string) {
    const assets: CustomAsset[] = [];
    const faces: NonNullable<Row['faces']> = {};
    for (const piece of getObjects()) {
      const [color, index] = forces.identify(piece);
      if (owner === color && index > 0 && !faces[index]) {
        const url = pieces.tileFront(piece.getData());
        if (url?.startsWith(api + 'images/')) {
          const name = 'plan' + owner + index;
          assets.push({ name, url: barePath(url).includes('/faction-troops/') ? pieces.rounded(url) : url });
          faces[index] = name;
        }
      }
    }
    return { assets, faces };
  }

  function rowFor(owner: string): Row {
    rows[owner] ??= { owner, ink: '' };
    return rows[owner];
  }

  function troop(owner: string, index: number, x: number, y: number) {
    if (!play.previews) {
      return '';
    }
    const row = rowFor(owner);
    if (!row.faces) {
      const { assets, faces } = catalogue(owner);
      row.assets = assets;
      row.faces = faces;
    }
    const face = row.faces[index];
    if (!face) {
      return '';
    }
    return `<Image visibility="${owner}" image="${face}" position="${x} ${y} -17" width="46" height="46" raycastTarget="false"/>`;
  }

  function occupantOf(owner: string) {
    // Wheel owners come from the saved seat colors. Only the simulator knows who occupies one now.
    return seating.occupant(owner as PlayerSeatColor);
  }

  function privateWheel(wheel: GObject, owner: string) {
    const zone = zoneOf(wheel);
    if (!zone || wheel.is_face_down || !covers(zone, wheel.getPosition(), 0)) {
      return false;
    }
    const data = zone.getData();
    return data.Name === 'FogOfWarTrigger' && data.FogColor === owner && !data.FogReverseHiding;
  }

  function claim(row: Row) {
    const { battle } = play;
    const { owner, wheel, actor } = row;
    if (battle?.stage !== 'preparing' || row.public || row.paused || !actor || actor !== occupantOf(owner)) {
      return undefined;
    }
    if (!wheel || frozen(play.wheels?.[owner]) || !privateWheel(wheel, owner)) {
      return undefined;
    }
    for (const side of Object.values(battle.sides)) {
      if (seats()[side.seat - 1] === owner && !side.ready) {
        return side;
      }
    }
    return undefined;
  }

  function render(row: Row) {
    const { owner, wheel } = row;
    if (!wheel) {
      return;
    }
    row.lockId = undefined;
    row.side = undefined;
    if (row.author && !row.public && row.author !== occupantOf(owner)) {
      row.paused = true;
    }
    if (row.public || row.paused) {
      row.actor = undefined;
    }
    if (row.paused && !row.public) {
      wheel.UI.setXml('');
      return;
    }
    let xml = row.ink;
    const side = claim(row);
    if (side) {
      // The same player can leave a side and reclaim it before a click arrives.
      row.lockId = 'lock' + ++nextTarget;
      row.side = side;
      xml += `<Text id="${row.lockId}" visibility="${owner}" position="0 -264 6" width="324" height="58" fontSize="28" fontStyle="Bold" color="#F6CF89" outline="#14100C" outlineSize="1 1" raycastTarget="true" onClick="Global/lockBattlePlan">Ready battleplan</Text>`;
    }
    if (row.assets) {
      wheel.UI.setXml(xml, row.assets);
      row.assets = undefined;
    } else {
      wheel.UI.setXml(xml);
    }
  }

  function refreshClaims() {
    for (const row of Object.values(rows)) {
      if (row?.wheel && !row.wheel.isDestroyed() && row.side !== claim(row)) {
        render(row);
      }
    }
  }

  function stop(row: Row) {
    row.actor = undefined;
    if (row.side && row.wheel && !row.wheel.isDestroyed()) {
      render(row);
    }
  }

  function start(game: PlanPlay) {
    play = game;
    rows = {};
    /* The player behind a saved shield may have changed. Wait for input before showing a private dial. */
    for (const [owner, dial] of Object.entries(game.wheels ?? {})) {
      if (dial && !dial.revealed) {
        rowFor(owner).paused = true;
      }
    }
    clearSavedLabels();
  }

  function paint(wheel: GObject, owner: string, dial: PlanDial | undefined, ink: string) {
    const row = rowFor(owner);
    row.wheel = wheel;
    row.ink = ink;
    row.public = !!(dial?.revealed || dial?.opening);
    render(row);
  }

  function hideAll() {
    for (const row of Object.values(rows)) {
      if (row) {
        stop(row);
      }
    }
  }

  function hide(object: GObject) {
    const tag = object.getGMNotes() ?? '';
    if (tag === 'dz:private') {
      hideAll();
      return;
    }
    const owner = wheelTag(tag)?.owner;
    const row = owner && rows[owner];
    if (row) {
      stop(row);
    }
  }

  /* The returning spectator can appear before TTS has cleared the old seat. */
  function connection(player: Player, connected: boolean) {
    for (const row of Object.values(rows)) {
      if (row?.author && player.steam_id === row.author) {
        const spectator = player.color === 'Grey';
        row.returning =
          connected && row.paused && play.battle && (spectator || player.color === row.owner)
            ? { battle: play.battle, waitingForVacancy: spectator }
            : undefined;
      }
    }
  }

  function pause(row: Row, occupant: Occupant) {
    /* A seat can be empty, occupied anonymously, then identify the player. */
    if (!occupant && row.returning) {
      row.returning.waitingForVacancy = false;
    } else if (occupant && occupant !== true && occupant !== row.author) {
      row.author = undefined;
      row.returning = undefined;
    }
    if (!row.paused && row.wheel && !row.wheel.isDestroyed()) {
      row.paused = true;
      render(row);
    }
  }

  function checkSeat(row: Row, color?: PlayerColor) {
    const { owner, wheel } = row;
    const occupant = occupantOf(owner);
    if (color === owner || row.author !== occupant) {
      pause(row, occupant);
    } else if (row.paused) {
      resume(row);
    } else if (color !== undefined && row.side && wheel && !wheel.isDestroyed()) {
      /* A color change omits the previous seat. Retire queued clicks but keep both buttons usable. */
      render(row);
    } else if (!row.side && claim(row)) {
      /* The wheel can regain its zone after a visit without another zone event. */
      render(row);
    }
  }

  function resume(row: Row) {
    const { owner, wheel, returning } = row;
    if (!returning || returning.waitingForVacancy || returning.battle !== play.battle) {
      return;
    }
    /* A replacement can sit down before TTS updates the old account on the seat. */
    const watching = Player.getSpectators?.().some((p) => p.color === 'Grey' && p.steam_id === row.author);
    if (!watching && wheel && privateWheel(wheel, owner)) {
      change(wheel, owner);
    }
  }

  function seatChange(color?: PlayerColor) {
    for (const row of Object.values(rows)) {
      if (row?.author && !row.public) {
        checkSeat(row, color);
      }
    }
  }

  /* A visit or a verified return supplies the owner. A zone event can only refresh Ready. */
  function change(wheel: GObject, color?: string) {
    const owner = wheelTag(wheel.getGMNotes() ?? '')?.owner;
    if (!owner || play.queue) {
      return;
    }
    const row = rowFor(owner);
    if (color) {
      if (color !== owner || row.public) {
        stop(row);
        return;
      }
      const actor = occupantOf(owner);
      if (!actor) {
        stop(row);
        return;
      }
      const changed = row.actor !== actor || row.wheel !== wheel;
      row.actor = actor;
      row.author = actor;
      row.returning = undefined;
      row.wheel = wheel;
      if (row.paused || changed) {
        row.paused = undefined;
        render(row);
        return;
      }
    }
    if (row.wheel === wheel && row.side !== claim(row)) {
      render(row);
    }
  }

  function usable(wheel: GObject, owner: PlayerColor) {
    return !wheel.isDestroyed() && wheelTag(wheel.getGMNotes() ?? '')?.owner === owner && !busy(wheel);
  }

  function press(wheel: GObject, color?: PlayerColor) {
    if (!color || play.battle?.stage !== 'preparing' || !usable(wheel, color)) {
      return undefined;
    }
    const row = rowFor(color);
    if (row.wheel && row.wheel !== wheel) {
      return undefined;
    }
    change(wheel, color);
    return row.side !== undefined && row.side === claim(row);
  }

  /* A delayed Ready click must never count as a visit by a replacement. */
  function lockTarget(owner: PlayerColor, id?: string) {
    const row = rows[owner];
    if (id && row?.lockId === id && row.side && row.wheel && usable(row.wheel, owner) && row.side === claim(row)) {
      return row.wheel;
    }
    return undefined;
  }

  return {
    prepare,
    troop,
    covers,
    zoneOf,
    refreshClaims,
    lockTarget,
    start,
    paint,
    hide,
    connection,
    seatChange,
    change,
    press,
  };
}
