import { busy } from './motion';
import { nearPlate, quantity } from './spiceSpot';
import { held, identity, inside, matching, middle, tracking, troopSize, valid } from './tankPieces';
import type { Group, Play, Row, Services, Session, Source } from './tankPieces';

type Events = {
  layout: (this: void, play: Play) => void;
  manual: (this: void, play: Play, seat: number) => void;
};

function moving(piece: GObject) {
  return piece.spawning || busy(piece) || piece.isSmoothMoving?.();
}

function origin(piece: GObject, seat: number, kind: string): Source {
  return { seat, kind, count: quantity(piece) };
}

function add(group: Group, piece: GObject, kind: string) {
  if (kind === 'leader') {
    group.leaders.push(piece);
  } else {
    if (!group.troops[kind]) {
      group.kinds.push(kind);
      group.troops[kind] = [];
    }
    group.troops[kind].push(piece);
  }
}

function sort(group: Group) {
  group.kinds.sort((a, b) => Number(a) - Number(b));
  for (const pile of Object.values(group.troops)) {
    pile.sort((a, b) => {
      const difference = b.getQuantity() - a.getQuantity();
      if (difference !== 0) {
        return difference;
      }
      const first = a.getGUID();
      const second = b.getGUID();
      if (first === second) {
        return 0;
      }
      return first < second ? -1 : 1;
    });
  }
}

export function createTracking({ table, vats }: Services, session: Session, { layout, manual }: Events) {
  /* A pickup changes the physical position before it changes the player's claim. */
  function casualties(play: Play) {
    const roster: Record<number, Row> = {};
    const available: Record<number, boolean> = {};
    for (const row of play.tanks ?? []) {
      roster[row.seat] = row;
    }
    for (const piece of getObjects()) {
      const [seat, kind] = identity(piece);
      if (seat !== undefined && roster[seat] && !available[seat]) {
        const source = session.sources[piece.getGUID()];
        const here = !held(piece) && inside(vats, piece) && !table.inHandOrHidden(piece);
        if ((here || (source && (source.picked || held(piece) || moving(piece)))) && valid(piece, roster[seat], kind)) {
          available[seat] = true;
        }
      }
    }
    return available;
  }

  function recordPiece(
    group: Group,
    piece: GObject,
    kind: string,
    edge: number | undefined,
    present?: Record<string, Source>
  ) {
    const id = piece.getGUID();
    const source = session.sources[id];
    const here = inside(vats, piece, edge) && !table.inHandOrHidden(piece);
    if (present && source && (source.picked || held(piece) || moving(piece))) {
      present[id] = source;
    }
    if (!here || held(piece) || !valid(piece, group.row, kind)) {
      return;
    }
    if (present) {
      present[id] ??= origin(piece, group.row.seat, kind);
    }
    if (session.flipping[id] || busy(piece)) {
      group.moving = true;
    } else if (!piece.getLock()) {
      add(group, piece, kind);
    }
  }

  /* TTS can retire both GUIDs when tiles merge.
     Rebuild occupied columns once per batch. */
  function occupants(play: Play, edge?: number, observe?: boolean) {
    const groups: Record<number, Group> = {};
    const present: Record<string, Source> | undefined = observe ? {} : undefined;
    const rows = play.tanks ?? [];
    rows.forEach((row, i) => {
      groups[row.seat] = { angle: middle(vats, i, rows.length), leaders: [], troops: {}, kinds: [], row };
    });
    for (const piece of getObjects()) {
      const [seat, kind] = identity(piece);
      if (seat !== undefined && groups[seat]) {
        recordPiece(groups[seat], piece, kind, edge, present);
      }
    }
    if (present) {
      session.sources = present;
    }
    for (const group of Object.values(groups)) {
      sort(group);
    }
    return groups;
  }

  function lostTiles(rest: GObject, source: Source, amount: number) {
    return (
      (source.picked || held(rest) || inside(vats, rest)) &&
      matching(rest, source.seat, source.kind) &&
      source.count - quantity(rest) >= amount
    );
  }

  function nearby(piece: GObject, p: Vector, rest: GObject) {
    const q = rest.getPosition();
    const reach = piece.getScale().x + rest.getScale().x + 0.45;
    return p.x !== undefined && p.z !== undefined && q.x !== undefined && q.z !== undefined && nearPlate(p, q, reach);
  }

  /* A native split can skip pickup and container events.
     Match only a nearby stack that lost enough tiles. */
  function splitSource(piece: GObject, seat: number, kind: string) {
    if (kind === 'leader' || session.outside[piece.getGUID()]) {
      return undefined;
    }
    const amount = quantity(piece);
    const p = piece.getPosition();
    for (const [id, source] of Object.entries(session.sources)) {
      const candidate = source?.seat === seat && source.kind === kind && source.count > amount;
      if (candidate) {
        const rest = getObjectFromGUID(String(id));
        if (rest && rest !== piece && lostTiles(rest, source, amount) && nearby(piece, p, rest)) {
          const guess = origin(piece, seat, kind);
          guess.parent = source;
          return guess;
        }
      }
    }
    return undefined;
  }

  function removed(piece: GObject, destination: GObject, play: Play) {
    if (!tracking(session, play)) {
      return;
    }
    const [seat, kind] = identity(piece);
    if (seat === undefined || (kind !== 'leader' && !matching(piece, seat, kind))) {
      return;
    }
    const id = piece.getGUID();
    const source = session.sources[id] ?? splitSource(piece, seat, kind);
    if (!source || source.seat !== seat || source.kind !== kind) {
      return;
    }
    if (source.parent) {
      source.parent.count = Math.max(1, source.parent.count - source.count);
    }
    const here = inside(vats, destination);
    if (here && piece === destination) {
      session.sources[id] = origin(piece, seat, kind);
    } else {
      session.sources[id] = undefined;
      session.fromTanks[id] = true;
    }
    if (!here && session.bays[seat]?.returning !== id) {
      manual(play, seat);
    }
    layout(play);
  }

  function detached(piece: GObject, play: Play, source: Source) {
    let id = piece.getGUID();
    let checks = 30;
    source.picked = true;
    session.sources[id] = source;
    session.fromTanks[id] = true;
    /* A tile split from a held pile may spawn without a drop event.
       Confirm where it landed. */
    function confirm() {
      if (session.sources[id] !== source || !tracking(session, play)) {
        return;
      }
      if (piece.isDestroyed()) {
        session.sources[id] = undefined;
        layout(play);
        return;
      }
      if (checks > 0 && moving(piece)) {
        checks--;
        Wait.frames(confirm, 2);
        return;
      }
      if (piece.getGUID() !== id) {
        session.sources[id] = undefined;
        session.fromTanks[id] = undefined;
        id = piece.getGUID();
        session.sources[id] = source;
        session.fromTanks[id] = true;
      }
      if (!held(piece)) {
        removed(piece, piece, play);
      }
    }
    Wait.frames(confirm, 2);
  }

  function release(piece: GObject, play: Play) {
    if (!tracking(session, play)) {
      return;
    }
    const source = session.sources[piece.getGUID()];
    if (source && moving(piece)) {
      detached(piece, play, source);
      return;
    }
    removed(piece, piece, play);
  }

  function change(piece: GObject, play: Play) {
    if (!play.tanks || play.queue) {
      return;
    }
    const tag = piece.getGMNotes() ?? '';
    if (!tag.startsWith('dz:troop:') && !tag.startsWith('dz:leader:') && piece.type !== 'Stack') {
      return;
    }
    const id = piece.getGUID();
    if (session.sources[id] || inside(vats, piece) || play.tankSizes?.[id]) {
      layout(play);
    }
    if (tracking(session, play) && !session.sources[id]) {
      const [seat, kind] = identity(piece);
      const bay = seat === undefined ? undefined : session.bays[seat];
      if (seat !== undefined && bay && kind !== 'leader' && valid(piece, bay.row, kind)) {
        const source = splitSource(piece, seat, kind);
        if (source) {
          detached(piece, play, source);
        }
      }
    }
  }

  function enter(container: GObject, piece: GObject, play: Play) {
    removed(piece, container, play);
    change(piece, play);
  }

  function leave(container: GObject, piece: GObject, play: Play) {
    if (!tracking(session, play)) {
      change(piece, play);
      return;
    }
    const [seat, kind] = identity(piece);
    if (seat === undefined || kind === 'leader' || !matching(piece, seat, kind)) {
      change(piece, play);
      return;
    }
    const id = piece.getGUID();
    const source = session.sources[container.getGUID()];
    const carried = source?.seat === seat && source.kind === kind && (source.picked || held(container));
    if (matching(container, seat, kind) && (carried || (inside(vats, container) && !table.inHandOrHidden(container)))) {
      session.outside[id] = undefined;
      detached(piece, play, origin(piece, seat, kind));
      if (source) {
        source.count = quantity(container);
      }
      change(piece, play);
      return;
    }
    /* A known reserve or bag overrides a tentative split match, including pending checks. */
    session.outside[id] = true;
    session.sources[id] = undefined;
    session.fromTanks[id] = undefined;
    if (inside(vats, piece)) {
      layout(play);
    }
  }

  function pick(piece: GObject, play: Play) {
    if (session.deferred === play || !play.tanks) {
      return;
    }
    const [seat, kind] = identity(piece);
    if (seat === undefined || (kind !== 'leader' && !matching(piece, seat, kind))) {
      return;
    }
    const id = piece.getGUID();
    const here = inside(vats, piece) && !table.inHandOrHidden(piece);
    if (tracking(session, play)) {
      let source = session.sources[id] ?? splitSource(piece, seat, kind);
      const bay = session.bays[seat];
      if (here && bay && valid(piece, bay.row, kind)) {
        session.outside[id] = undefined;
        source = origin(piece, seat, kind);
      }
      if (source) {
        source.picked = true;
        session.sources[id] = source;
      }
    }
    session.fromTanks[id] = here || session.sources[id] ? true : undefined;
    if (play.tankSizes?.[id]) {
      piece.setScale(play.tankSizes[id]);
      play.tankSizes[id] = undefined;
    }
    if (session.fromTanks[id]) {
      if (kind !== 'leader') {
        troopSize(piece, table.scale(play.count));
      }
      layout(play);
    }
  }

  return { casualties, occupants, enter, leave, release, change, pick };
}
