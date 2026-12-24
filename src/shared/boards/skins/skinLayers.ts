import { cellNoise, fbm, worleyEdge } from './noise';

/*
 * The board skins' patterns as plain arithmetic, one point at a time.
 * Each function mirrors its TSL twin in src/app/widgets/tabletop/boardSkins.ts line for line;
 * keep the two in step until the GPU bake is gone.
 * Coordinates are the board plane in board units (x across, z down the map); edges are 0..1 of the edge field's reach.
 */

export const SKINS = ['gf9', 'fancy', 'treachery'] as const;
export type Skin = (typeof SKINS)[number];

/** A skin's look at one point: brightness (1 is the board's own colour) and a height in board units. */
export type Surface = { shade: number; height: number };

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smoothstep = (low: number, high: number, x: number) => {
  const t = clamp01((x - low) / (high - low));
  return t * t * (3 - 2 * t);
};
const step = (edge: number, x: number) => (x < edge ? 0 : 1);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/* warp() writes its result here rather than allocating a pair per call. */
let warpedX = 0;
let warpedZ = 0;
function warp(x: number, z: number, scale: number, amount: number): void {
  const sx = x * scale;
  const sz = z * scale;
  warpedX = x + fbm(sx, sz, 3) * amount;
  warpedZ = z + fbm(sx + 5.2, sz + 1.3, 3) * amount;
}

/** Which of the four terrain types, in TERRAIN_TYPES order. */
type TypeIndex = 0 | 1 | 2 | 3;

/**
 * GF9's printed board: stone-grained parchment, mottled grit and stains, each territory darkening toward its borders.
 * With `shade` false only the height is worked out, which needs just the mottle and the grain.
 */
function gf9(out: Surface, type: TypeIndex, x: number, z: number, territoryEdge: number, shade: boolean): void {
  if (type === 3 && !shade) {
    out.height = 0;
    return;
  }
  warp(x, z, 0.8, 0.9);
  const mottle = fbm(warpedX * 2.6, warpedZ * 2.6, 5);
  const grain = fbm(x * 90, z * 90, 2);
  out.height = type === 3 ? 0 : grain * 0.0015 + mottle * 0.002;
  if (!shade) {
    return;
  }
  const fleck = smoothstep(0.35, 0.75, fbm(x * 38 + 4, z * 38 + 9, 3));
  warp(x, z, 1.1, 0.5);
  const veins = 1 - smoothstep(0, 0.06, Math.abs(fbm(warpedX * 1.4, warpedZ * 1.4, 4)));
  const stain = smoothstep(0, 0.7, fbm(x * 0.8 + 9, z * 0.8 + 3, 3));
  const pooled = 1 - smoothstep(0, 0.45, territoryEdge);
  const [strength, edge] = [
    [1, 0.22],
    [1.2, 0.35],
    [0.9, 0.4],
    [0.4, 0.18],
  ][type];
  out.shade =
    1 +
    mottle * 0.3 * strength +
    grain * 0.12 * strength -
    fleck * 0.18 * strength -
    veins * 0.12 * strength -
    stain * 0.2 * strength -
    pooled * edge;
}

function fancySand(out: Surface, x: number, z: number, typeEdge: number): void {
  warp(x, z, 0.7, 0.7);
  const across = warpedX * 0.83 + warpedZ * 0.56;
  const dune = Math.pow(1 - Math.abs(Math.sin(across * 9)), 1.5);
  warp(x, z, 2.5, 0.12);
  const ripple = Math.sin((warpedX * 0.6 + warpedZ * 0.8) * 70) * 0.5 + 0.5;
  const open = smoothstep(0.02, 0.35, typeEdge);
  const scree = smoothstep(0.25, 0.7, fbm(x * 48, z * 48, 3)) * (1 - smoothstep(0, 0.3, typeEdge));
  out.height = (dune * 0.04 + ripple * 0.003) * open + scree * 0.004;
  out.shade = 0.82 + dune * 0.26 * open + ripple * 0.05 - scree * 0.25;
}

function fancyRock(out: Surface, x: number, z: number, typeEdge: number): void {
  const cliff = smoothstep(0, 0.06, typeEdge);
  const spineAt = fbm(x * 1.2, z * 1.2, 2) * 0.15 + 0.28;
  const range =
    Math.max(
      1 - smoothstep(0, 0.45, Math.abs(typeEdge - spineAt)),
      smoothstep(0.5, 0.9, typeEdge) * smoothstep(-0.2, 0.3, fbm(x * 0.9 + 7, z * 0.9 + 1, 2))
    ) * smoothstep(0.02, 0.1, typeEdge);
  warp(x, z, 1.5, 0.2);
  const crest = Math.max(1 - Math.abs(fbm(warpedX * 3.2, warpedZ * 3.2, 5)), 0);
  warp(x, z, 4, 0.05);
  const spurs = Math.max(1 - Math.abs(fbm(warpedX * 9, warpedZ * 9, 3)), 0);
  const peaks = Math.pow(range, 1.3) * (Math.pow(crest, 2.5) * 0.75 + Math.pow(spurs, 3) * 0.25);
  const rough = fbm(x * 30, z * 30, 2);
  out.height = cliff * 0.025 + peaks * 0.14 + rough * 0.002;
  out.shade = 0.66 + peaks * 0.35 + rough * 0.05 - (1 - cliff) * 0.15;
}

function fancyCity(out: Surface, x: number, z: number, territoryEdge: number): void {
  const bevel = smoothstep(0, 0.06, territoryEdge);
  const wall = smoothstep(0.04, 0.08, territoryEdge) * (1 - smoothstep(0.27, 0.33, territoryEdge));
  const inside = smoothstep(0.27, 0.32, territoryEdge);
  /* townLots */
  const quarter = cellNoise(Math.floor(x * 2.5), Math.floor(z * 2.5)) * 1.4 - 0.7;
  warp(x, z, 3, 0.03);
  const cos = Math.cos(quarter);
  const sin = Math.sin(quarter);
  const streetsX = (warpedX * cos - warpedZ * sin) * 9;
  const streetsZ = (warpedX * sin + warpedZ * cos) * 9;
  const lotX = Math.floor(streetsX);
  const lotZ = Math.floor(streetsZ);
  const withinX = streetsX - lotX;
  const withinZ = streetsZ - lotZ;
  const splitX = cellNoise(lotX, lotZ) * 0.4 + 0.3;
  const east = step(splitX, withinX);
  const splitZ = cellNoise(lotX + east * 17, lotZ + 3) * 0.4 + 0.3;
  const north = step(splitZ, withinZ);
  const left = splitX * east;
  const right = mix(splitX, 1, east);
  const bottom = splitZ * north;
  const top = mix(splitZ, 1, north);
  const fromLane = Math.min(Math.min(withinX - left, right - withinX), Math.min(withinZ - bottom, top - withinZ));
  const plot = cellNoise(lotX + east * 17, lotZ + north * 29 + 5);
  const centreX = (left + right) * 0.5;
  const centreZ = (bottom + top) * 0.5;
  const reach = Math.min(right - left, top - bottom) * 0.4;
  /* the city */
  const avenue = 1 - smoothstep(0.012, 0.03, Math.abs(fbm(x * 1.6 + 2, z * 1.6 + 5, 2)));
  const ground = (1 - avenue) * inside;
  const house = smoothstep(0.08, 0.1, fromLane) * step(0.08, plot) * ground;
  const storeys = plot * 0.016 + 0.008;
  const parapet = smoothstep(0.1, 0.11, fromLane) - smoothstep(0.13, 0.14, fromLane);
  const courtyard = step(0.55, plot) * step(plot, 0.75) * smoothstep(0.2, 0.22, fromLane);
  const fromCentre = Math.hypot(withinX - centreX, withinZ - centreZ) / reach;
  const dome = step(0.92, plot) * Math.sqrt(1 - Math.min(fromCentre * fromCentre, 1));
  const city = house * (storeys + parapet * 0.003 - courtyard * storeys * 0.8) + dome * 0.02 * ground;
  out.height = bevel * 0.012 + wall * 0.01 + city;
  out.shade =
    0.62 + bevel * 0.12 + wall * 0.18 + (house * (plot * 0.16 + 0.1) - courtyard * house * 0.1 - inside * 0.14);
}

function fancyIce(out: Surface, x: number, z: number, territoryEdge: number): void {
  warp(x, z, 2, 0.1);
  const ice = smoothstep(0, 0.07, worleyEdge(warpedX * 10, warpedZ * 10, 1));
  const sunk = smoothstep(0, 0.3, territoryEdge);
  out.shade = 0.84 + ice * 0.16;
  out.height = ice * 0.003 - sunk * 0.012;
}

function treachery(out: Surface, type: TypeIndex, x: number, z: number, typeEdge: number): void {
  if (type === 0 || type === 3) {
    const lumps = Math.abs(fbm(x * 3.6, z * 3.6, 1)) * 2;
    out.shade = type === 0 ? 0.9 + lumps * 0.22 : 0.95 + lumps * 0.08;
    out.height = type === 0 ? lumps * 0.03 : lumps * 0.008;
    return;
  }
  const crag = fbm(x * 1.4, z * 1.4, 6) + fbm(x * 7, z * 7, 4) * 0.3;
  const settle = smoothstep(0, 0.1, typeEdge);
  out.shade = type === 1 ? 0.95 + crag * 0.3 : 0.95 + crag * 0.15;
  out.height = type === 1 ? crag * 0.1 * settle : crag * 0.05 * settle;
}

/**
 * One skin's surface for one terrain type at one point, into `out`.
 * The GPU works out all four types and keeps the one painted there; only that one is computed here, which gives the same value.
 * With `shade` false a skin may skip work only its brightness needs.
 */
export function skinSurface(
  out: Surface,
  skin: Skin,
  type: TypeIndex,
  x: number,
  z: number,
  typeEdge: number,
  territoryEdge: number,
  shade: boolean
): void {
  if (skin === 'gf9') {
    gf9(out, type, x, z, territoryEdge, shade);
  } else if (skin === 'treachery') {
    treachery(out, type, x, z, typeEdge);
  } else if (type === 0) {
    fancySand(out, x, z, typeEdge);
  } else if (type === 1) {
    fancyRock(out, x, z, typeEdge);
  } else if (type === 2) {
    fancyCity(out, x, z, territoryEdge);
  } else {
    fancyIce(out, x, z, territoryEdge);
  }
}
