import type { Binding } from './forceDial';
import type { createForces } from './forces';
import { vector } from './vector';
import type { Dial } from './wheelState';

type Detail = (this: void, x: number, y: number, text: string, size: number, color?: string) => string;
type Preview = (this: void, owner: string, index: number, x: number, y: number) => string;
const prefix = 'dz:readout:';
const x = -152;

function slot(row: number, count: number) {
  /* Four discs fit edge to edge between the wordmark and rim. */
  if (count === 4) {
    return 25 - row * 46;
  }
  return (count === 3 ? 23 : 0) - row * 51;
}

export function createReadout({ identify, support }: Pick<ReturnType<typeof createForces>, 'identify' | 'support'>) {
  const mounted: Partial<Record<string, Dial>> = {};

  function clear(wheel: GObject) {
    delete mounted[wheel.getGUID()];
    const parts = wheel.getAttachments();
    for (let i = parts.length - 1; i >= 0; i--) {
      const part = parts[i];
      if (part.gm_notes?.startsWith(prefix)) {
        wheel.removeAttachment(part.index)?.destruct();
      }
    }
  }

  function attach(wheel: GObject, dial: Dial, data: GObjectData, tag: string, y: number) {
    const scale = wheel.getScale().x;
    const radius = (0.46 * scale) / 2;
    const id = wheel.getGUID();
    const tile = spawnObjectData({
      data: {
        Name: 'Custom_Tile',
        GMNotes: tag,
        Locked: true,
        Hands: false,
        Tooltip: false,
        Sticky: false,
        Snap: false,
        Grid: false,
        DragSelectable: false,
        ColorDiffuse: data.ColorDiffuse,
        CustomImage: data.CustomImage,
        Transform: {
          posX: 0,
          posY: -2,
          posZ: 0,
          rotX: 0,
          rotY: 180,
          rotZ: 0,
          scaleX: radius,
          scaleY: 0.42 * scale,
          scaleZ: radius,
        },
      },
      callback_function(piece) {
        // A reset may have removed this plan while the face was loading.
        if (wheel.isDestroyed() || mounted[id] !== dial) {
          piece.destruct();
          return;
        }
        piece.setPosition(wheel.positionToWorld(vector(-x / 100, -0.177, y / 100)));
        const turn = wheel.getRotation();
        piece.setRotation(vector(0, turn.y + 180, 180 - turn.z));
        wheel.addAttachment(piece);
      },
    });
    if (!tile.isDestroyed()) {
      tile.interactable = false;
    }
  }

  function troopFaces(owner: string) {
    const faces: Partial<Record<number, GObject>> = {};
    for (const piece of getObjects()) {
      const [color, index] = identify(piece);
      if (color === owner) {
        faces[index] = piece;
      }
    }
    return faces;
  }

  function mount(wheel: GObject, owner: string, dial: Dial, groups: number[]) {
    const id = wheel.getGUID();
    if (mounted[id] === dial) {
      return;
    }
    mounted[id] = dial;
    const existing: Record<string, boolean> = {};
    for (const part of wheel.getAttachments()) {
      existing[part.gm_notes ?? ''] = true;
    }
    const faces = troopFaces(owner);
    for (let row = 0; row < groups.length; row++) {
      const index = groups[row];
      const tag = prefix + owner + ':' + index;
      const data = existing[tag] ? undefined : faces[index]?.getData();
      if (data?.CustomImage) {
        attach(wheel, dial, data, tag, slot(row, groups.length));
      }
    }
  }

  function print(
    wheel: GObject,
    owner: string,
    dial: Dial,
    binding: Binding | undefined,
    text: Detail,
    preview: Preview
  ) {
    const groups: number[] = [];
    let total = 0;
    const counts = dial.counts ?? [];
    for (let i = 0; i < counts.length; i++) {
      if (counts[i] > 0) {
        groups.push(i + 1);
        total += counts[i];
      }
    }
    // Large homebrew plans keep the full breakdown in the wheel tooltip.
    if (groups.length > 4) {
      const label = total + ' troops';
      return text(-97, 0, label, Math.min(62, Math.floor(515 / label.length)));
    }
    if (groups.length === 0) {
      return '';
    }
    if (dial.revealed) {
      mount(wheel, owner, dial, groups);
    }
    const lines: string[] = [];
    for (let row = 0; row < groups.length; row++) {
      const index = groups[row];
      const y = slot(row, groups.length);
      if (!dial.revealed) {
        lines.push(preview(owner, index, x, y));
      }
      const count = String(counts[index - 1]);
      const supported = support(binding, dial, index);
      if (supported !== undefined) {
        const fraction = supported + '/' + count;
        lines.push(
          text(-80, y + 8, fraction, Math.min(67, Math.floor(315 / fraction.length))),
          text(-80, y - 12, 'supported', 34)
        );
      } else {
        lines.push(text(x + 43, y, count, Math.min(89, Math.floor(136 / count.length))));
      }
    }
    return lines.join('');
  }

  return { clear, print };
}
