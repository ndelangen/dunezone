import type { SpawnType } from '../../../src/shared/play/captureTypes';
import { position } from './stationModel';
import type { Unplaced } from './stationModel';
import type { Shared } from './supplyLayout';

type Supply = {
  asset: { type: string; data?: { physicalSize?: number; about?: string; backKey?: string } };
  front?: string;
  back?: string;
  count?: number;
  members?: Supply[];
};
type Tile = GObjectData & {
  CustomImage: { ImageURL: string; ImageSecondaryURL: string; CustomTile: { Type: number; Stackable: boolean } };
};
type Slot = [name: string, path: string, size: number];
type Group = {
  tokens: GObjectData[];
  tech: boolean;
  back: string;
  keys: Record<string, true>;
  radius: number;
  symbol?: Slot;
};
/* The Lua table doubles as an ordered list of Discovery piles and a lookup by published back or "tech". */
type Draws = Group[] & { tech?: Group };
type Supplies = Shared & { draws?: Draws };
export type Cases = Partial<Record<string, false | { tag: string; radius: number }>>;
export type CaseServices = {
  pieces: {
    printUrl: (this: void, href: string | undefined) => string;
    model: (this: void, path: string) => string;
    boardToken: (this: void, token: Tile, physicalSize?: number) => void;
    bag: (this: void, name: string | undefined, contents: GObjectData[]) => GObjectData;
  };
  medal: {
    case: (
      this: void,
      profile: string,
      path: string | undefined,
      radius: number,
      contents: GObjectData[],
      back: string
    ) => Unplaced & { Bag: { Order: number } };
    drawSlot: (this: void, path: string, radius: number) => Unplaced;
  };
  vats: {
    decksAngle: number;
    drawStep: number;
    drawRadius: number;
    outer: number;
    pose: (this: void, angle: number, radius: number) => LuaMultiReturn<[number, number, number, number]>;
  };
  random: (this: void, count: number) => number;
};

const tech = 'token-tech' satisfies SpawnType;
const disc = 'token-disc' satisfies SpawnType;
export const slots: Slot[] = [
  ['Hiereg tokens', '/obj/emblem/fremen.obj', 0.49],
  ['Tech tokens', '/obj/decal/sun-gear.obj', 0.47],
  ['Smuggler tokens', '/obj/emblem/guild.obj', 0.53],
];
export const symbols: Partial<Record<string, Slot>> = {
  '/vector/emblem/fremen.svg': slots[0],
  '/vector/emblem/guild.svg': slots[2],
};

function isDraw(member: Supply, slot: string) {
  const kind = member.asset.type;
  return kind === tech || (slot === 'discovery' && kind === disc);
}

/* Only the back and the largest radius go into the save. An ambiguous emblem stays unavailable to cards. */
function indexCases(draws: Draws) {
  const cases: Cases = {};
  for (let i = 0; i < draws.length; i++) {
    const group = draws[i];
    for (const key of Object.keys(group.keys)) {
      cases[key] = cases[key] === undefined ? { tag: 'dz:draw:discovery:' + (i + 1), radius: group.radius } : false;
    }
  }
  return cases;
}

export function createCases({ pieces, medal, vats, random }: CaseServices) {
  /* A gear carries the same print on both sides. A token with two prints keeps its reversible tile. */
  function gear(token: GObjectData, member: Supply, image: Tile['CustomImage']) {
    const data = member.asset.data;
    const t = token.Transform;
    t.scaleX = t.scaleZ = 0.975 * (data?.physicalSize ?? 1);
    token.Description = data?.about;
    token.HideWhenFaceDown = false;
    if (pieces.printUrl(member.front) !== pieces.printUrl(member.back)) {
      image.CustomTile.Stackable = false;
      return;
    }
    const mesh = pieces.model('/obj/cases/tech.obj');
    t.rotY = 0;
    token.Name = 'Custom_Model';
    delete token.CustomImage;
    token.CustomMesh = {
      MeshURL: mesh,
      ColliderURL: mesh,
      DiffuseURL: image.ImageURL,
      Convex: true,
      TypeIndex: 0,
      MaterialIndex: 3,
      CastShadows: true,
      CustomShader: { SpecularIntensity: 0, SpecularSharpness: 0, FresnelStrength: 0 },
    };
  }

  function add(shared: Supplies, token: Tile, member: Supply) {
    const draws: Draws = (shared.draws ??= []);
    const byBack = draws as Draws & Partial<Record<string, Group>>;
    const isTech = member.asset.type === tech;
    /* A new version of the same published back belongs in the same pile. The artwork keeps its version. */
    const key = isTech ? 'tech' : pieces.printUrl(member.back).split('?')[0];
    let group = byBack[key];
    if (!group) {
      group = { tokens: [], tech: isTech, back: token.CustomImage.ImageSecondaryURL, keys: {}, radius: 0 };
      byBack[key] = group;
      if (!isTech) {
        draws.push(group);
      }
    }
    if (isTech) {
      gear(token, member, token.CustomImage);
    } else {
      const data = member.asset.data;
      pieces.boardToken(token, data?.physicalSize);
      if (data?.backKey) {
        group.keys[data.backKey] = true;
      }
      group.radius = Math.max(group.radius, token.Transform.scaleX);
      token.Nickname = 'Discovery token';
      token.Transform.rotZ = 180;
      token.Sticky = true;
    }
    group.tokens.push(token);
  }

  /* Pieces.asset validated the members and expanded their counts. Repack a mixed bundle around its first remaining print. */
  function collect(shared: Supplies, piece: GObjectData, supply: Supply, slot: string) {
    if (supply.asset.type !== 'bundle') {
      if (piece.Name !== 'Custom_Tile' || !isDraw(supply, slot)) {
        return false;
      }
      add(shared, piece as Tile, supply);
      return true;
    }
    const rest: GObjectData[] = [];
    let index = 0;
    for (const member of supply.members!) {
      const draw = isDraw(member, slot);
      const count = member.count ?? 1;
      for (let i = 0; i < count; i++) {
        const token = piece.ContainedObjects![index];
        index++;
        if (draw) {
          add(shared, token as Tile, member);
        } else {
          rest.push(token);
        }
      }
    }
    if (rest.length === index) {
      return false;
    }
    if (rest.length > 0) {
      const bag = pieces.bag(piece.Nickname, rest);
      bag.GMNotes = piece.GMNotes;
      bag.supplySlot = slot;
      shared.push(bag);
    }
    return true;
  }

  function drawCase(group: Group, index: number) {
    const role = group.tech ? 'tech' : 'discovery:' + index;
    const { tokens } = group;
    for (const token of tokens) {
      token.GMNotes = 'dz:' + role;
    }
    for (let i = tokens.length - 1; i > 0; i--) {
      const j = random(i + 1) - 1;
      [tokens[i], tokens[j]] = [tokens[j], tokens[i]];
    }
    const spec = group.tech ? slots[1] : group.symbol;
    const bag = medal.case('draw', spec?.[1], spec?.[2] ?? 0.5, tokens, group.back);
    bag.Nickname = spec?.[0] ?? 'Discovery tokens';
    bag.GMNotes = 'dz:draw:' + role;
    bag.Bag.Order = 2;
    bag.Description = group.tech
      ? 'Drag to draw a random tech token.'
      : 'Drag to draw face down. Return the token to the case with its matching back.';
    return bag;
  }

  /* Extra homebrew backs share the strip in smaller concentric rows. */
  function place(plan: GObjectData[], bag: Unplaced, slot: number, count: number) {
    const t = bag.Transform;
    let angle = vats.decksAngle + (slot - (count - 1) / 2) * vats.drawStep;
    let radius = vats.drawRadius;
    if (count > 3) {
      const rows = Math.floor(Math.sqrt(count / 3) + 0.5);
      const columns = Math.ceil(count / rows);
      const row = Math.floor(slot / columns);
      const length = Math.min(columns, count - row * columns);
      const width = (3 * vats.drawStep) / columns;
      const height = (2 * (vats.outer - vats.drawRadius)) / rows;
      angle = vats.decksAngle + ((slot % columns) - (length - 1) / 2) * width;
      radius = vats.drawRadius + (row - (rows - 1) / 2) * height;
      t.scaleX = t.scaleZ = 0.9 * Math.min(1 / rows, 3 / columns);
    }
    const [x, y, z, rotation] = vats.pose(angle, radius);
    position(bag, x, y, z, rotation);
    plan.push(bag);
  }

  function plan(result: GObjectData[], { draws }: Supplies) {
    if (!draws) {
      return undefined;
    }
    const { tech } = draws;
    const count = draws.length + (tech ? 1 : 0);
    if (tech) {
      place(result, drawCase(tech, 0), 0, count);
    }
    const cases = indexCases(draws);
    for (let i = 0; i < draws.length; i++) {
      const group = draws[i];
      const keys = Object.keys(group.keys);
      if (keys.length === 1 && cases[keys[0]]) {
        group.symbol = symbols[keys[0]];
      }
      place(result, drawCase(group, i + 1), tech ? i + 1 : i, count);
    }
    return Object.keys(cases).length > 0 ? cases : undefined;
  }

  return { collect, plan };
}
