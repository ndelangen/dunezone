import type { createFlat } from './flat';
import type { Opening } from './openingState';
import { setup, setupHeading, setupLabel, view } from './phaseTrack';
import type { PhasePlay } from './phaseTrack';
import type { createPieces } from './pieces';
import { transform } from './prints';
import type { FrameServices } from './ringFrame';
import { digits } from './spiceTags';
import type { createTabletop } from './tabletop';
import { vector } from './vector';

export type CoinServices = {
  flat: Pick<ReturnType<typeof createFlat>, 'enable'>;
  rim: FrameServices['tints'];
  pieces: Pick<ReturnType<typeof createPieces>, 'tint' | 'relief' | 'optionsCase'>;
  table: Pick<ReturnType<typeof createTabletop>, 'phaseHeadingZ' | 'onlyFor' | 'notify' | 'participating'>;
  bankSpot: (this: void, play: PhasePlay, position: VectorTuple) => void;
};

type Face = { before?: string; symbol?: string };
type Page = { first: number; count: number; steps?: boolean; parts: Record<string, GObject> };
const prefix = 'dz:phase:';
const clear = { r: 0, g: 0, b: 0, a: 0 };

// Each disc variant includes its own black rim.
const medallions: Record<string, string> = {
  '/vector/icon/storrm_standalone.svg': '/vector/icon/storm_disc.svg',
  '/vector/icon/spice-blow_standalone.svg': '/vector/icon/spice-blow_disc.svg',
  '/vector/icon/bidding_standalone.svg': '/vector/icon/bidding_disc.svg',
  '/vector/icon/combat.svg': '/vector/icon/combat_disc.svg',
  '/vector/icon/collection_standalone.svg': '/vector/icon/collection_disc.svg',
};

function keyOf(piece: GObject) {
  const tag = piece.getGMNotes();
  if (tag?.startsWith(prefix) && tag.length > prefix.length) {
    return tag.slice(prefix.length);
  }
  return undefined;
}

function size(coin: GObject) {
  // The native backgammon piece measures 0.915 by 0.2305 by 0.919 inches.
  coin.setScale(vector(1.5 / 0.915, 0.102 / 0.2305, 1.5 / 0.919));
}

export function home(coin: GObject, target: VectorTuple) {
  coin.setRotation(vector(0, 0, 0));
  coin.setPosition(target);
  coin.setLock(true);
}

export function position(slot: number, count: number, lift = 0) {
  /* The bank and Options occupy slots -1 and 0, followed by phases 1 through count. */
  const middle = (count - 1) / 2;
  /* Leave one spare slot at each end of the 74° arc so drawn spice clears the weather coin. */
  const step = Math.min(6.05, 74 / (count + 3));
  const angle = (slot - middle) * step * (Math.PI / 180);
  return vector(Math.sin(angle) * 18.82, 0.551 + lift, Math.cos(angle) * 18.82);
}

export function createCoins({ pieces, table, bankSpot, flat, rim }: CoinServices) {
  const gold = pieces.tint('#EABA71');
  const ivory = pieces.tint('#FFFCC7');
  const ink = pieces.tint('#0B0B09');
  let options: ReturnType<typeof pieces.optionsCase> | undefined;
  let page: Page = { first: 0, count: 0, parts: {} };

  function optionsShape() {
    options ??= pieces.optionsCase(rim);
    return options;
  }

  function face(coin: GObject, entry: Face) {
    if (entry.symbol === undefined) {
      return;
    }
    const symbol = medallions[entry.symbol] ?? entry.symbol;
    const rimmed = symbol.endsWith('_disc.svg');
    const lines: VectorLineParameter[] = [];
    if (!rimmed) {
      const points: VectorTuple[] = [];
      for (let i = 0; i <= 64; i++) {
        const a = (i * Math.PI) / 32;
        points.push(vector(0.4 * Math.cos(a), 0.15, 0.4 * Math.sin(a)));
      }
      lines.push({ points, color: ink, thickness: 0.03 });
    }
    coin.setVectorLines(lines);
    const plainWidth = entry.before ? 0.89 : 1.04;
    pieces.relief(coin, symbol, rimmed ? 1.36 : plainWidth, 0.051, ink);
  }

  function style(coin: GObject, entry: Face) {
    size(coin);
    coin.setColorTint(gold);
    face(coin, entry);
  }

  function rail(count: number) {
    if (count === 1) {
      return [];
    }
    const points: VectorTuple[] = [];
    for (let i = 0; i <= 48; i++) {
      points.push(position(1 + (i * (count - 1)) / 48, count, 0.49));
    }
    return [{ points, color: ivory, thickness: 0.09 }];
  }

  function currentSpot(play: PhasePlay): LuaMultiReturn<[VectorTuple, GObject | undefined]> {
    const { count, current } = view(play);
    return $multi(position(current, count), page.parts[String(current)]);
  }

  function setupSpot(play: PhasePlay) {
    if (setup(play)) {
      const [spot] = currentSpot(play);
      return spot;
    }
    return undefined;
  }

  function canRestore(key: string, piece: GObject, count: number) {
    if (key === 'info') {
      /* Older saves used a square tile with the symbol drawn on it. */
      const data = piece.getData();
      const mesh: { MeshURL?: string; TypeIndex?: number } | undefined = data.CustomMesh;
      return (
        data.Name === 'Custom_Model' && mesh?.TypeIndex === 0 && mesh.MeshURL === optionsShape().CustomMesh.MeshURL
      );
    }
    if (key === 'title' || key === 'rail') {
      return true;
    }
    const slot = digits(key);
    return slot !== undefined && slot >= 1 && slot <= count && String(slot) === key;
  }

  function restore(count: number) {
    for (const piece of getObjects()) {
      const key = keyOf(piece);
      if (key !== undefined) {
        if (!page.parts[key] && canRestore(key, piece, count)) {
          page.parts[key] = piece;
        } else {
          piece.destruct();
        }
      }
    }
  }

  function part(key: string, kind: string, color: ColorLetters, p: VectorTuple, text?: string) {
    let piece = page.parts[key];
    if (!piece) {
      piece = spawnObjectData({
        data: {
          Name: kind,
          GMNotes: prefix + key,
          ColorDiffuse: color,
          Text: text === undefined ? undefined : { Text: text, fontSize: 32, colorstate: gold },
          Locked: true,
          Sticky: false,
          Snap: false,
          Grid: false,
          DragSelectable: false,
          Hands: false,
          HideWhenFaceDown: false,
          Transform: {
            ...transform(1),
            posX: p[0],
            posY: p[1],
            posZ: p[2],
            rotX: text === undefined ? 0 : 90,
            rotY: 0,
          },
        },
      });
      page.parts[key] = piece;
    }
    piece.interactable = kind === 'backgammon_piece_white';
    return piece;
  }

  function placeCoin(slot: number, entry: Face, hidden: boolean) {
    const target = position(slot, page.count, hidden ? -4 : 0);
    const coin = part(String(slot), 'backgammon_piece_white', hidden ? clear : ivory, target);
    if (hidden) {
      table.onlyFor(coin);
    }
    size(coin);
    home(coin, target);
    if (!hidden) {
      coin.setInvisibleTo([]);
    }
    face(coin, entry);
  }

  function isInfo(piece: GObject) {
    return keyOf(piece) === 'info' && page.parts.info?.getGUID() === piece.getGUID();
  }

  /* Match the bank's profile, with a solid click target between the spokes. */
  function placeInfo() {
    const target = position(0, page.count);
    const shape = optionsShape();
    const control = (page.parts.info ??= spawnObjectData({
      data: {
        ...shape,
        GMNotes: prefix + 'info',
        Nickname: 'Options',
        Tooltip: true,
        Locked: true,
        Hands: false,
        Sticky: false,
        Snap: false,
        Grid: false,
        DragSelectable: false,
        Transform: { ...shape.Transform, posX: target[0], posY: target[1], posZ: target[2] },
      },
    }));
    const { scaleX, scaleY, scaleZ } = shape.Transform;
    control.setScale(vector(scaleX, scaleY, scaleZ));
    home(control, target);
    control.setColorTint(shape.ColorDiffuse);
    pieces.relief(control, '/vector/decal/cog.svg', 0.94, scaleY / 2, pieces.tint('#FFFFFF'));
    flat.enable(control);
  }

  function start(play: PhasePlay) {
    const { first, count, current } = view(play);
    bankSpot(play, position(-1, count));
    const opening = setup(play);
    page = { first, count, steps: opening?.ordered, parts: {} };
    restore(count);
    placeInfo();
    const line = part('rail', 'BlockSquare', clear, vector(0, -0.5, 0));
    line.setColorTint(clear);
    line.setVectorLines(rail(count));
    const heading = vector(0, 0.56, table.phaseHeadingZ);
    // Older tables moved the heading whenever the turn crests appeared.
    page.parts.title?.setPosition(heading);
    part('title', '3DText', gold, heading, opening ? setupHeading(play, opening) : '');
    const entries = opening?.steps ?? play.phases;
    for (let i = 1; i <= count; i++) {
      placeCoin(i, entries[first + i - 1], !!opening && i === current);
    }
  }

  function showSetup(coin: GObject, opening: Opening, i: number, current: number) {
    const entry = opening.steps[page.first + i - 1];
    coin.setLock(true);
    coin.clearContextMenu();
    coin.highlightOff();
    coin.setName(setupLabel(opening, entry));
    coin.setDescription(entry.text ?? '');
    coin.setColorTint(ivory);
    // The setup control replaces the disc in the current slot.
    if (i === current) {
      table.onlyFor(coin);
      coin.setPosition(position(i, page.count, -4));
      coin.interactable = false;
    } else {
      coin.setPosition(position(i, page.count));
      coin.setInvisibleTo([]);
      coin.interactable = true;
    }
  }

  function indexOf(coin: GObject) {
    const key = keyOf(coin);
    if (key !== undefined) {
      const slot = digits(key);
      if (slot !== undefined && page.parts[key] && page.parts[key].getGUID() === coin.getGUID()) {
        return slot;
      }
    }
    return undefined;
  }

  function at(play: PhasePlay, coin?: GObject) {
    if (!play.phases || play.phases.length === 0) {
      return undefined;
    }
    const { first, count, current } = view(play);
    const index = coin ? indexOf(coin) : current;
    if (index !== undefined && index <= count) {
      const entries = setup(play)?.steps ?? play.phases;
      return entries[first + index - 1];
    }
    return undefined;
  }

  function owns(piece: GObject) {
    const key = keyOf(piece);
    return key !== undefined && page.parts[key] === piece;
  }

  return {
    at,
    currentSpot,
    setupSpot,
    style,
    start,
    showSetup,
    gold,
    ivory,
    indexOf,
    isInfo,
    placeInfo,
    owns,
    page: () => page,
  };
}
