import { nativeTextOffset } from './label';

export type Label = { name: string; x: number; y: number; width?: number; polar?: boolean };
export type Point = { x: number; z: number };
type Path = [number, number][];
export type Face = { band?: { tracks: Path[] }; inset?: { width?: number }; landing?: Point };
export type Widths = Record<string, number>;
export const tracking = 5;
const boardScale = 0.00385;

export type Unicode = (this: void, unit: string) => number;

function continuation(code: number) {
  return code >= 128 && code <= 191;
}

/* TTS indexes UTF-16 units. Lua 5.2 indexes UTF-8 bytes. Draft also needs the one-based offset. */
export function createCharacters(unicode?: Unicode) {
  function nextOffset(text: string, start: number) {
    if (unicode) {
      const unit = unicode(text[start]);
      return start + (unit >= 0xd8_00 && unit <= 0xdb_ff ? 2 : 1);
    }
    let end = start + 1;
    while (end < text.length && continuation(text.charCodeAt(end))) {
      end++;
    }
    return end;
  }

  function characters(text: string) {
    let pos = 0;
    return function next(): LuaMultiReturn<[] | [number, string]> {
      if (!unicode) {
        while (pos < text.length) {
          const byte = text.charCodeAt(pos);
          if (byte <= 127 || (byte >= 194 && byte <= 244)) {
            break;
          }
          pos++;
        }
      }
      if (pos >= text.length) {
        return $multi();
      }
      const start = pos;
      pos = nextOffset(text, start);
      return $multi(start + 1, text.slice(start, pos));
    };
  }

  function short(text: string, limit: number, ellipsis?: boolean) {
    const next = characters(text);
    let last = 0;
    for (let count = 1; ; count++) {
      const [pos] = next();
      if (pos === undefined) {
        return text;
      }
      if (count === limit) {
        last = pos - 1;
      }
      if (count > limit) {
        return ellipsis ? text.slice(0, last) + '…' : text.slice(0, pos - 1);
      }
    }
  }

  function split(text: string) {
    const chars: string[] = [];
    let pos = 0;
    while (pos < text.length) {
      const end = nextOffset(text, pos);
      if (unicode || !continuation(text.charCodeAt(pos))) {
        chars.push(text.slice(pos, end));
      }
      pos = end;
    }
    return chars;
  }

  return { characters, short, split };
}

function normalize(name: string) {
  const upper = name.toUpperCase().replaceAll('’', "'");
  let text = '';
  let gap = false;
  for (const char of upper) {
    if (' \t\r\n\v\f'.includes(char)) {
      if (!gap) {
        text += ' ';
      }
      gap = true;
    } else {
      text += char;
      gap = false;
    }
  }
  return text;
}

function measure(text: string, letters: Widths) {
  const advances = [0];
  const spaces: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const width = letters[text[i]];
    if (width === undefined) {
      return undefined;
    }
    if (text[i] === ' ') {
      spaces.push(i);
    }
    advances.push(advances[i] + width + tracking);
  }
  function row(start: number, end: number) {
    return { text: text.slice(start, end), width: advances[end] - advances[start] - tracking };
  }
  return { spaces, row };
}

/* Try the fewest rows first. Among equal spans keep the first break, as on saved boards. */
function wrap(text: string, letters: Widths, limit: number) {
  const measured = measure(text, letters);
  if (!measured) {
    return undefined;
  }
  const { spaces, row } = measured;
  let rows = [row(0, text.length)];
  let width = rows[0].width;
  function consider(candidate: typeof rows) {
    let span = 0;
    for (const line of candidate) {
      span = Math.max(span, line.width);
    }
    if (span < width) {
      rows = candidate;
      width = span;
    }
  }
  if (width > limit) {
    for (const at of spaces) {
      consider([row(0, at), row(at + 1, text.length)]);
    }
  }
  if (width > limit) {
    for (let i = 0; i < spaces.length; i++) {
      const at = spaces[i];
      for (let j = i + 1; j < spaces.length; j++) {
        const second = spaces[j];
        consider([row(0, at), row(at + 1, second), row(second + 1, text.length)]);
      }
    }
  }
  return { rows, width };
}

function clipSegment(a: Path[number], b: Path[number], low: number, high: number) {
  if (a[1] > b[1]) {
    [a, b] = [b, a];
  }
  if (b[1] >= low && a[1] <= high) {
    let u = a[0];
    let v = b[0];
    if (b[1] > a[1]) {
      const slope = (v - u) / (b[1] - a[1]);
      u += slope * Math.max(0, low - a[1]);
      v -= slope * Math.max(0, b[1] - high);
    }
    if (u > v) {
      [u, v] = [v, u];
    }
    return { u, v };
  }
  return undefined;
}

/* Clip each inset segment to the height of the lettering. Dashed strokes count as continuous. */
function opening(tracks: Path[], x: number, z: number, halfWidth: number, halfHeight: number, margin: number) {
  let left = x - halfWidth;
  let right = x + halfWidth;
  const low = z - halfHeight - margin;
  const high = z + halfHeight + margin;
  for (const path of tracks) {
    for (let i = 1; i < path.length; i++) {
      const segment = clipSegment(path[i - 1], path[i], low, high);
      if (segment) {
        const { u, v } = segment;
        if (v < x) {
          left = Math.max(left, v + margin);
        } else if (u > x) {
          right = Math.min(right, u - margin);
        } else {
          return { space: 0, middle: x };
        }
      }
    }
  }
  return { space: right - left, middle: (right + left) / 2 };
}

function centre(label: Label) {
  return { x: (label.x - 0.5) * 30, z: (0.5 - label.y) * 30 };
}

function fit(
  label: Label,
  face: Face | undefined,
  origin: Point | undefined,
  width: number,
  lines: number,
  scale: number,
  native = false
) {
  const { x, z } = centre(label);
  if (!origin || !face?.band) {
    return { x, z, size: scale, tight: false };
  }
  const edge = (face.inset?.width ?? 0.07) / 2;
  const height = native ? 76 * lines : 42 + (lines - 1) * 47;
  const half = (width * scale) / 2;
  const tracks = face.band.tracks;
  const originX = origin.x;
  const localZ = z - origin.z;
  function trySize(size: number, margin: number) {
    const dz = height * (scale - size);
    for (const shift of lines === 1 ? [0] : [0, dz, -dz]) {
      const { space, middle } = opening(tracks, x - originX, localZ + shift, half, height * size, margin);
      const slack = (space - width * size) / 2;
      if (slack >= -0.000001 && (!native || size >= boardScale / 23)) {
        const center = originX + middle;
        return { x: Math.max(center - slack, Math.min(x, center + slack)), z: z + shift };
      }
    }
    return undefined;
  }

  /* Some openings are narrower than a single 2% step. Drop the padding before giving up. */
  for (let step = 0; step < 64; step++) {
    const tight = step >= 50;
    const margin = edge + (tight ? 0.001 : 0.04);
    const size = scale * (tight ? 0.5 ** (step - 50) : 1 - 0.02 * step);
    const position = trySize(size, margin);
    if (position) {
      return { x: position.x, z: position.z, size, tight };
    }
  }
  return { x, z, size: 0, tight: true };
}

function boardWidth(label: Label) {
  return Math.min(3.12, label.width ?? 2.64);
}

export function glyphLayout(letters: Widths, label: Label, em?: number, face?: Face, origin?: Point) {
  const text = normalize(label.name);
  const limit = em !== undefined && label.width !== undefined ? label.width : boardWidth(label);
  const target = em ?? boardScale;
  let layout = wrap(text, letters, limit / target);
  if (em !== undefined && layout && layout.rows.length > 2) {
    layout = wrap(text, letters, limit / 0.0044);
    if (layout && layout.rows.length > 2) {
      return undefined;
    }
  }
  if (!layout) {
    return undefined;
  }
  const { rows, width } = layout;
  const scale = Math.min(target, limit / Math.max(width, 1));
  if (em !== undefined && scale < 0.004) {
    return undefined;
  }
  const { x, z, size, tight } = fit(label, face, origin, width, rows.length, scale);
  /* Park a blocked label at its original scale to keep later batches intact on reload. */
  return { rows, x, z, scale: size === 0 ? scale : size, parked: size === 0, adjusted: size < scale, tight };
}

/* TTS ignores scale on 3DText. Fit whole characters in the authored width at an integer point size. */
export function nativeLabel(label: Label, face?: Face, origin?: Point, unicode?: Unicode) {
  const text = label.name;
  if (!face?.band) {
    return { text, ...centre(label), fontSize: 23 };
  }
  const chars = createCharacters(unicode).split(text);
  const limit = boardWidth(label);
  for (let rows = 1; rows <= Math.min(chars.length, 23); rows++) {
    const columns = Math.ceil(chars.length / rows);
    const width = columns * 80;
    const scale = Math.min(boardScale / rows, limit / width);
    const { x, z, size } = fit(label, face, origin, width, rows, scale, true);
    const fontSize = Math.floor((23 * size) / boardScale + 0.00001);
    if (fontSize >= 1) {
      const lines: string[] = [];
      for (let i = 0; i < chars.length; i += columns) {
        lines.push(chars.slice(i, i + columns).join(''));
      }
      const offset = nativeTextOffset(text, fontSize, lines.length);
      return { text: lines.join('\n'), x, z: z + offset, fontSize };
    }
  }
  return { text, x: 0, z: 0, fontSize: 0 };
}
