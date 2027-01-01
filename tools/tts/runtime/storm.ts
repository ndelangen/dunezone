import { TABLE_SECTOR_COUNT as count, tableSectorCenterAngle } from '../../../src/shared/play/tableSettings';
import { hasHolder } from './hands';
import { stripMarkup } from './label';
import type { Label } from './letterFit';
import type { createRing } from './ring';
import { sectorLines, stormLayer } from './stormBoard';
import type { Segment } from './stormBoard';
import { participating } from './tablePlayer';
import type { createTurnOrder } from './turnOrder';
import { vector } from './vector';

type Play = {
  labels: Label[];
  storm: number;
  stormGuid?: string;
  wedgeGuid?: string;
  sectors: Segment[];
  roster?: string[];
  count: number;
  hideNames?: boolean;
  opening?: { index?: number; spinning?: boolean; steps?: { kind: string }[] };
};
type StormMotion = Omit<Play, 'labels' | 'sectors'>;
type Done = (this: void) => void;
type Services = {
  top: number;
  frame: number;
  version: string;
  art: { radial: number; tangent: number; tint: string; alpha: number };
  ring: Pick<ReturnType<typeof createRing>, 'sectors' | 'sectorAt'>;
  distance: ReturnType<typeof createTurnOrder>['distance'];
  url: (this: void, path: string) => string;
  lettering: { start: (this: void, play: Play) => void };
  pieces: {
    board: { wedge: number; sector: number };
    model: (this: void, path: string) => string;
    tint: (this: void, hex: string) => ColorLettersGuaranteed;
    relief: (
      this: void,
      piece: GObject,
      symbol: string,
      size: number,
      height: number,
      color: ColorLettersGuaranteed,
      turn: number,
      keepAttachments: boolean
    ) => void;
  };
};

function heading(sector: number) {
  return vector(0, 90 + ((sector + 0.5) * 360) / count, 0);
}

function wrapSector(sector: number) {
  const remainder = sector % count;
  if (remainder < 0) {
    return remainder + count;
  }
  return remainder === 0 ? 0 : remainder;
}

function lock(marker: GObject, locked: boolean) {
  marker.interactable = !locked;
  marker.setLock(locked);
}

function findMarker(play: StormMotion) {
  return play.stormGuid === undefined ? undefined : getObjectFromGUID(play.stormGuid);
}

function validSpin(total: number) {
  return typeof total === 'number' && total >= 0 && total <= 40 && total % 1 === 0;
}

export function createStorm({ top, frame, version, art, ring, distance, url, lettering, pieces }: Services) {
  let moving: { index: number; carry: boolean } | undefined;
  let wedge: GObject | undefined;
  let heldFor: StormMotion | undefined;

  /* The wind symbol sits off centre so a crest can share the sector. */
  function position(sector: number, lift = 0) {
    const a = tableSectorCenterAngle(sector);
    const { radial: r, tangent: t } = art;
    return vector(r * Math.cos(a) - t * Math.sin(a), top + 0.17 + lift, -r * Math.sin(a) - t * Math.cos(a));
  }

  function describe(marker: GObject, play: StormMotion) {
    const sectors = ring.sectors();
    let first: string | undefined;
    let best = count + 1;
    let seat = 0;
    for (const name of play.roster ?? []) {
      seat++;
      const rank = distance(seat, play.storm, play.count, sectors);
      if (rank < best) {
        first = name;
        best = rank;
      }
    }
    let label = 'Sector ' + (play.storm + 1);
    if (first !== undefined) {
      label += '\nFirst in storm order   ' + stripMarkup(first);
    }
    marker.setDescription(label + '\nFlip to advance one sector, type a distance or drop on a sector.');
  }

  /* A marker can load after the medallion. The saved opening step still owns the lock. */
  function reserved(play: StormMotion) {
    const opening = play.opening;
    return (
      heldFor === play || opening?.spinning === true || opening?.steps?.[(opening.index ?? 1) - 1]?.kind === 'storm'
    );
  }

  function hold(play: StormMotion, locked: boolean) {
    heldFor = locked ? play : undefined;
    const marker = findMarker(play);
    if (marker) {
      lock(marker, moving !== undefined || reserved(play));
    }
  }

  function refresh(play: Play) {
    if (!moving) {
      const marker = findMarker(play);
      if (marker) {
        describe(marker, play);
      }
    }
  }

  function aim(index: number) {
    if (wedge && !wedge.isDestroyed()) {
      wedge.setRotation(vector(0, (index * 360) / count, 0));
    }
  }

  function drawStorm(play: Play) {
    wedge = play.wedgeGuid === undefined ? undefined : getObjectFromGUID(play.wedgeGuid);
    if (wedge && wedge.memo !== version) {
      wedge.destruct();
      wedge = undefined;
    }
    if (!wedge) {
      const tint = pieces.tint(art.tint);
      tint.a = art.alpha;
      wedge = spawnObjectData({
        data: {
          Name: 'BlockSquare',
          Locked: true,
          GMNotes: 'dz:storm',
          DragSelectable: false,
          Tooltip: false,
          Sticky: false,
          Snap: false,
          Grid: false,
          ChildObjects: [
            stormLayer(pieces.model, 'sector', pieces.board.wedge, tint),
            stormLayer(pieces.model, 'marker', 0.744, undefined, url('/obj/storm/marker.png')),
          ],
          Transform: { posX: 0, posY: -0.5, posZ: 0, rotX: 0, rotY: 0, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1 },
        },
      });
      if (!wedge) {
        printToAll('Reopen the save to restore the storm wedge.');
        return;
      }
      wedge.memo = version;
      play.wedgeGuid = wedge.getGUID();
    }
    wedge.interactable = false;
    /* Older saves keep the red outline on the parent. */
    wedge.setVectorLines([]);
    aim(moving?.index ?? play.storm);
  }

  function settle(marker: GObject | undefined, play: StormMotion) {
    aim(play.storm);
    if (marker) {
      marker.setRotation(heading(play.storm));
      marker.setPosition(position(play.storm));
      describe(marker, play);
      lock(marker, reserved(play));
    }
  }

  function menu(target: GObject, play: Play) {
    target.clearContextMenu();
    target.addContextMenuItem('Toggle territory names', () => {
      play.hideNames = !play.hideNames;
      lettering.start(play);
    });
  }

  function tracker(marker: GObject, play: Play) {
    menu(marker, play);
    play.stormGuid = marker.getGUID();
    marker.setName('Storm');
    if (marker.memo !== 'winds') {
      for (const old of marker.getAttachments() ?? []) {
        if (old.gm_notes === '/obj/icon/storrm_standalone.obj') {
          marker.removeAttachment(old.index).destruct();
        }
      }
      marker.memo = 'winds';
    }
    marker.setColorTint(pieces.tint('#F5C572'));
    const { size } = marker.getBoundsNormalized();
    const scale = marker.getScale();
    marker.setScale(vector((0.7 * scale.x) / size.x, (0.18 * scale.y) / size.y, (0.7 * scale.z) / size.z));
    if (moving) {
      lock(marker, true);
    } else {
      settle(marker, play);
    }
    pieces.relief(marker, '/vector/icon/storrm_standalone.svg', 0.52, 0.09, pieces.tint('#822D18'), 0, true);
  }

  function spawnMarker(play: Play) {
    const sector = moving?.carry ? moving.index : play.storm;
    spawnObject({
      type: 'backgammon_piece_white',
      position: position(sector, 0.4),
      sound: false,
      callback_function: (object) => tracker(object, play),
    });
  }

  function start(map: GObject, play: Play) {
    const scale = map.getScale();
    const height = (pieces.board.sector - map.getPosition().y) / scale.y;
    map.setVectorLines(sectorLines(play.sectors, frame, scale, height));
    drawStorm(play);
    const marker = findMarker(play);
    if (!marker) {
      spawnMarker(play);
    } else if (marker.memo !== 'winds') {
      tracker(marker, play);
    } else {
      menu(marker, play);
      settle(marker, play);
    }
  }

  /* Covering a map clears both GUIDs. Replace only pieces the table still expects. */
  function destroy(object: GObject, play: Play) {
    const id = object.getGUID();
    if (id === undefined || (id !== play.stormGuid && id !== play.wedgeGuid)) {
      return;
    }
    Wait.frames(() => {
      if (!object.isDestroyed()) {
        return;
      }
      if (id === play.stormGuid) {
        spawnMarker(play);
      } else if (id === play.wedgeGuid) {
        drawStorm(play);
      }
    }, 1);
  }

  /* Record the destination before scheduling a frame. A dropped marker waits for the wedge to catch up. */
  function move(play: StormMotion, delta: number, carry: boolean, afterSpin?: Done) {
    const from = play.storm;
    play.storm = wrapSector(from + delta);
    const flight = { index: from, carry };
    moving = flight;
    let t = 0;
    const seconds = afterSpin ? 5.6 : Math.min(4, 0.4 + (Math.abs(delta) - 1) * 0.12);
    function animate() {
      const marker = findMarker(play);
      if (t === 0 && marker) {
        marker.setLock(true);
        if (!carry) {
          marker.setRotation(heading(play.storm));
          marker.setPosition(position(play.storm));
        }
      }
      t = Math.min(1, t + (Time?.delta_time ?? 1 / 60) / seconds);
      /* The opening spin peaks a third of the way through and slows over the last divider. */
      const eased = afterSpin ? 1 - (1 - t) ** 3 * (1 + 3 * t) : t * t * (3 - 2 * t);
      const index = from + delta * eased;
      flight.index = index;
      aim(index);
      if (carry && marker) {
        const lift = afterSpin
          ? Math.sqrt(2 * Math.abs(delta) * Math.min(eased, 1 - eased))
          : Math.sin(t * Math.PI) * Math.sqrt(Math.abs(delta));
        marker.setPosition(position(index, Math.min(1, lift) * 0.65));
        marker.setRotation(heading(index));
      }
      if (t < 1) {
        Wait.frames(animate, 1);
      } else {
        settle(marker, play);
        moving = undefined;
        afterSpin?.();
      }
    }
    Wait.frames(animate, 1);
  }

  function restingMarker(play: StormMotion, spin = false) {
    if (moving || !play || (!spin && reserved(play))) {
      return undefined;
    }
    const marker = findMarker(play);
    if (marker && !hasHolder(marker.held_by_color)) {
      return marker;
    }
    return undefined;
  }

  function wedgeReady(play: StormMotion) {
    return (
      wedge && !wedge.isDestroyed() && !wedge.spawning && !wedge.loading_custom && wedge.getGUID() === play.wedgeGuid
    );
  }

  function spin(play: StormMotion, total: number, done: Done) {
    if (!validSpin(total) || !done || play?.opening?.spinning) {
      return false;
    }
    const marker = restingMarker(play, true);
    if (!marker || marker.spawning || marker.loading_custom || !wedgeReady(play)) {
      return false;
    }
    lock(marker, true);
    /* Even a zero total makes two laps. */
    move(play, -2 * count - total, true, done);
    return true;
  }

  function advance(play: StormMotion, sectors: number) {
    if (typeof sectors !== 'number' || sectors <= 0 || sectors % 1 !== 0 || !restingMarker(play)) {
      return false;
    }
    move(play, -sectors, true);
    return true;
  }

  function number(object: GObject, color: PlayerColor, sectors: number, play: Play) {
    if (!play || object.getGUID() !== play.stormGuid) {
      return undefined;
    }
    if (!moving && !reserved(play)) {
      if (participating(color) && !advance(play, sectors)) {
        printToColor('When the marker is at rest, type a positive number of sectors.', color);
      }
    }
    return true;
  }

  function place(play: Play, target: number) {
    const marker = restingMarker(play);
    if (!marker) {
      return false;
    }
    const delta = wrapSector(target - play.storm + count / 2) - count / 2;
    if (delta === 0) {
      settle(marker, play);
    } else {
      move(play, delta, false);
    }
    return true;
  }

  function drop(object: GObject, play: Play) {
    if (!play || object.getGUID() !== play.stormGuid || moving) {
      return;
    }
    if (reserved(play)) {
      settle(object, play);
      return;
    }
    const p = object.getPosition();
    place(play, p.x * p.x + p.z * p.z <= 1 ? play.storm : ring.sectorAt(p));
  }

  function rotate(object: GObject, flip: number, oldFlip: number, play: Play) {
    if (play && object.getGUID() === play.stormGuid && flip !== oldFlip && !moving && !reserved(play)) {
      move(play, -1, true);
    }
  }

  return {
    ring: () => ring.sectors(),
    distance,
    hold,
    refresh,
    start,
    destroy,
    spin,
    advance,
    number,
    place,
    drop,
    rotate,
  };
}
