import { stripMarkup } from './label';
import type { PhasePlay } from './phaseTrack';
import { abridge } from './rulebooksTitle';
import { sheetSpace } from './sheets';
import type { SupplyPlay } from './supplyLayout';
import { transform } from './tableGeometry';
import type { createTableKit } from './tableKit';
import type { createWelcome } from './welcome';

export type Stage = 'welcome' | 'draft' | 'swap' | 'play';
export type Game = PhasePlay & { title?: string };
type Place = { stage: Stage; seat?: number };
type Phase<T> = {
  at: (this: void, play: T) => { id?: string; before?: string; label?: string; instructions?: string } | undefined;
};
type Kit = ReturnType<typeof createTableKit>;
export type Pose = Parameters<Kit['sheets']['page']>[3];
export type Grid = ReturnType<typeof grid>;
export type Services = Pick<Kit, 'seats' | 'pieces' | 'table'> & {
  welcome: Pick<ReturnType<typeof createWelcome>, 'reading' | 'bannerZ'>;
  phase: Phase<Game>;
  guidePages: Record<string, number>;
};

// Leave room for each title and centre the final row even when it has fewer books.
export function grid(count: number, width: number, depth: number, limit: number) {
  /* Keep a single shelf when the volumes can still be read at the private guide size. */
  const single = Math.min(width / (4.52 * count), depth / 5.18, limit);
  if (single >= 0.8) {
    return { columns: count, rows: 1, scale: single, count };
  }
  let best = 0;
  let columns = 1;
  for (let n = 1; n <= count; n++) {
    const scale = Math.min(width / (4.52 * n), depth / (5.18 * Math.ceil(count / n)));
    if (scale > best) {
      best = scale;
      columns = n;
    }
  }
  return { columns, scale: Math.min(best, limit), rows: Math.ceil(count / columns), count };
}

function hint(instructions = '') {
  let text = '';
  for (let i = 0; i < instructions.length; i++) {
    const code = instructions.charCodeAt(i);
    text += code < 32 || code === 127 || '[]<>'.includes(instructions[i]) ? ' ' : instructions[i];
  }
  return text;
}

export function chapter<T extends SupplyPlay>(stage: Stage, play: T | undefined, phase: Phase<T>) {
  if (!play) {
    return { id: stage };
  }
  const opening = play.opening;
  const step = opening?.steps?.[(opening.index ?? 1) - 1];
  if (step) {
    return { id: 'setup', instruction: step.text };
  }
  const current = phase.at(play);
  if (!current) {
    return { id: 'setup' };
  }
  if (current.before) {
    return { id: 'setup', instruction: stripMarkup(current.label ?? '', '') + '\n' + hint(current.instructions) };
  }
  return { id: current.id };
}

export function createBookLayout({ seats, table, welcome, pieces }: Services) {
  function layout(reader: Place, count: number) {
    if (reader.seat !== undefined) {
      return grid(count, table.privateWidth(seats().length) - 0.6, 9.2, 0.88);
    }
    return reader.stage === 'welcome' ? grid(count, 28.5, 8.6, 1.53) : grid(count, 32, 7.7, 1.48);
  }

  function pose(reader: Place, index: number, shelf?: Grid): Pose {
    const { columns, scale, rows, count } = shelf ?? layout(reader, 1);
    const row = Math.floor((index - 1) / columns);
    const length = Math.min(count - row * columns, columns);
    const across = (((index - 1) % columns) - (length - 1) / 2) * 4.52 * scale;
    const { seat } = reader;
    if (seat !== undefined) {
      const n = seats().length;
      const unit = table.scale(n);
      const yaw = 180 - ((seat - 1) * 360) / n;
      if (!shelf) {
        const at = table.station(n, seat, -2.95, 4.12);
        return { at: [at.x, 0.51 + 2.12 * unit, at.z], yaw, pitch: 76, scale: scale * unit };
      }
      const edge = table.handEdge + sheetSpace(table, n).booksBehind;
      const at = table.station(n, seat, across, -edge - 1.1 - (2.2 + row * 5.18) * scale);
      return { at: [at.x, 0.74, at.z], yaw, scale: scale * unit };
    }
    const up = ((rows - 1) / 2 - row) * 5.18 * scale;
    const z = reader.stage === 'welcome' ? welcome.bannerZ() + 0.34 : -15.8;
    return { at: [across, 0.51, z + up], yaw: 180, scale };
  }

  function title(key: string, name: string, book: Pose) {
    const angle = (180 - book.yaw) * (Math.PI / 180);
    const x = book.at[0] + Math.sin(angle) * 2.26 * book.scale;
    const z = book.at[2] - Math.cos(angle) * 2.26 * book.scale;
    const text = abridge(name, 32);
    // TextTool uses points independently of the object's scale.
    const size = Math.max(1, Math.floor(book.scale * Math.min(30, 400 / Math.max(1, text.length))));
    const label = spawnObjectData({
      data: {
        Name: '3DText',
        GMNotes: 'dz:booknav:' + key,
        Locked: true,
        Hands: false,
        Tooltip: false,
        DragSelectable: false,
        Transform: { ...transform(x, 0.54, z, book.yaw - 180, 1, 1, 1), rotX: 90 },
        Text: { Text: text, fontSize: size, colorstate: pieces.tint('#E4C683') },
      },
    });
    label.interactable = false;
    return label;
  }

  return { layout, pose, title };
}
