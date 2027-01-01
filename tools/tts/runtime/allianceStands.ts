import type { Rows } from './allianceState';
import { hasHolder } from './hands';
import type { createKit } from './kit';
import type { Place } from './layoutPlan';
import { isAssetName } from './meshPaths';
import type { Unplaced } from './stationModel';
import type { createTableKit } from './tableKit';
import { vector } from './vector';

export type Kit = Pick<ReturnType<typeof createTableKit>, 'pieces' | 'seats' | 'table' | 'medal' | 'ring'>;
type Placement = Parameters<typeof createKit>[0]['alliance']['place'];
export type Reserves = Record<number, { centered?: boolean }>;
type WellLayout = { count: number; reserves: Reserves; objects: GObject[]; put: Place };
type Restoration = { layout: WellLayout; tags: Record<string, GObject>; scale: number };
type Ready = (this: void, seat: number, piece: GObject) => void;
export const standTag = 'dz:alliance:';
export const plateTag = 'dz:alliancePlate:';
export const snapTag = 'dz:snap:alliance:';
/* Facing the shield from the board, negative X is on the right. */
export const cardX = -5.4;
const labelX = cardX - 1.48;
const foot = 0.54;
const instructions =
  'Drop on a faction crest to offer an alliance. Drop on their stand or alliance plate to ally. Drop on the map or your own crest to leave.';

/* The plate and foot each extend 0.125 units from their centre. */
export function standHeight(scale: number) {
  return 0.51 + 0.125 * (0.32 + foot) * scale;
}

/* Flat cards from older saves keep their original landing spot. */
export function usesWell(piece: GObject, reserve?: Reserves[number]) {
  return piece.type !== 'Card' && !!reserve?.centered;
}

export function byTag(objects: GObject[]) {
  const result: Record<string, GObject> = {};
  for (const piece of objects) {
    result[piece.getGMNotes() ?? ''] = piece;
  }
  return result;
}

function tokenId(path = '') {
  const parts = path.split('/');
  for (let i = 1; i + 2 < parts.length; i++) {
    if (parts[i] === 'faction-tokens' && isAssetName(parts[i + 1])) {
      return parts[i + 1];
    }
  }
  return undefined;
}

function allianceCardId(path: string) {
  const parts = path.split('/');
  const n = parts.length;
  if (n < 4 || parts[n - 3] !== 'alliance-cards') {
    return undefined;
  }
  const id = parts[n - 2];
  if (parts[n - 1] === 'card.jpg' && isAssetName(id)) {
    return id;
  }
  return undefined;
}

/* A loose card in an old save may be across the table from its owner. */
export function cardOwner(path: string, rows: Rows) {
  const id = allianceCardId(path);
  if (id === undefined) {
    return undefined;
  }
  let owner: number | undefined;
  for (const row of Object.values(rows)) {
    if (tokenId(row.token) === id) {
      if (owner !== undefined) {
        return undefined;
      }
      owner = row.seat;
    }
  }
  return owner;
}

export function createStands({ pieces, medal, table, seats }: Kit) {
  const brass = pieces.tint('#F3C57C');
  const cardZ = table.reserveDepth;

  function well(seat: number): Unplaced {
    const data: Unplaced = medal.reserve({ vector: '/obj/icon/alliance.obj' }, 1.34);
    data.GMNotes = plateTag + seat;
    data.Locked = true;
    data.DragSelectable = false;
    data.Tooltip = false;
    return data;
  }

  /* At scale 0.9 the card is 2.75623 inches tall. Seat it just inside the groove, facing the table. */
  function stand(card: GObjectData, token: string | undefined, name: string) {
    card.Transform = {
      posX: 0,
      posY: 0.117 + (2.75623 / 2 - 0.017) / foot,
      posZ: 0,
      rotX: 90,
      rotY: 0,
      rotZ: 0,
      scaleX: 0.9 / foot,
      scaleY: 0.082,
      scaleZ: 0.9 / foot,
    };
    card.Hands = false;
    card.HideWhenFaceDown = false;
    return {
      Name: 'Custom_Model',
      Nickname: name + ' alliance',
      ChildObjects: [card],
      Hands: false,
      Sticky: false,
      Snap: false,
      Grid: false,
      HideWhenFaceDown: false,
      Transform: { rotX: 0, rotY: 0, rotZ: 0, scaleX: foot, scaleY: foot, scaleZ: foot },
      ColorDiffuse: pieces.tint('#FFFFFF'),
      CustomMesh: {
        MeshURL: pieces.model('/obj/medal/face.obj'),
        ColliderURL: pieces.model('/obj/medal/collider.obj'),
        DiffuseURL: token === undefined ? undefined : pieces.image(token),
        MaterialIndex: 3,
        TypeIndex: 5,
        Convex: true,
        CastShadows: true,
        CustomShader: { SpecularIntensity: 0.055, SpecularSharpness: 3, FresnelStrength: 0 },
      },
    };
  }

  const place: Placement = (put, seat, definition, warn) => {
    const name = definition.data.name ?? seats()[seat - 1];
    const { token, alliance, cardbacks } = definition;
    let card: Unplaced;
    if (alliance !== undefined && cardbacks.alliance !== undefined) {
      const face = pieces.deck('Alliance', [{ front: alliance, back: cardbacks.alliance }]);
      card = stand(face, token, name);
    } else {
      if (token === undefined) {
        warn('Missing alliance card and crest for ' + name);
        return;
      }
      const tile = pieces.tile(name + ' alliance', token, undefined, 1.34, false, definition.data.themeColor);
      tile.Hands = false;
      tile.HideWhenFaceDown = false;
      tile.Transform.rotY = 0;
      card = tile;
      const label = {
        Name: '3DText',
        GMNotes: 'dz:offerLabel:' + seat,
        Locked: true,
        Tooltip: false,
        DragSelectable: false,
        Text: { Text: 'Alliance', fontSize: 23, colorstate: brass },
        Transform: { rotX: 90, rotY: 180, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1 },
      };
      put(label, labelX, cardZ);
      warn(name + ' has no published alliance card. Use the crest marked Alliance.');
    }
    card.GMNotes = standTag + seat;
    card.Description = instructions;
    put(well(seat), cardX, cardZ);
    put(card, cardX, cardZ);
  };

  function restoreCard(object: GObject, rows: Rows) {
    if (object.type !== 'Card') {
      return;
    }
    const data = object.getData();
    if (data.CardID === undefined || !data.CustomDeck) {
      return;
    }
    const key = Math.floor(data.CardID / 100);
    const sheet = data.CustomDeck[String(key)] ?? data.CustomDeck[key];
    if (sheet !== undefined) {
      const [face] = pieces.cardFaces(data, sheet);
      const [path] = pieces.jpgPath(face);
      const seat = cardOwner(path, rows);
      if (seat !== undefined) {
        object.setGMNotes(standTag + seat);
        object.setDescription(instructions);
      }
    }
  }

  /* An old shipment can occupy the new well. Only move stands still in the original lane. */
  function restoreMissingWell({ layout, tags, scale }: Restoration, seat: number, piece: GObject) {
    const { count, objects, put } = layout;
    const label = tags['dz:offerLabel:' + seat];
    const target = table.station(count, seat, cardX, cardZ);
    for (const other of objects) {
      const p = other.getPosition();
      if (other !== piece && (p.x - target.x) ** 2 + (p.z - target.z) ** 2 < (1.22 * scale) ** 2) {
        return undefined;
      }
    }
    function align(item: GObject | undefined, x: number, height: number) {
      if (!item || hasHolder(item.held_by_color)) {
        return;
      }
      const old = table.station(count, seat, x, 6.75);
      const p = item.getPosition();
      if ((p.x - old.x) ** 2 + (p.z - old.z) ** 2 <= 0.05 ** 2) {
        const q = table.station(count, seat, x, cardZ);
        item.setPosition(vector(q.x, height, q.z));
      }
    }
    align(piece, cardX, piece.getData().CustomMesh ? standHeight(scale) : 0.74);
    align(label, labelX, 0.51);
    const plan: GObjectData[] = [];
    put(plan, well(seat), cardX, cardZ, seat - 1);
    const plate = spawnObjectData({ data: plan[0] });
    plate.interactable = false;
    return plate;
  }

  function restoreStand(state: Restoration, seat: number, ready: Ready) {
    const { tags, layout } = state;
    const piece = tags[standTag + seat];
    if (!piece) {
      return;
    }
    let plate: GObject | undefined = tags[plateTag + seat];
    if (usesWell(piece, layout.reserves[seat]) && !plate) {
      plate = restoreMissingWell(state, seat, piece);
      if (plate) {
        tags[plateTag + seat] = plate;
      }
    }
    piece.setDescription(instructions);
    if (!plate || piece.type === 'Card') {
      return;
    }
    const tag = snapTag + seat;
    if (!piece.hasTag(tag)) {
      piece.addTag(tag);
    }
    piece.use_snap_points = true;
    ready(seat, piece);
  }

  function restoreWells(layout: WellLayout, ready: Ready) {
    const state = { layout, tags: byTag(layout.objects), scale: table.scale(layout.count) };
    for (const key in layout.reserves) {
      restoreStand(state, Number(key), ready);
    }
    return state.tags;
  }

  return { place, restoreCard, restoreWells };
}
