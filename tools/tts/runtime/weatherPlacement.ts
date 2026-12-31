import { vector } from './vector';
import { layout, loose, spiceRadius, target } from './weatherSpot';
import type { Point, Target, WeatherMap } from './weatherSpot';

type Token = {
  kind: string;
  id: string;
  key?: string;
  territory?: string;
  spot?: [number, number];
  name?: string;
  type?: string;
  front?: string;
  back?: string;
  physicalSize?: number;
};
/* Older cards carry only the spice. Expansion cards can add or replace it with physical markers. */
export type Blow = {
  amount: number;
  territories: string[];
  boardId?: string;
  spots?: [number, number][];
  tokens?: Token[];
  replaceSpice?: boolean;
};
type Tile = GObjectData & { CustomImage: { CustomTile: { Type: number } } };
type Artwork = {
  asset: { name: string; type: string; data: { physicalSize?: number } };
  front?: string;
  back?: string;
};
export type PlacementServices = {
  isSpice: (this: void, piece: GObject) => boolean;
  pieces: {
    tint: (this: void, hex: string) => ColorLettersGuaranteed;
    asset: (this: void, supply: Artwork) => Tile;
    boardToken: (this: void, piece: Tile, physicalSize?: number) => void;
  };
  discoveries: {
    reserve: (
      this: void,
      play: WeatherMap,
      key: string | undefined,
      reserved: Record<string, number>
    ) => LuaMultiReturn<[] | [GObject | undefined, number]>;
    draw: (this: void, source: GObject, position: VectorTuple) => GObject | undefined;
  };
  terrain: {
    guide: (this: void, tile: GObject, play: WeatherMap, color: ColorLettersGuaranteed, seconds: number) => void;
    clearGuides: (this: void, play: WeatherMap) => void;
  };
};
type Marker = { radius: number } & ({ kind: 'discovery'; source: GObject } | { kind: 'mine' | 'custom'; piece: Tile });
type Plan = { spice?: Target; markers: { marker: Marker; at: Target }[] };
const manual = 'This card needs a manual placement.';

function dispense(bank: GObject, amount: number, at: Target) {
  /* A merged stack gets its own GUID. Follow it until it moves or a player picks it up. */
  let pile = at.pile;
  function merge(token: GObject) {
    if (!pile || pile.isDestroyed() || !loose(pile) || token.isDestroyed()) {
      return;
    }
    const p = pile.getPosition();
    if ((p.x - at.x) ** 2 + (p.z - at.z) ** 2 < spiceRadius ** 2) {
      pile = pile.putObject(token);
    }
  }
  for (let i = 1; i <= amount; i++) {
    const token = bank.takeObject({
      position: vector(at.x, 1 + i * 0.13, at.z),
      rotation: vector(0, 180, 0),
      smooth: !at.pile,
      callback_function: at.pile ? merge : undefined,
    });
    if (!token) {
      throw new Error('Spice draw failed.');
    }
  }
}

export function createPlacement({ pieces, discoveries, terrain, isSpice }: PlacementServices) {
  const suggested = pieces.tint('#64E6DB');
  const alternative = pieces.tint('#FFF8DD');

  function reserve(play: WeatherMap, token: Token, reserved: Record<string, number>): Marker | string {
    if (token.kind === 'discovery') {
      const [source, radius] = discoveries.reserve(play, token.key, reserved);
      return source ? { kind: token.kind, source, radius } : 'No matching discovery token is available.';
    }
    if (token.kind !== 'mine' && token.kind !== 'custom') {
      return manual;
    }
    let piece: Tile;
    try {
      piece = pieces.asset({
        asset: {
          name: token.name ?? 'Token',
          type: token.type ?? 'token-disc',
          data: { physicalSize: token.physicalSize },
        },
        front: token.front,
        back: token.back,
      });
      piece.GMNotes = 'dz:blow:' + token.id;
      pieces.boardToken(piece, token.physicalSize);
    } catch {
      return 'The token artwork is unavailable.';
    }
    const radius = piece.Transform.scaleX * (piece.CustomImage.CustomTile.Type === 0 ? Math.sqrt(2) : 1);
    return { kind: token.kind, piece, radius };
  }

  /* Reserve the whole card before drawing. A discovery can land in a different territory from its spice. */
  function placement(play: WeatherMap, blow: Blow, drop?: Point, showChoices?: boolean): Plan | string {
    const board = layout(isSpice);
    const reserved: Record<string, number> = {};
    const plan: Plan = { markers: [] };
    const native = blow.boardId !== undefined && blow.boardId === play.boardId;
    if (!blow.replaceSpice) {
      const guide = (tile: GObject, first: boolean) => terrain.guide(tile, play, first ? suggested : alternative, 7);
      plan.spice = target(
        play,
        board,
        blow.territories,
        native ? blow.spots : undefined,
        drop,
        showChoices ? guide : undefined
      );
      if (!plan.spice) {
        return 'No room for spice in that territory.';
      }
      board.occupied.push(plan.spice);
    }
    for (const token of blow.tokens ?? []) {
      const marker = reserve(play, token, reserved);
      if (typeof marker === 'string') {
        return marker;
      }
      const keys: (string | false)[] =
        token.territory !== undefined ? [token.territory] : blow.replaceSpice ? blow.territories : [false];
      const points = native && token.spot ? [token.spot] : undefined;
      const selected = blow.replaceSpice && plan.markers.length === 0 ? drop : undefined;
      const at = target(play, board, keys, points, selected, undefined, marker.radius);
      if (!at) {
        return 'No clear spot for the token.';
      }
      board.occupied.push(at);
      plan.markers.push({ marker, at });
      if (showChoices) {
        terrain.guide(at.tile, play, suggested, 7);
      }
    }
    return plan.spice || plan.markers.length > 0 ? plan : manual;
  }

  function deliver(play: WeatherMap, plan: Plan, bank: GObject | undefined, amount: number) {
    for (const { at, marker } of plan.markers) {
      if (marker.kind === 'discovery') {
        if (!discoveries.draw(marker.source, vector(at.x, 1, at.z))) {
          throw new Error('Discovery draw failed.');
        }
      } else {
        const t = marker.piece.Transform;
        t.posX = at.x;
        t.posY = 1;
        t.posZ = at.z;
        if (!spawnObjectData({ data: marker.piece })) {
          throw new Error('Token spawn failed.');
        }
      }
      terrain.guide(at.tile, play, suggested, 3);
    }
    if (plan.spice && bank) {
      dispense(bank, amount, plan.spice);
      terrain.guide(plan.spice.tile, play, suggested, 3);
    }
  }

  function place(play: WeatherMap, blow: Blow, drop?: Point) {
    const plan = placement(play, blow, drop);
    if (typeof plan === 'string') {
      printToAll(plan + ' Try again or skip and place by hand.');
      return;
    }
    let bank: GObject | undefined;
    if (plan.spice) {
      bank = getObjects().find((object) => object.getGMNotes() === 'dz:bank');
      if (!bank || (bank.type !== 'Infinite' && bank.getQuantity() < blow.amount)) {
        printToAll(`The bank needs ${blow.amount} spice for this card.`);
        return;
      }
      for (const item of (bank.getObjects() ?? []) as ObjectData[]) {
        if (item.gm_notes !== 'dz:spice') {
          printToAll('Remove the other pieces from the spice bank first.');
          return;
        }
      }
    }
    terrain.clearGuides(play);
    try {
      deliver(play, plan, bank, blow.amount);
    } catch {
      /* A draw may have succeeded before TTS interrupted delivery. Replaying could duplicate a piece. */
      printToAll('Placement stopped. Check the board and finish this card by hand.');
    }
    return true;
  }

  return { placement, place };
}
