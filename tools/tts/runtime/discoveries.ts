import { createCases, slots, symbols } from './discoveryCases';
import type { Cases, CaseServices } from './discoveryCases';
import * as motion from './motion';
import { taggedSeat } from './ring';
import { position } from './stationModel';
import type { SupplyPlay } from './supplyLayout';
import { vector } from './vector';
import type { WeatherMap } from './weatherSpot';

type Services = CaseServices & { matches: (this: void, url: string | undefined, path: string) => boolean };
type Play = SupplyPlay &
  WeatherMap & {
    discoveryCases?: Cases;
    discoveriesShown?: boolean;
    phases?: { id: string; before?: string }[];
    phaseStep?: number;
  };
type Row = Partial<Record<number, GObject>>;
const drawn = 'dz:discovery:drawn';
const slotTag = 'dz:draw-slot:';

/* Check the entire card's demand before removing a single token. */
function reserve(
  play: Play,
  key: string | undefined,
  reserved: Record<string, number>
): LuaMultiReturn<[] | [GObject | undefined, number]> {
  const stock = key === undefined ? undefined : play.discoveryCases?.[key];
  if (!stock) {
    return $multi();
  }
  const needed = (reserved[stock.tag] ?? 0) + 1;
  let source: GObject | undefined;
  for (const piece of getObjects()) {
    if (piece.getGMNotes() === stock.tag) {
      if (source || piece.getPosition().y < 0 || piece.getQuantity() < needed) {
        return $multi();
      }
      source = piece;
    }
  }
  reserved[stock.tag] = needed;
  return $multi(source, stock.radius);
}

function draw(source: GObject, position: VectorTuple) {
  return source.takeObject({ position, rotation: vector(0, 180, 180), smooth: false });
}

function tokenCase(tag?: string) {
  return tag === 'dz:draw:tech' || taggedSeat(tag, 'dz:draw:discovery:') !== undefined;
}

function looseDiscovery(tag?: string) {
  return taggedSeat(tag, 'dz:discovery:') !== undefined ? tag : undefined;
}

/* Older tables laid out loose discoveries for the first Spice Blow. Without that phase, setup releases them. */
export function reachedSpice({ opening, phases = [], phaseStep = 0 }: Play) {
  if (opening?.index !== undefined && opening.steps?.[opening.index - 1]) {
    return false;
  }
  const index = phases.findIndex((phase) => phase.id === 'spice-blow' && !phase.before);
  return index < 0 || phaseStep >= index;
}

function defer(play: Play, tag?: string, docked?: boolean) {
  return tokenCase(tag) ? !docked : !play.discoveriesShown && looseDiscovery(tag);
}

function rise(piece: GObject) {
  const { x, y, z } = piece.getPosition();
  piece.setPosition(vector(x, y - 0.08, z));
  motion.arc(piece, vector(x, y, z), 0, 0.38, 0);
}

function slotFor(play: Play, piece: GObject) {
  const tag = piece.getGMNotes();
  for (const [key, stock] of Object.entries(play.discoveryCases ?? {})) {
    if (stock && stock.tag === tag && symbols[key] !== undefined) {
      return symbols[key] === slots[0] ? 1 : 3;
    }
  }
  if (tag === 'dz:draw:tech') {
    return 2;
  }
  const index = slots.findIndex(([name]) => piece.getName() === name);
  return index < 0 ? undefined : index + 1;
}

function roleOf(container: GObject) {
  const tag = container.getGMNotes();
  const prefix = 'dz:draw:';
  if (tag.startsWith(prefix) && tag.length > prefix.length) {
    return tag.slice(prefix.length);
  }
  return undefined;
}

function orient(object: GObject, role: string) {
  object.setRotation(vector(0, object.getRotation().y, role === 'tech' ? 0 : 180));
}

function accept(container: GObject, object: GObject) {
  const role = roleOf(container);
  if (!role) {
    return true;
  }
  if (object.getGMNotes() !== 'dz:' + role) {
    return false;
  }
  /* TTS restores the stored angle after the token leaves the case. */
  orient(object, role);
  return true;
}

function leave(container: GObject, object: GObject) {
  const role = roleOf(container);
  if (!role || object.getGMNotes() !== 'dz:' + role) {
    return;
  }
  if (role !== 'tech' && (object.memo ?? '') === '') {
    object.memo = drawn;
  }
  orient(object, role);
  /* A scripted take can override the stored angle for one frame. */
  Wait.frames(() => {
    if (!object.isDestroyed()) {
      orient(object, role);
    }
  }, 1);
}

/* Legacy queues saved the five-unit staging offset. Staging now needs the actual destination. */
function restoreQueue(play: Play) {
  for (const data of play.queue ?? []) {
    if ((tokenCase(data.GMNotes) || looseDiscovery(data.GMNotes)) && data.Transform.posY < 0) {
      data.Transform.posY += 5;
    }
  }
}

function restorePieces(play: Play, docked: boolean, animate?: boolean) {
  const cases: GObject[] = [];
  const plates: Row = {};
  const rising: GObject[] = [];
  function restorePiece(piece: GObject) {
    const tag = piece.getGMNotes();
    const isCase = tokenCase(tag);
    const slot = taggedSeat(tag, slotTag);
    if (slot !== undefined) {
      piece.interactable = false;
      plates[slot] = piece;
      return;
    }
    if (!isCase && (!looseDiscovery(tag) || piece.memo === drawn)) {
      return;
    }
    if (defer(play, tag, docked)) {
      motion.stow(piece);
      return;
    }
    if (isCase) {
      cases.push(piece);
      if (animate && motion.stowed(piece)) {
        rising.push(piece);
      }
    }
    motion.unstow(piece, true);
  }
  for (const piece of getObjects()) {
    restorePiece(piece);
  }
  return { cases, plates, rising };
}

export function createDiscoveries(services: Services) {
  const { medal, vats, matches } = services;
  const { collect, plan } = createCases(services);

  function fitCase(piece: GObject) {
    const mesh: { MeshURL?: string } | undefined = piece.getData().CustomMesh;
    if (mesh && matches(mesh.MeshURL, '/obj/cases/reserve.obj')) {
      const scale = piece.getScale();
      if (scale.x > 0.72) {
        piece.setScale(vector(0.72, scale.y, 0.72));
      }
    }
  }

  function caseRow(play: Play, cases: GObject[]) {
    const row: Row = {};
    const other: GObject[] = [];
    for (const piece of cases) {
      const slot = slotFor(play, piece);
      fitCase(piece);
      if (slot !== undefined && !row[slot]) {
        row[slot] = piece;
      } else {
        other.push(piece);
      }
    }
    other.sort((a, b) => (a.getGMNotes() < b.getGMNotes() ? -1 : 1));
    for (const i of [1, 3, 2]) {
      if (!row[i] && other.length > 0) {
        row[i] = other.shift();
      }
    }
    return row;
  }

  /* Older saves centered just the supplied cases. Fill empty positions with plates that players can't search. */
  function arrange(play: Play, cases: GObject[], plates: Row, animate?: boolean) {
    if (cases.length > slots.length) {
      return;
    }
    const row = caseRow(play, cases);
    for (let i = 1; i <= slots.length; i++) {
      const [x, y, z, yaw] = vats.pose(vats.decksAngle + (i - 2) * vats.drawStep, vats.drawRadius);
      const piece = row[i];
      if (piece) {
        plates[i]?.destruct();
        const p = piece.getPosition();
        if ((p.x - x) ** 2 + (p.z - z) ** 2 > 0.0001) {
          piece.setPosition(vector(x, p.y, z));
          piece.setRotation(vector(0, yaw, 0));
        }
      } else if (!plates[i]) {
        const [, path, size] = slots[i - 1];
        const data = medal.drawSlot(path, size);
        data.GMNotes = slotTag + i;
        position(data, x, y, z, yaw);
        const plate = spawnObjectData({ data });
        plate.interactable = false;
        if (animate) {
          rise(plate);
        }
      }
    }
  }

  function start(play: Play, docked: boolean, animate?: boolean) {
    play.discoveriesShown = play.discoveriesShown || reachedSpice(play);
    restoreQueue(play);
    const { cases, plates, rising } = restorePieces(play, docked, animate);
    if (docked && !play.queue) {
      arrange(play, cases, plates, animate);
    }
    for (const piece of rising) {
      rise(piece);
    }
  }

  function phase(play: Play) {
    if (!play.discoveriesShown && reachedSpice(play)) {
      start(play, true, true);
    }
  }

  return { collect, plan, reserve, draw, defer, start, phase, accept, leave };
}
