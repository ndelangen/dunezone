import type { DeckPlay } from './deckState';
import { tagOwner } from './hands';
import { slotTag } from './layout';
import * as motion from './motion';
import { taggedSeat } from './ring';
import type { SessionModules } from './sessionModules';
import { oldLabel, well } from './spiceTags';
import { vector } from './vector';
import type { WheelPlay } from './wheelState';

export type PiecePlay = DeckPlay &
  WheelPlay &
  Parameters<SessionModules['stations']['payments']['bind']>[1] &
  Parameters<SessionModules['placement']['layout']['stations']>[0] &
  Parameters<SessionModules['kit']['discoveries']['start']>[0];

const terrainTag = 'dz:terrain:';
const numbered = [terrainTag, oldLabel, well, 'dz:alliancePlate:', 'dz:offerLabel:'];

export function fixture(tag?: string) {
  return tag === 'dz:case' || taggedSeat(tag, 'dz:shield:') !== undefined;
}

function spawn(data: GObjectData, spawned: (this: void, piece: GObject) => void) {
  try {
    return spawnObjectData({ data, callback_function: spawned });
  } catch {
    /* Leave the failed piece at the front of the saved queue. */
    return undefined;
  }
}

export function createSessionPieces(modules: SessionModules, session: { state: { play?: PiecePlay } }) {
  const { table, ring, terrain, discoveries } = modules.kit;
  const { wheel, payments } = modules.stations;
  const { layout } = modules.placement;
  const { decks } = modules;

  /* TTS saves the lock but resets interaction when loading a table. */
  function scenery(piece: GObject) {
    const tag = piece.getGMNotes() ?? '';
    const owner = tagOwner(tag, 'dz:mount:');
    if (owner) {
      table.onlyFor(piece, owner);
      piece.interactable = false;
    } else if (
      tag === 'dz:map' ||
      tag === 'dz:hand' ||
      tag === 'dz:private' ||
      numbered.some((prefix) => taggedSeat(tag, prefix) !== undefined) ||
      slotTag(tag, 'dz:planet:')
    ) {
      piece.interactable = false;
    }
  }

  function preparePiece(data: GObjectData, play: PiecePlay) {
    const crest = ring.stage(data, play.count);
    const t = data.Transform;
    const destination = vector(t.posX, t.posY, t.posZ);
    const tag = data.GMNotes;
    const covered = layout.beforeForces(play) && layout.reserveTag(tag);
    const hidden =
      crest ||
      decks.defer(play, data) ||
      layout.deferStation(play, tag) ||
      discoveries.defer(play, tag, play.ring && decks.placed());
    const locked = data.Locked;
    const isWheel = tag?.startsWith('dz:wheel:');
    const loose = (!locked || isWheel) && !covered && !hidden;
    const owner = loose ? table.dealOwner(tag) : undefined;
    const fixed = locked && fixture(tag);
    const territory = taggedSeat(tag, terrainTag);
    const face = territory === undefined ? undefined : play.details?.[territory - 1];
    /* Load models beyond the rim so they cannot flash through the felt on the host's screen. */
    if (owner || covered || hidden || fixed || (face?.landing && layout.beforeForces(play))) {
      [t.posX, t.posY, t.posZ] = motion.below;
    } else if (loose) {
      t.posY += 1.5;
    }
    data.Locked = true;
    return { transform: t, destination, covered, hidden, locked, isWheel, loose, owner, fixed };
  }

  function waitForFixture(object: GObject, play: PiecePlay, landed: (this: void, piece: GObject) => void) {
    function reveal() {
      if (session.state.play === play && !object.isDestroyed()) {
        motion.unstow(object, true);
      }
      landed(object);
    }
    /* TTS can call back before the shield texture starts downloading or appears on screen. */
    Wait.frames(() => {
      motion.loaded([object], () => {
        Wait.frames(reveal, 2);
      });
    }, 2);
  }

  function landPiece(
    object: GObject,
    data: GObjectData,
    play: PiecePlay,
    placement: ReturnType<typeof preparePiece>,
    finish: (this: void) => void
  ) {
    const { destination, covered, hidden, locked, isWheel, loose, owner } = placement;
    if (object.isDestroyed() || session.state.play !== play) {
      finish();
      return;
    }
    function ready() {
      if (isWheel) {
        wheel.pin(object, play);
      }
      if (owner) {
        table.shieldDeal(object, owner, true);
      }
      finish();
    }
    if (loose) {
      if (owner) {
        table.shieldDeal(object, owner);
        object.setPosition(vector(destination[0], destination[1] + 1.5, destination[2]));
      }
      motion.home(object, destination, undefined, ready);
    } else {
      payments.bind(object, play);
      /* Custom meshes can reset their visibility as they finish loading. */
      if (!layout.beforeForces(play)) {
        terrain.paint(object, play);
      } else if (taggedSeat(data.GMNotes, terrainTag) !== undefined) {
        table.onlyFor(object);
      }
      if (covered || hidden) {
        motion.stow(object, locked === true, destination);
      }
      ready();
    }
  }

  function placePiece(data: GObjectData, play: PiecePlay, pending: LuaMap<GObjectData, GObject>) {
    const placement = preparePiece(data, play);
    const { transform, destination, covered, hidden, locked, loose, owner, fixed } = placement;

    /* A synchronous spawn callback can finish before spawnObjectData returns its object. */
    let finished = false;
    function finish() {
      finished = true;
      pending.delete(data);
    }
    function landed(object: GObject) {
      landPiece(object, data, play, placement, finish);
    }
    function spawned(object: GObject) {
      if (!fixed) {
        landed(object);
        return;
      }
      waitForFixture(object, play, landed);
    }
    const piece = spawn(data, spawned);
    if (!piece) {
      [transform.posX, transform.posY, transform.posZ] = destination;
      data.Locked = locked;
      return false;
    }
    scenery(piece);
    if (owner) {
      table.shieldDeal(piece);
    }
    if (fixed || covered || hidden) {
      motion.stow(piece, locked === true, destination);
    }
    if (taggedSeat(data.GMNotes, terrainTag) !== undefined && layout.beforeForces(play)) {
      table.onlyFor(piece);
    }
    if (loose) {
      motion.stage(piece, destination, locked);
    }
    if (!finished) {
      pending.set(data, piece);
    }
    return true;
  }
  return { scenery, placePiece };
}
