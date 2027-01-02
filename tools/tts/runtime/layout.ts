import type { DeckPlay } from './deckState';
import { tagOwner } from './hands';
import { boardRadius, createLayoutPlan } from './layoutPlan';
import type { Place, PlanServices } from './layoutPlan';
import type { Label } from './letterFit';
import * as motion from './motion';
import { traitors } from './openingState';
import { taggedSeat } from './ring';
import { digits, oldLabel, well } from './spiceTags';
import type { Segment } from './stormBoard';
import type { stage, SupplyPlay } from './supplyLayout';
import type { Face } from './terrain';
import { vector } from './vector';

type Callback = (this: void) => void;
export type OpeningLayout = SupplyPlay & { assembling?: boolean };
type Play = OpeningLayout & {
  count: number;
  map: string;
  later?: GObjectData[];
  stormGuid?: string;
  wedgeGuid?: string;
  labels: (Label & { key: string })[];
  details?: Face[];
  storm: number;
  sectors: Segment[];
  hideNames?: boolean;
};
type Services = PlanServices & {
  table: {
    stationsOpen: (this: void, play: OpeningLayout) => boolean;
    onlyFor: (this: void, piece: GObject, owner?: string) => void;
  };
  alliance: { restoreWells: (this: void, play: Play, pieces: GObject[], place: Place) => void };
  decks: {
    placed: (this: void) => boolean;
    stage: typeof stage;
    setup: (this: void, play: Play & DeckPlay, initial: boolean, done: Callback) => void;
  };
  tanks: { reveal: (this: void, play: Play, done: Callback) => void };
  sharedCase: { dock: (this: void, centered: boolean, animate: boolean, done: Callback) => void };
  discoveries: { start: (this: void, play: Play, docked: boolean, animate: boolean) => void };
  lettering: { start: (this: void, play: Play, preload?: boolean, frames?: number) => void };
  terrain: {
    prepare: (this: void, piece: GObject, play: Play) => void;
    reveal: (this: void, play: Play) => number | undefined;
    paint: (this: void, piece: GObject, play: Play) => void;
    finish: (this: void, play: Play) => void;
  };
  storm: { start: (this: void, map: GObject, play: Play) => void };
};

// A faction may insert its own instruction immediately before the standard forces step.
export function beforeForces({ assembling, opening, queue }: OpeningLayout) {
  if (assembling) {
    return true;
  }
  const steps = opening?.steps ?? [];
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    if (step.kind === 'forces' && !step.before) {
      return (opening?.index ?? 1) < i + 1 || (i === 0 && queue !== undefined);
    }
  }
  return false;
}

export function slotTag(tag: string, prefix: string) {
  if (!tag.startsWith(prefix)) {
    return false;
  }
  const end = tag.indexOf(':', prefix.length);
  return end >= 0 && digits(tag.slice(prefix.length, end)) !== undefined && digits(tag.slice(end + 1)) !== undefined;
}

const troop = 'dz:troop:';
const planet = 'dz:planet:';
const mount = 'dz:mount:';
const scenery = ['dz:offerLabel:', 'dz:alliancePlate:', well, oldLabel];

// Old stacks have just the seat. Keep the matched prefix even when another field follows it.
export function reserveTag(tag = '') {
  if (tag.startsWith(troop)) {
    let end = troop.length;
    while (end < tag.length && tag[end] >= '0' && tag[end] <= '9') {
      end++;
    }
    if (end > troop.length) {
      return tag.slice(0, end);
    }
  }
  if (slotTag(tag, planet) || slotTag(tag, 'dz:reserve:') || taggedSeat(tag, 'dz:reserves:') !== undefined) {
    return tag;
  }
  return undefined;
}

function station(tag = '') {
  if (taggedSeat(tag, 'dz:alliance:') !== undefined || tag.startsWith('dz:wheel:') || tag.startsWith('dz:dial:')) {
    return 'token';
  }
  if (tag.startsWith(mount)) {
    return 'mount';
  }
  if (scenery.some((prefix) => taggedSeat(tag, prefix) !== undefined)) {
    return 'scenery';
  }
  return undefined;
}

function isTerrain(tag?: string) {
  return taggedSeat(tag, 'dz:terrain:') !== undefined;
}

function isLettering(tag: string) {
  return taggedSeat(tag, 'dz:letters:') !== undefined;
}

function uncover(piece: GObject) {
  const p = piece.getPosition();
  if (p.y < 0) {
    piece.setPosition(vector(p.x, p.y + (p.y < -3 ? 5 : 1), p.z));
  }
  piece.setInvisibleTo([]);
}

export function createLayout(services: Services) {
  const { table, alliance, decks, tanks, sharedCase, discoveries, lettering, terrain, storm } = services;
  const { place, plan, restoreBase, itemCases } = createLayoutPlan(services);
  let covered: Play | undefined;
  let displayed: Play | undefined;
  let revealing: Play | undefined;

  function deferStation(play: OpeningLayout, tag?: string) {
    return !table.stationsOpen(play) && station(tag) !== undefined;
  }

  /* Load terrain behind the stations. The private equipment waits until after the storm. */
  function batch(
    play: OpeningLayout & { later?: GObjectData[] },
    pieces: GObjectData[]
  ): LuaMultiReturn<[GObjectData[], boolean]> {
    const ready: GObjectData[] = [];
    const preload: GObjectData[] = [];
    const later: GObjectData[] = [];
    const opening = play.opening;
    const step = opening?.index === undefined ? undefined : opening.steps?.[opening.index - 1];
    for (const data of pieces) {
      const tag = data.GMNotes;
      if ((tag === traitors && step?.before === 'traitors') || deferStation(play, tag)) {
        later.push(data);
      } else if (isTerrain(tag)) {
        preload.push(data);
      } else {
        ready.push(data);
      }
    }
    play.later = later.length > 0 ? later : undefined;
    return $multi(ready.concat(preload), preload.length > 0);
  }

  function stowQueuedStations(play: Play) {
    for (const data of play.queue ?? []) {
      if (station(data.GMNotes) && data.Transform.posY >= 0) {
        data.Transform.posY -= 5;
      }
    }
  }

  function stageStation(piece: GObject, closed: boolean) {
    const role = station(piece.getGMNotes());
    if (!role) {
      return;
    }
    if (closed) {
      motion.stow(piece);
    } else if (motion.stowed(piece)) {
      motion.unstow(piece, role === 'token');
      /* TTS ignores native fog on an inert mount. */
      if (role === 'mount') {
        table.onlyFor(piece, tagOwner(piece.getGMNotes(), mount));
      }
    }
  }

  function stations(play: Play) {
    const closed = !table.stationsOpen(play);
    if (closed) {
      stowQueuedStations(play);
    }
    const pieces = getObjects();
    for (const piece of pieces) {
      stageStation(piece, closed);
    }
    if (!closed && !play.queue) {
      alliance.restoreWells(play, pieces, place);
    }
  }

  function coverPiece(play: Play, piece: GObject) {
    const tag = piece.getGMNotes() ?? '';
    if (tag === 'dz:map' || isTerrain(tag)) {
      const p = piece.getPosition();
      table.onlyFor(piece);
      if (p.y >= 0) {
        piece.setPosition(vector(p.x, p.y - 5, p.z));
      }
      piece.setVectorLines([]);
    } else if (reserveTag(tag)) {
      motion.stow(piece);
    } else if (isLettering(tag)) {
      piece.interactable = false;
      piece.setPosition(motion.below);
      table.onlyFor(piece);
    } else if (tag === 'dz:storm' || (play.stormGuid && piece.getGUID() === play.stormGuid)) {
      piece.destruct();
    }
  }

  /* Hide the board through translucent felt and lower its colliders below the setup cards. */
  function cover(play: Play) {
    covered = play;
    for (const data of play.queue ?? []) {
      if ((reserveTag(data.GMNotes) || isTerrain(data.GMNotes)) && data.Transform.posY >= 0) {
        data.Transform.posY -= 5;
      }
    }
    for (const piece of getObjects()) {
      coverPiece(play, piece);
    }
    play.stormGuid = undefined;
    play.wedgeGuid = undefined;
  }

  function preload(play: Play, frames: number) {
    if (covered !== play || !play.labels) {
      return;
    }
    lettering.start(play, true, frames);
    for (const piece of getObjects()) {
      if (isTerrain(piece.getGMNotes())) {
        terrain.prepare(piece, play);
      }
    }
  }

  function showNames(play: Play, names: GObject[]) {
    let remaining = names.length;
    names.forEach((piece, i) => {
      const delay = (0.27 * i) / Math.max(1, names.length - 1);
      let hidden = true;
      motion.run(
        delay,
        0.48,
        (t) => {
          if (play.hideNames || piece.isDestroyed()) {
            return;
          }
          piece.setPosition(vector(0, -0.5 + 0.36 * (1 - t), 0));
          if (hidden) {
            piece.setInvisibleTo([]);
            hidden = false;
          }
        },
        () => {
          remaining--;
          if (remaining === 0) {
            revealing = undefined;
          }
        }
      );
    });
  }

  function display(play: Play, map: GObject, tiles: GObject[], names: GObject[]) {
    // Restore a saved board immediately. Only the live advance into placement runs the sweep.
    const duration = covered === play ? terrain.reveal(play) : undefined;
    for (const piece of tiles) {
      if (!piece.isDestroyed()) {
        if (duration === undefined) {
          uncover(piece);
        }
        terrain.paint(piece, play);
      }
    }
    function label() {
      if (displayed !== play || map.isDestroyed()) {
        return;
      }
      // Hide the solid brown support until every territory covers it.
      terrain.finish(play);
      const scale = map.getScale();
      if (scale.x < 0.1) {
        map.setScale(vector(boardRadius, scale.y, boardRadius));
      }
      uncover(map);
      storm.start(map, play);
      if (duration === undefined || play.hideNames || names.length === 0) {
        lettering.start(play);
        revealing = undefined;
      } else {
        showNames(play, names);
      }
    }
    if (duration !== undefined) {
      Wait.time(label, duration);
    } else {
      label();
    }
  }

  function isRevealing(play?: Pick<Play, 'count'>) {
    return play !== undefined && revealing === play;
  }

  function reveal(play: Play) {
    if (!play.map || play.queue || displayed === play || beforeForces(play)) {
      return;
    }
    displayed = play;
    revealing = play;
    const tiles: GObject[] = [];
    const names: GObject[] = [];
    const models: GObject[] = [];
    for (const piece of getObjects()) {
      const tag = piece.getGMNotes() ?? '';
      if (reserveTag(tag)) {
        motion.unstow(piece, !tag.startsWith(planet));
      } else if (isTerrain(tag)) {
        tiles.push(piece);
        models.push(piece);
      } else if (isLettering(tag)) {
        names.push(piece);
        models.push(piece);
      }
    }
    names.sort((a, b) => {
      const left = a.getGMNotes();
      const right = b.getGMNotes();
      if (left === right) {
        return 0;
      }
      return left < right ? -1 : 1;
    });
    function timeout() {
      displayed = undefined;
      revealing = undefined;
      printToAll('The board is still loading. Reopen this save to retry the sector lines.');
    }
    Wait.condition(
      () => {
        const map = getObjectFromGUID(play.map);
        if (map) {
          motion.loaded(models, () => display(play, map, tiles, names));
        } else {
          timeout();
        }
      },
      () => {
        const map = getObjectFromGUID(play.map);
        return map !== undefined && !map.loading_custom;
      },
      60,
      timeout
    );
  }

  // A faction instruction can separate the deck landing from the board reveal.
  function advance(play: Play & DeckPlay, ready: Callback) {
    const docking = !decks.placed() && decks.stage(play) === 'all';
    function placed() {
      reveal(play);
      ready();
    }
    decks.setup(play, false, () => {
      if (!docking) {
        placed();
        return;
      }
      tanks.reveal(play, () => {
        sharedCase.dock(false, true, () => {
          discoveries.start(play, true, true);
          placed();
        });
      });
    });
  }

  return {
    itemCases,
    beforeForces,
    reserveTag,
    deferStation,
    batch,
    stations,
    cover,
    preload,
    revealing: isRevealing,
    reveal,
    advance,
    restoreBase,
    plan,
  };
}
