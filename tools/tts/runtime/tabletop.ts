import { handHasItems, inHandOrHidden, isHandOrHidden, tagOwner } from './hands';
import { taggedSeat } from './ring';
import type { SupplyPlay } from './supplyLayout';
import { createTableFurniture } from './tableFurniture';
import type { FurnitureServices } from './tableFurniture';
import { covers, createTableGeometry, seatYaw } from './tableGeometry';
import type { TableSize } from './tableGeometry';
import { createTableHands, handEdge, onlyFor, otherPlayers } from './tableHands';
import { participating } from './tablePlayer';

type Services = FurnitureServices & {
  seats: (this: void) => readonly PlayerSeatColor[];
  sizes: readonly TableSize[];
  ringRadius: number;
};

const reserveDepth = 7.91;

/* A seat can empty between requesting a sheet and receiving the response. */
function notify(message: string, color?: PlayerColor, tint?: ColorInput | ColorLiteral) {
  if (!color || color === 'Grey') {
    return;
  }
  if (!Player[color]?.seated) {
    return;
  }
  if (tint) {
    printToColor(message, color, tint);
  } else {
    printToColor(message, color);
  }
}

function turnsMenu() {
  addContextMenuItem('Toggle TTS turns', (color) => {
    if (!participating(color)) {
      return;
    }
    const before = Turns?.enable;
    if (typeof before !== 'boolean') {
      print('TTS turns are unavailable.');
      return;
    }
    try {
      Turns.enable = !before;
    } catch {
      // Some modes refuse the change. Read back the state even when TTS ignores the assignment.
    }
    const enabled = Turns.enable;
    if (enabled === before) {
      print(enabled ? 'TTS turns stayed on.' : 'TTS turns stayed off.');
    } else {
      printToAll(enabled ? 'TTS turns are on.' : 'TTS turns are off.');
    }
  });
}

function privateZone(piece: GObject) {
  return piece.getZones().find((zone) => zone.getGMNotes() === 'dz:private');
}

/* The first storm completes the final opening step when the marker lands. */
function stationsOpen({ opening }: SupplyPlay) {
  return !opening?.steps?.[(opening.index ?? 1) - 1];
}

/* Players can move a hidden zone. Keep its private pieces hidden even outside it. */
function shieldPiece(piece: GObject, key: string, owner?: string) {
  piece.attachInvisibleHider(key, true, otherPlayers(owner));
}

/* TTS leaves non-interactable pieces out of native fog. Hide the model until it finishes loading. */
function shieldDeal(piece: GObject, owner?: string, landed?: boolean) {
  shieldPiece(piece, 'dz:landing', owner);
  function release() {
    if (!piece.isDestroyed()) {
      if (piece.spawning || piece.loading_custom) {
        Wait.frames(release, 4);
      } else {
        piece.attachInvisibleHider('dz:landing', false);
      }
    }
  }
  if (landed) {
    Wait.frames(release, 4);
  }
}

export function createTabletop(services: Services) {
  const { seats, ringRadius, sizes } = services;
  const geometry = createTableGeometry(sizes);
  const { furniture, privacy } = createTableFurniture(geometry, services);
  const { prepareHands, assignHands, handPrivacy, protectHands } = createTableHands(geometry, seats);

  function dealOwner(tag?: string) {
    if (tag) {
      const seat = taggedSeat(tag, 'dz:leader:');
      return seat === undefined ? (tagOwner(tag, 'dz:wheel:') ?? tagOwner(tag, 'dz:dial:')) : seats()[seat - 1];
    }
    return undefined;
  }

  function setup(colors: readonly PlayerSeatColor[], playing: boolean) {
    const resized = furniture(colors.length, playing);
    assignHands(colors, playing && !resized);
    // Catch saved cards immediately and hands registered a few frames later.
    protectHands(false);
    if (playing) {
      Wait.frames(() => protectHands(true), 3);
    }
  }

  return {
    ring: { inner: ringRadius - 1.34, outer: ringRadius + 1.34 },
    caseX: 6.15,
    leaderRail: 3.48,
    reserveDepth,
    shipmentDepth: reserveDepth - 1.17,
    phaseHeadingZ: 20.36,
    wheelZ: -1.8,
    handEdge,
    isHandOrHidden,
    inHandOrHidden,
    handHasItems,
    covers,
    radius: geometry.radius,
    scale: geometry.scale,
    privateWidth: geometry.privateWidth,
    wheelX: geometry.wheelX,
    station: geometry.station,
    publicRadius: geometry.publicRadius,
    seatYaw,
    participating,
    notify,
    turnsMenu,
    privateZone,
    stationsOpen,
    shieldPiece,
    onlyFor,
    dealOwner,
    shieldDeal,
    handPrivacy,
    prepareHands,
    assignHands,
    privacy,
    setup,
  };
}
