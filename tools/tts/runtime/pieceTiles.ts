import { gameAssetColors } from '../../../src/shared/play/assetColors';
import type { Files } from './files';
import { hasHolder } from './hands';
import { tint } from './pieceTint';
import { printUrl, transform } from './prints';
import { vector } from './vector';

type CustomTile = { Type: number; Thickness: number; Stackable: boolean; Stretch: boolean };
type Tile = GObjectData & { CustomImage: { CustomTile: CustomTile } };

export function createTiles(files: Files) {
  function tile(
    name: string,
    front: string | undefined,
    back: string | undefined,
    diameter: number,
    stackable = false,
    edge?: string
  ): Tile {
    const print = printUrl(front);
    const url = files.resolve(print);
    return {
      Name: 'Custom_Tile',
      Nickname: name,
      Transform: { ...transform(diameter / 2), scaleY: 1 },
      Memo: !stackable && url !== print ? 'dz:front:' + print : undefined,
      ColorDiffuse: edge !== undefined ? tint(edge) : undefined,
      Hands: true,
      HideWhenFaceDown: true,
      CustomImage: {
        ImageURL: url,
        ImageSecondaryURL: back !== undefined ? files.resolve(printUrl(back)) : url,
        ImageScalar: 1,
        CustomTile: { Type: 2, Thickness: 0.1, Stackable: stackable === true, Stretch: true },
      },
    };
  }
  function spice(front: string) {
    const data = tile('Spice', front, front, 0.8, true, gameAssetColors.spiceStack);
    data.GMNotes = 'dz:spice';
    data.Hands = false;
    return data;
  }
  return { tile, spice, boardToken, tileFront, looseTiles, deposit };
}

// Preserve leader slots and dial artwork even if prints share a texture.
function tileFront(data: GObjectData & { Memo?: string }) {
  const memo = data.Memo ?? '';
  const prefix = 'dz:front:';
  return memo.startsWith(prefix) && memo.length > prefix.length
    ? memo.slice(prefix.length)
    : data.CustomImage?.ImageURL;
}

function boardToken(
  token: GObjectData & { CustomImage: { CustomTile: { Stackable: boolean; Thickness?: number } } },
  physicalSize = 1
) {
  const radius = 0.4 * physicalSize;
  token.Transform.scaleX = radius;
  token.Transform.scaleZ = radius;
  token.Hands = false;
  token.HideWhenFaceDown = false;
  token.CustomImage.CustomTile.Stackable = false;
  token.CustomImage.CustomTile.Thickness = 0.08;
}

// Newly spawned pieces can have blank GUIDs. Verify the zero-based bag indices before drawing.
function looseTiles(bag: GObject, tag: string) {
  const contents = bag.getData().ContainedObjects ?? [];
  const indices: number[] = [];
  for (const entry of bag.getObjects() as ObjectData[]) {
    const item = entry.index === undefined ? undefined : contents[entry.index];
    if (
      entry.gm_notes === tag &&
      item?.GMNotes === tag &&
      item.Name === 'Custom_Tile' &&
      (item.Number ?? 1) <= 1 &&
      (item.ContainedObjects?.length ?? 0) === 0
    ) {
      indices.push(entry.index);
    }
  }
  return indices.sort((a, b) => a - b);
}

/* A bag counts a stack as one item. Split it before depositing. */
function deposit(
  coins: GObject,
  bag: GObject | undefined,
  prepare?: (this: void, piece: GObject) => boolean | void,
  accepted?: (this: void) => void
) {
  if (!bag || bag.isDestroyed()) {
    return;
  }
  const target = bag;
  function put(piece: GObject) {
    if (!piece || piece.isDestroyed() || target.isDestroyed() || hasHolder(piece.held_by_color)) {
      return;
    }
    if (prepare?.(piece) === false) {
      return;
    }
    if (target.putObject(piece) !== undefined) {
      accepted?.();
    }
  }
  const amount = coins.getQuantity();
  if (amount <= 1) {
    put(coins);
    return;
  }
  splitStack(coins, target, amount, put);
}

function splitStack(coins: GObject, target: GObject, amount: number, put: (this: void, piece: GObject) => void) {
  const id = coins.getGUID();
  const p = target.getPosition();
  for (let i = 1; i < amount; i++) {
    if (
      !coins.takeObject({
        position: vector(p.x, p.y + 1 + (i % 16) * 0.14, p.z),
        smooth: false,
        callback_function: put,
      })
    ) {
      break;
    }
  }
  /* The replacement last tile keeps the stack's GUID. */
  Wait.frames(() => {
    const last = getObjectFromGUID(id);
    if (last && last.getQuantity() <= 1) {
      put(last);
    }
  }, 2);
}
