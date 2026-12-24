/*
 * The MaterialX noise the board skins use, as plain arithmetic, so a server can draw a skin without a GPU.
 * It follows three's TSL port (three/src/nodes/materialx/MaterialXNoise.js) step for step, hash for hash,
 * so the same point gives the same value up to float rounding.
 */

const SEED_2 = (0xdeadbeef + (2 << 2) + 13) >>> 0;
const SEED_3 = (0xdeadbeef + (3 << 2) + 13) >>> 0;

const rotl = (x: number, k: number) => ((x << k) | (x >>> (32 - k))) >>> 0;

/** Bob Jenkins' final mix (mx_bjfinal). */
function bjfinal(a: number, b: number, c: number): number {
  c = ((c ^ b) - rotl(b, 14)) >>> 0;
  a = ((a ^ c) - rotl(c, 11)) >>> 0;
  b = ((b ^ a) - rotl(a, 25)) >>> 0;
  c = ((c ^ b) - rotl(b, 16)) >>> 0;
  a = ((a ^ c) - rotl(c, 4)) >>> 0;
  b = ((b ^ a) - rotl(a, 14)) >>> 0;
  c = ((c ^ b) - rotl(b, 24)) >>> 0;
  return c;
}

/* mx_hash_int with two and three integer arguments; a negative int wraps to uint as on the GPU. */
const hash2 = (x: number, y: number) => bjfinal((SEED_2 + x) >>> 0, (SEED_2 + y) >>> 0, SEED_2);
const hash3 = (x: number, y: number, z: number) =>
  bjfinal((SEED_3 + x) >>> 0, (SEED_3 + y) >>> 0, (SEED_3 + z) >>> 0);

const bitsTo01 = (bits: number) => bits / 0xffffffff;
const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/* mx_gradient_float over three axes, at z = 0. */
function gradient(hash: number, x: number, y: number): number {
  const h = hash & 15;
  const u = h < 8 ? x : y;
  const v = h < 4 ? y : h === 12 || h === 14 ? x : 0;
  return (h & 1 ? -u : u) + (h & 2 ? -v : v);
}

/**
 * Perlin noise at (x, y, 0): the skins pass a vec2 to mx_fractal_noise_float, which takes the 3D noise at z = 0.
 * There the far corners weigh nothing (fade(0) = 0), so the four near corners give the exact value.
 */
export function perlin(x: number, y: number): number {
  const X = Math.floor(x);
  const Y = Math.floor(y);
  const fx = x - X;
  const fy = y - Y;
  const u = fade(fx);
  const v = fade(fy);
  const a = gradient(hash3(X, Y, 0), fx, fy);
  const b = gradient(hash3(X + 1, Y, 0), fx - 1, fy);
  const c = gradient(hash3(X, Y + 1, 0), fx, fy - 1);
  const d = gradient(hash3(X + 1, Y + 1, 0), fx - 1, fy - 1);
  const s1 = 1 - u;
  return 0.982 * ((1 - v) * (a * s1 + b * u) + v * (c * s1 + d * u));
}

/** mx_fractal_noise_float with lacunarity 2 and diminish 0.5, as the skins call it. */
export function fbm(x: number, y: number, octaves: number): number {
  let result = 0;
  let amplitude = 1;
  for (let octave = 0; octave < octaves; octave++) {
    result += amplitude * perlin(x, y);
    amplitude *= 0.5;
    x *= 2;
    y *= 2;
  }
  return result;
}

/** mx_cell_noise_float of a vec2: one random number per unit cell. */
export const cellNoise = (x: number, y: number) => bitsTo01(hash2(Math.floor(x), Math.floor(y)));

/**
 * mx_worley_noise_vec2 as three's wrapper calls it (metric 1: squared distances, no square root):
 * the gap between the nearest and second-nearest cell point, 0 on a cell edge.
 */
export function worleyEdge(x: number, y: number, jitter: number): number {
  const X = Math.floor(x);
  const Y = Math.floor(y);
  const lx = x - X;
  const ly = y - Y;
  let first = 1e6;
  let second = 1e6;
  for (let ox = -1; ox <= 1; ox++) {
    for (let oy = -1; oy <= 1; oy++) {
      const cx = X + ox;
      const cy = Y + oy;
      const offX = (bitsTo01(hash3(cx, cy, 0)) - 0.5) * jitter + 0.5;
      const offY = (bitsTo01(hash3(cx, cy, 1)) - 0.5) * jitter + 0.5;
      const dx = ox + offX - lx;
      const dy = oy + offY - ly;
      const distance = dx * dx + dy * dy;
      if (distance < first) {
        second = first;
        first = distance;
      } else if (distance < second) {
        second = distance;
      }
    }
  }
  return second - first;
}
