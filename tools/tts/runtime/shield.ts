import { seatColors } from '../seatColors';
import { seatOf } from './hands';
import type { PlanServices } from './layoutPlan';
import type { Row } from './orderRows';
import { taggedSeat } from './ring';
import { sheetSpace } from './sheets';
import type { createSheets } from './sheets';
import { containsOnly, factionId, idChars } from './sheetUrls';
import type { ResolveFile } from './sheetUrls';
import type { StationModel } from './stationModel';
import { vector } from './vector';

type Place = (this: void, plan: GObjectData[], piece: StationModel, x: number, z: number, seat: number) => void;
type Kit = {
  seat: number;
  variant: Pick<Row, 'id' | 'name' | 'variantName'>;
  definition: {
    token?: string;
    shieldRevision?: string;
    data: { hero?: { name: string }; rules: { startText?: string } };
  };
};
type Play = {
  count: number;
  order?: Row[];
  hiddenShields?: Partial<Record<string, boolean>>;
  hiddenShieldViews?: Partial<Record<PlayerColor, boolean>>;
};
type Toggle = (this: void, color: PlayerColor) => void;
type Bind = (
  this: void,
  seat: number,
  view: string,
  toggleView: Toggle,
  label: string | undefined,
  toggle: Toggle
) => void;
type Services = {
  api: string;
  seats: PlanServices['seats'];
  table: Pick<PlanServices['table'], 'scale' | 'station' | 'radius'> & {
    privateWidth: (this: void, count: number) => number;
    handEdge: number;
    participating: (this: void, color: PlayerColor) => boolean;
    notify: (this: void, message: string, color: PlayerColor) => void;
  };
  sheets: Pick<ReturnType<typeof createSheets>, 'show' | 'close'>;
  resolve: ResolveFile;
};

const instructions =
  'Drop your faction token here for your sheet.\n' +
  'Right-click the Worthless symbol for the guide and shield settings.\n';
const oldInstructions =
  'Drop your faction token here for your sheet or your lamp for this step.\n' +
  'Right-click your lamp to hide or show shields.\n';
const prefix = 'dz:shield:';

// Older saves carry the variant ID only in the shield texture.
export function textureId(url = '') {
  const marker = '/shields/';
  let at = url.indexOf(marker);
  while (at >= 0) {
    const start = at + marker.length;
    const end = url.indexOf('.png', start);
    if (end < 0) {
      return undefined;
    }
    const id = url.slice(start, end);
    if (containsOnly(id, idChars)) {
      return id;
    }
    at = url.indexOf(marker, start - 1);
  }
  return undefined;
}

function restoreShield(piece: GObject) {
  const description = piece.getData().Description ?? '';
  if (description.startsWith(oldInstructions)) {
    piece.setDescription(instructions + description.slice(oldInstructions.length));
  }
  const mesh = piece.getCustomObject();
  if (mesh && 'cast_shadows' in mesh && mesh.cast_shadows) {
    // Older saves retain the original material even after updating Global.
    mesh.cast_shadows = false;
    piece.setCustomObject(mesh);
    return piece.reload();
  }
  return piece;
}

function updateShield(
  shield: GObject | undefined,
  down: boolean | undefined,
  invisibleTo: PlayerColor[],
  toggle: Toggle
) {
  if (!shield || shield.isDestroyed()) {
    return undefined;
  }
  /* Lower only the shield. The faction sheet drop target stays in place. */
  const p = shield.getPosition();
  shield.setLock(true);
  if (down && p.y >= 0) {
    shield.setPosition(vector(p.x, -12, p.z));
  } else if (!down && p.y < 0) {
    shield.setPosition(vector(p.x, 0.51, p.z));
  }
  shield.interactable = !down;
  shield.setInvisibleTo(invisibleTo);
  shield.clearContextMenu();
  shield.addContextMenuItem(down ? 'Show this shield' : 'Hide this shield', toggle);
  return down ? 'Raise this shield' : 'Lower this shield';
}

export function createShield({ api, seats, table, sheets, resolve }: Services) {
  function plan(result: GObjectData[], { definition, variant, seat }: Kit, place: Place) {
    const { id } = variant;
    if (!definition.token || !factionId(id)) {
      return;
    }
    const model = resolve(api + 'shield.obj');
    // TTS caches by URL. The revision covers the name and portrait as well as the token.
    const revision = definition.shieldRevision;
    if (typeof revision !== 'string' || revision.length !== 64 || !containsOnly(revision, '0123456789abcdef')) {
      return;
    }
    const { hero, rules } = definition.data;
    const shield = {
      Name: 'Custom_Model',
      GMNotes: prefix + seat,
      Nickname: variant.name + ' / ' + (variant.variantName ?? 'Original'),
      Description: instructions + (hero ? hero.name + '\n' : '') + (rules.startText ?? ''),
      IgnoreFoW: true,
      Hands: false,
      Snap: false,
      Grid: false,
      Locked: true,
      Sticky: false,
      DragSelectable: false,
      Transform: { rotX: 0, rotY: 0, rotZ: 0, scaleX: 1.98, scaleY: 1.93, scaleZ: 1.06 },
      CustomMesh: {
        MeshURL: model,
        DiffuseURL: resolve(api + 'shields/' + id + '.png?v=' + revision),
        ColliderURL: resolve(api + 'shield-foot.obj'),
        MaterialIndex: 3,
        TypeIndex: 4,
        CastShadows: false,
        Convex: false,
        CustomShader: { SpecularIntensity: 0.06, SpecularSharpness: 3, FresnelStrength: 0 },
      },
    } satisfies StationModel;
    place(result, shield, 0, 6.05, seat - 1);
  }

  function start(play: Play, bindSeat: Bind, objects = getObjects()) {
    const shields: Partial<Record<number, GObject>> = {};
    for (const piece of objects) {
      const seat = taggedSeat(piece.getGMNotes(), prefix);
      if (seat !== undefined) {
        shields[seat] = restoreShield(piece);
      }
    }
    const hidden = (play.hiddenShields ??= {});
    const views = (play.hiddenShieldViews ??= {});
    const everyone: PlayerColor[] = ['Grey', 'Black', ...seatColors];

    function refresh() {
      const viewers = everyone.filter((color) => views[color]);
      function toggleView(color: PlayerColor) {
        if (table.participating(color)) {
          views[color] = !views[color];
          refresh();
        }
      }
      const colors = seats();
      for (let seat = 1; seat <= colors.length; seat++) {
        const shield = shields[seat];
        const key = String(seat);
        const down = hidden[key];
        const toggle = (color: PlayerColor) => {
          if (table.participating(color)) {
            hidden[key] = !hidden[key];
            refresh();
          }
        };
        const label = updateShield(shield, down, down ? everyone : viewers, toggle);
        bindSeat(seat, 'Toggle shields for me', toggleView, label, toggle);
      }
    }
    refresh();
  }

  function sheetPose({ count }: Play, seat: number) {
    const space = sheetSpace(table, count);
    const at = table.station(count, seat, space.across, space.depth);
    return {
      at: vector(at.x, 0.51, at.z),
      scale: space.scale * table.scale(count),
      yaw: 180 - ((seat - 1) * 360) / count,
    };
  }

  function openSheets(play: Play, pending: { seat: number; id?: string }[]) {
    for (const { seat, id } of pending) {
      const color = seats()[seat - 1];
      const row = play.order?.find((entry) => entry.id === id);
      if (color && row && id) {
        sheets.show('shield:' + seat, row, color, sheetPose(play, seat));
      }
    }
  }

  function read(play: Play, seat: number, token: GObject, color: PlayerColor) {
    if (!play.order) {
      return undefined;
    }
    const scale = table.scale(play.count);
    const p = token.getPosition();
    const center = table.station(play.count, seat, 0, 5.15);
    if ((p.x - center.x) ** 2 + (p.z - center.z) ** 2 > (2.05 * scale) ** 2) {
      return undefined;
    }
    const row = play.order.find((entry) => entry.seat === seat);
    if (!row) {
      return undefined;
    }
    const piece = getObjects().find((candidate) => candidate.getGMNotes() === prefix + seat);
    if (!piece) {
      return undefined;
    }
    if (!row.id) {
      const mesh: { DiffuseURL?: string } | undefined = piece.getData().CustomMesh;
      row.id = textureId(mesh?.DiffuseURL);
    }
    // The crest picks the faction. The reader's seat determines who can see it.
    const reader = seatOf(seats(), color);
    if (reader === undefined) {
      table.notify('Take a seat to read a faction sheet.', color);
    } else {
      const key = 'shield:' + reader;
      if (!sheets.close(key)) {
        sheets.show(key, row, color, sheetPose(play, reader));
      }
    }
    return true;
  }

  return { plan, start, sheetPose, openSheets, read };
}
