import { gameAssetColors } from '../../../src/shared/play/assetColors';
import type { BattleDialing } from '../../../src/shared/rulesets/battleDialingModes';
import { description, edit, faceName, strength, summary, support } from './forceDial';
import type { Binding, TroopFace } from './forceDial';
import { tagOwner } from './hands';
import type { Definition, Printed, Tile } from './kit';
import type { Place, PlanServices } from './layoutPlan';
import * as motion from './motion';
import { digits } from './spiceTags';

type Services = {
  seats: PlanServices['seats'];
  table: { wheelX: (this: void, count: number) => number; wheelZ: number };
  pieces: Pick<PlanServices['pieces'], 'model' | 'tint'> & { tile: Tile };
};
type Kit = { seat: number; definition: Definition; dials?: Binding };
type Play = { dials?: Partial<Record<string, Binding>> };

function mount({ model, tint }: Services['pieces'], owner: string, column: number, rows: number, width: number) {
  const root = '/obj/wheel/mount-' + rows;
  function layer(suffix: string, ink: string, scale: number) {
    return {
      Name: 'Custom_Model',
      Locked: true,
      Hands: false,
      Tooltip: false,
      DragSelectable: false,
      Sticky: false,
      Snap: false,
      Grid: false,
      ColorDiffuse: tint(ink),
      Transform: { rotX: 0, rotY: 0, rotZ: 0, scaleX: scale, scaleY: scale, scaleZ: scale },
      CustomMesh: {
        MeshURL: model(root + suffix + '.obj'),
        ColliderURL: model(root + '-collider.obj'),
        Convex: true,
        TypeIndex: 0,
        MaterialIndex: 3,
        CastShadows: false,
        CustomShader: { SpecularIntensity: 0.13, SpecularSharpness: 3, FresnelStrength: 0 },
      },
    };
  }
  const base = layer('', '#24232A', width);
  return {
    ...base,
    Transform: { ...base.Transform, posX: 0, posY: 0, posZ: 0 },
    GMNotes: 'dz:mount:' + owner + ':' + column,
    ChildObjects: [layer('-brass', '#B4935C', 1)],
  };
}

const prefix = 'dz:dial:';
function identify(piece: Pick<GObject, 'getGMNotes'>): LuaMultiReturn<[string, number] | [undefined, undefined]> {
  const tag = piece.getGMNotes() ?? '';
  const owner = tagOwner(tag, prefix);
  if (owner !== undefined) {
    const id = digits(tag.slice(prefix.length + owner.length + 1));
    if (id !== undefined) {
      return $multi(owner, id);
    }
  }
  return $multi(undefined, undefined);
}

function bind(piece: GObject, play: Play) {
  const [owner, id] = identify(piece);
  if (owner !== undefined) {
    const binding = play.dials?.[owner];
    if (binding && (id === 0 || binding.faces[id - 1])) {
      piece.setDescription(description(binding, id));
      piece.setVectorLines([]);
    }
  }
}

function home(piece: GObject, play: Play) {
  const [owner] = identify(piece);
  const binding = owner === undefined ? undefined : play.dials?.[owner];
  if (!binding) {
    return false;
  }
  const spot = binding.spots[piece.getGMNotes()];
  if (spot) {
    motion.home(piece, [spot[0], spot[1], spot[2]], [0, spot[3], 0]);
  }
  return true;
}

function includeSupport(binding: Binding, { strength, supportedStrength, supportCost }: TroopFace) {
  const advanced = binding.mode === 'advanced';
  if (advanced && supportedStrength !== strength) {
    binding.canSupport = true;
  }
  if ((supportCost ?? 1) > 0 && (binding.mode === 'gf92' || (advanced && supportedStrength > strength))) {
    binding.spiceDisc = true;
  }
}

function dialFaces(data: Definition['data'], printed: Printed, mode: BattleDialing = 'advanced') {
  const prints: string[] = [];
  const binding: Binding = { mode, faces: [], spots: {}, canSupport: false, spiceDisc: false };
  for (const group of printed) {
    const troop = data.troops[group.index - 1];
    for (const face of troop.faces ?? []) {
      const art = group.art[face.side];
      if (art) {
        const { name, side, strength, supportedStrength, supportCost } = face;
        binding.faces.push({
          troop: group.index,
          limit: troop.count,
          name,
          side,
          strength,
          supportedStrength,
          supportCost,
        });
        prints.push(art);
        includeSupport(binding, face);
      }
    }
  }
  return { binding, prints };
}

export function createForces({ seats, table, pieces }: Services) {
  // Fill each column from the top and centre the last column even when it has just one tile.
  function position(index: number, count: number, seatCount: number): LuaMultiReturn<[number, number, number]> {
    const columns = Math.ceil(count / 3);
    const column = Math.floor((index - 1) / 3);
    const row = (index - 1) % 3;
    const rows = Math.min(3, count - column * 3);
    const width = Math.min(0.6, 2.8 / columns);
    const x = table.wheelX(seatCount) - 2.2 - (0.75 + column * 1.67) * width;
    const z = table.wheelZ + ((rows - 1) / 2 - row) * 1.46 * width;
    return $multi(x, z, width);
  }

  function plan(
    objects: GObjectData[],
    kit: Kit,
    place: Place,
    mode: BattleDialing | undefined,
    spice: { front: string },
    printed: Printed
  ) {
    const {
      seat,
      definition: { data },
    } = kit;
    const owner = seats()[seat - 1];
    const { binding, prints } = dialFaces(data, printed, mode);
    if (binding.faces.length === 0) {
      kit.dials = undefined;
      return;
    }
    kit.dials = binding;
    const count = binding.faces.length + (binding.spiceDisc ? 1 : 0);
    function register(id: number, title: string, art: string) {
      const index = id === 0 ? count : id;
      const [x, z, width] = position(index, count, seats().length);
      if ((index - 1) % 3 === 0) {
        const base = mount(pieces, owner, Math.ceil(index / 3), Math.min(count - index + 1, 3), width);
        place(objects, base, x, table.wheelZ, seat - 1);
      }
      const tile = pieces.tile(
        title,
        art,
        undefined,
        width,
        false,
        id === 0 ? gameAssetColors.spiceStack : data.themeColor
      );
      tile.Transform.scaleY = width;
      tile.GMNotes = prefix + owner + ':' + id;
      tile.Hands = false;
      tile.Snap = false;
      tile.Grid = false;
      tile.HideWhenFaceDown = false;
      tile.Description = description(binding, id);
      place(objects, tile, x, z, seat - 1);
      const t = tile.Transform;
      binding.spots[tile.GMNotes] = [t.posX, 0.7, t.posZ, t.rotY];
    }
    binding.faces.forEach((face, i) => register(i + 1, faceName(face), prints[i]));
    if (binding.spiceDisc) {
      register(0, 'Spice support', spice.front);
    }
  }

  function prepare(kits: Kit[]) {
    const bindings: Partial<Record<string, Binding>> = {};
    for (const kit of kits) {
      bindings[seats()[kit.seat - 1]] = kit.dials;
    }
    return bindings;
  }

  return { position, plan, prepare, identify, bind, home, edit, support, strength, summary };
}
