import { vector } from './vector';

type Tint = ColorLettersGuaranteed;
export type Stroke = { points: VectorTuple[]; color: Tint; thickness: number };
type Arc = { y: number; radius: number; start?: number; length?: number };
type Crosshairs = { y: number; inner: number; outer: number };
const turn = 2 * Math.PI;

function stroke(lines: Stroke[], color: Tint, thickness: number, points: VectorTuple[]) {
  lines.push({ points, color, thickness });
}

function arc(lines: Stroke[], color: Tint, thickness: number, { y, radius, start = 0, length }: Arc) {
  const count = length === undefined ? 64 : Math.ceil(length * 12);
  const points: VectorTuple[] = [];
  for (let i = 0; i <= count; i++) {
    const a = start + ((length ?? turn) * i) / count;
    points.push(vector(radius * Math.cos(a), y, radius * Math.sin(a)));
  }
  stroke(lines, color, thickness, points);
}

function cross(lines: Stroke[], color: Tint, thickness: number, { y, inner, outer }: Crosshairs) {
  for (const sign of [-1, 1]) {
    stroke(lines, color, thickness, [vector(inner * sign, y, 0), vector(outer * sign, y, 0)]);
    stroke(lines, color, thickness, [vector(0, y, inner * sign), vector(0, y, outer * sign)]);
  }
}

export function createBeaconLines(tint: (this: void, hex: string) => Tint) {
  const mark = tint('#3FE0FF');
  const hot = tint('#D8FBFF');
  const shadow = tint('#06323A');

  /* Leave breaks in the inner ring for the crosshairs. Overlapping strokes would darken the glass. */
  function lens(y: number) {
    const lines: Stroke[] = [];
    arc(lines, hot, 0.013, { y, radius: 0.439 });
    for (let i = 0; i < 4; i++) {
      const axis = (i * turn) / 4;
      arc(lines, mark, 0.023, { y, radius: 0.397, start: axis - 0.21, length: 0.42 });
      arc(lines, mark, 0.012, { y, radius: 0.288, start: axis + 0.12, length: turn / 4 - 0.24 });
      for (let j = 1; j <= 5; j++) {
        const a = axis + (j * turn) / 24;
        const r = j === 3 ? 0.355 : 0.38;
        const x = Math.cos(a);
        const z = Math.sin(a);
        stroke(lines, mark, 0.009, [vector(r * x, y, r * z), vector(0.398 * x, y, 0.398 * z)]);
      }
    }
    cross(lines, hot, 0.021, { y, inner: 0.079, outer: 0.345 });
    arc(lines, mark, 0.011, { y, radius: 0.044 });
    return lines;
  }

  function footprint(landed: boolean) {
    const lines: Stroke[] = [];
    function trace(color: Tint, thickness: number, y: number) {
      arc(lines, color, thickness, { y, radius: 0.8 });
      /* On landing the shrinking lens occupies the middle of the target. */
      if (!landed) {
        cross(lines, color, thickness, { y, inner: 0.13, outer: 0.35 });
      }
      for (const x of [-1, 1]) {
        for (const z of [-1, 1]) {
          stroke(lines, color, thickness, [
            vector(0.71 * x, y, 0.95 * z),
            vector(0.95 * x, y, 0.95 * z),
            vector(0.95 * x, y, 0.71 * z),
          ]);
        }
      }
    }
    trace(shadow, landed ? 0.059 : 0.088, 0);
    trace(mark, landed ? 0.033 : 0.049, 0.016);
    if (!landed) {
      arc(lines, hot, 0.019, { y: 0, radius: 0.052 });
    }
    return lines;
  }

  function rays() {
    const lines: Stroke[] = [];
    for (let i = 0; i < 4; i++) {
      const a = (i * turn) / 4;
      const x = Math.cos(a);
      const z = Math.sin(a);
      stroke(lines, mark, 0.012, [vector(0.431 * x, 1, 0.431 * z), vector(0.793 * x, 0, 0.793 * z)]);
    }
    return lines;
  }

  function ticks() {
    const lines: Stroke[] = [];
    for (let i = 0; i < 12; i++) {
      arc(lines, mark, 0.036, { y: 0, radius: 0.5, start: (i * turn) / 12, length: (0.55 * turn) / 12 });
    }
    return lines;
  }

  function scan() {
    const lines: Stroke[] = [];
    arc(lines, mark, 0.028, { y: 0, radius: 1 });
    return lines;
  }

  return { lens, footprint, rays, ticks, scan };
}
