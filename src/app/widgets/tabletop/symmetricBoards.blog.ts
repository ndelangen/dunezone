import { CENTER, RADIUS, contains, derive, defaults } from '@shared/boards/geometry';
import type { Board, Face } from '@shared/boards/geometry';
import type { BoardCapture } from '@shared/play/capture';

type P = [number, number];
const r2 = (p: P): P => [+p[0].toFixed(2), +p[1].toFixed(2)];
const polar = (r: number, deg: number): P => {
  const a = ((deg - 90) * Math.PI) / 180;
  return r2([CENTER[0] + r * Math.cos(a), CENTER[1] + r * Math.sin(a)]);
};
const angleOf = (p: P) => (Math.atan2(p[1] - CENTER[1], p[0] - CENTER[0]) * 180) / Math.PI;

/** Arcs along the rim between the given rim nodes, in angle order. */
function rim(ids: string[], nodes: Board['nodes'], edges: Board['edges']) {
  const sorted = [...ids].sort((a, b) => angleOf(nodes[a] as P) - angleOf(nodes[b] as P));
  sorted.forEach((id, i) => {
    const next = sorted[(i + 1) % sorted.length];
    edges.push({ id: `rim-${i}`, a: id, b: next, kind: 'arc', arc: [RADIUS, RADIUS, 0, 0, 1] });
  });
}
const line = (edges: Board['edges'], id: string, a: string, b: string) => edges.push({ id, a, b, kind: 'line' });

function capture(board: Board, slug: string, name: string, type: (face: Face, i: number) => [string, Board['properties'][string]['type']]): BoardCapture {
  const result = derive(board);
  if (result.dangles || result.unrecoveredSegments) {
    throw new Error(`The ${name} board has loose or incomplete borders`);
  }
  board.properties = Object.fromEntries(result.faces.map((face, i) => {
    const [n, t] = type(face, i);
    return [face.key, defaults(n, t)];
  }));
  return { asset: { id: slug, slug, name }, definition: board };
}

/** A point of one sixth of the hexagon board: its radius, and its degrees clockwise from that sixth's axis. */
type Q = [number, number];
/** The whole board turns as it goes outward, and faster beyond the wall, so the ridges sweep like a storm's arms. */
const swirl = (r: number) => Math.max(0, r - 40) * 0.1 + Math.max(0, r - 135) * 0.1;
const swirled = ([r, deg]: Q, k: number): P => polar(r, deg + swirl(r) + 60 * k);

/** One kind of territory of the hexagon board: a point inside it in each sixth, and its six names clockwise from the top. */
const HEX_TERRITORIES: { at: Q; type: Board['properties'][string]['type']; names: string[] }[] = [
  { at: [65, 0], type: 'sand', names: ['Whisper Sink', 'Dew Sink', 'Shadow Sink', 'Amber Sink', 'Echo Sink', 'Silent Sink'] },
  { at: [116, 0], type: 'stronghold', names: ['Ahmar Gate', 'Qamar Gate', 'Nujum Gate', 'Rimal Gate', 'Sahra Gate', 'Zafir Gate'] },
  { at: [112, 30], type: 'rock', names: ['Dawn Rampart', 'Noon Rampart', 'Dusk Rampart', 'Ash Rampart', 'Glass Rampart', 'Salt Rampart'] },
  { at: [170, 31], type: 'rock', names: ['Hawk Ridge', 'Storm Ridge', 'Ember Ridge', 'Mirage Ridge', 'Sandrider Ridge', 'Maker Ridge'] },
  { at: [170, 0], type: 'sand', names: ['Cinnamon Erg', 'Saffron Erg', 'Ochre Erg', 'Umber Erg', 'Sienna Erg', 'Russet Erg'] },
  { at: [227, 17], type: 'sand', names: ['Harvester Flats', 'Carryall Flats', 'Crawler Flats', 'Thopter Flats', 'Thumper Flats', 'Stilltent Flats'] },
  { at: [227, -16], type: 'sand', names: ['Far Reach', 'Lost Reach', 'Dry Reach', 'Wind Reach', 'Bone Reach', 'Star Reach'] },
  { at: [228, 1], type: 'rock', names: ['Kite Rock', 'Jackal Rock', 'Scorpion Rock', 'Vulture Rock', 'Lizard Rock', 'Mouse Rock'] },
];

/**
 * A board with six-way symmetry, drawn as one sixth and turned five times.
 * Around the pole lie six sinks, ringed by a wall of rock whose six gates are the strongholds.
 * From the wall six ridges sweep out to the rim, and between them lie six great ergs, each closed at the rim by a rock and two stretches of sand.
 */
export function hexBoard(): BoardCapture {
  const nodes: Board['nodes'] = {};
  const edges: Board['edges'] = [];
  const ids = new Map<string, string>();
  const rimIds: string[] = [];
  /* Curves that meet share a point, so the same place always gets the same node. */
  const node = (q: Q, k: number) => {
    const p = swirled(q, k);
    const key = p.join(',');
    let id = ids.get(key);
    if (!id) {
      id = `n${ids.size}`;
      ids.set(key, id);
      nodes[id] = p;
      if (q[0] >= RADIUS) rimIds.push(id);
    }
    return id;
  };
  /* A smooth curve through the nodes, as one cubic per span. */
  const through = (name: string, path: string[], closed: boolean) => {
    const m = path.length;
    const at = (i: number) => nodes[path[closed ? (i + m) % m : Math.max(0, Math.min(m - 1, i))]];
    for (let i = 0; i < (closed ? m : m - 1); i++) {
      const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      edges.push({
        id: `${name}-${i}`,
        a: path[i],
        b: path[(i + 1) % m],
        kind: 'cubic',
        c1: r2([p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]),
        c2: r2([p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]),
      });
    }
  };
  /* The same curve in each sixth. An angle past 30 reaches into the next sixth. */
  const curve = (name: string, qs: Q[]) => {
    for (let k = 0; k < 6; k++) {
      through(`${name}${k}`, qs.map((q) => node(q, k)), false);
    }
  };
  const R = RADIUS;
  /* The pole is one closed curve: a soft six-pointed star. */
  through('pole', [0, 1, 2, 3, 4, 5].flatMap((k) => [node([39, 0], k), node([32, 30], k)]), true);
  curve('spoke', [[32, 30], [52, 27], [72, 32], [91, 30.5]]);
  /* The gate: a length of the wall, a little thicker than the rock on each side of it. */
  curve('gate-in', [[94, -11], [92, 0], [94, 11]]);
  curve('gate-out', [[139, -10.5], [141, 0], [139, 10.5]]);
  curve('gate-a', [[94, 11], [116, 12.8], [139, 10.5]]);
  curve('gate-b', [[94, -11], [116, -12.8], [139, -10.5]]);
  /* The wall between two gates, and the line where the ridge leaves it. */
  curve('wall-in', [[94, 11], [98, 17], [96, 24], [91, 30.5], [96, 38], [98, 44], [94, 49]]);
  curve('wall-out-a', [[139, 10.5], [135, 16], [136, 22]]);
  curve('wall-foot', [[136, 22], [128, 30], [136, 40]]);
  curve('wall-out-b', [[136, 40], [135, 45], [139, 49.5]]);
  curve('ridge-a', [[136, 22], [152, 25.5], [172, 27], [195, 26.5], [207, 25.8], [229, 24.5], [R, 23.5]]);
  curve('ridge-b', [[136, 40], [152, 37], [172, 35.5], [195, 35.5], [207, 35.8], [229, 37], [R, 38.5]]);
  /* The erg's outer border runs from ridge to ridge, and the rock on the rim stands on its middle. */
  curve('belt', [[207, -24.2], [199, -15], [199, -5], [198, 1], [200, 7], [199, 17], [207, 25.8]]);
  curve('rock-a', [[199, -5], [222, -7.5], [R, -7]]);
  curve('rock-b', [[200, 7], [223, 9], [R, 8.5]]);
  rim(rimIds, nodes, edges);
  const board: Board = { nodes, edges, properties: {} };
  return capture(board, 'hexagon', 'Hexagon', (face) => {
    if (contains(face.rings, CENTER as P)) return ['Eye of the Storm', 'polar'];
    for (const kind of HEX_TERRITORIES) {
      for (let k = 0; k < 6; k++) {
        if (contains(face.rings, swirled(kind.at, k))) return [kind.names[k], kind.type];
      }
    }
    throw new Error(`The hexagon board has an unnamed territory at ${face.center}`);
  });
}

/** A board that is simply a grid of squares, cut by the rim. */
export function gridBoard(): BoardCapture {
  const S = 54;
  const offsets = [-3.5, -2.5, -1.5, -0.5, 0.5, 1.5, 2.5, 3.5].map((k) => k * S);
  const nodes: Board['nodes'] = {};
  const edges: Board['edges'] = [];
  const rimIds: string[] = [];
  const key = (i: number, j: number) => `g${i}_${j}`;
  /* Every crossing inside the circle is a node; every line runs between crossings and ends on the rim. */
  offsets.forEach((x, i) => offsets.forEach((y, j) => {
    if (Math.hypot(x, y) < RADIUS - 2) nodes[key(i, j)] = r2([CENTER[0] + x, CENTER[1] + y]);
  }));
  offsets.forEach((o, i) => {
    const h = Math.sqrt(RADIUS * RADIUS - o * o);
    for (const [axis, dir] of [['v', -1], ['v', 1], ['h', -1], ['h', 1]] as const) {
      const id = `${axis}${i}${dir < 0 ? 'a' : 'b'}`;
      nodes[id] = r2(axis === 'v' ? [CENTER[0] + o, CENTER[1] + dir * h] : [CENTER[0] + dir * h, CENTER[1] + o]);
      rimIds.push(id);
    }
    /* The crossings along this vertical line, then this horizontal one, in order. */
    for (const axis of ['v', 'h'] as const) {
      const chain = offsets.map((_, j) => (axis === 'v' ? key(i, j) : key(j, i))).filter((id) => nodes[id]);
      const ids = [`${axis}${i}a`, ...chain, `${axis}${i}b`];
      ids.slice(1).forEach((id, n) => line(edges, `${axis}${i}-${n}`, ids[n], id));
    }
  });
  rim(rimIds, nodes, edges);
  const board: Board = { nodes, edges, properties: {} };
  const STRONG = new Set(['1,-2', '-2,-1', '2,1', '-1,2', '0,0']);
  return capture(board, 'grid', 'Grid', (face, i) => {
    const cx = Math.round((face.center[0] - CENTER[0]) / S);
    const cy = Math.round((face.center[1] - CENTER[1]) / S);
    const at = `${cx},${cy}`;
    if (at === '0,0') return ['Centre', 'polar'];
    if (STRONG.has(at) && face.area > 2500) return [`Square ${i + 1}`, 'stronghold'];
    return [`Square ${i + 1}`, (cx + cy) % 2 === 0 && face.area > 1500 ? 'rock' : 'sand'];
  });
}

type Terrain = Board['properties'][string]['type'];
/** The orbits of the deep space board, from the star's edge out to the rim. */
const ORBITS = [34, 80, 124, 166, 204, RADIUS];
/** A world of the deep space board: the orbit it rides (an index into ORBITS), its degrees clockwise from the top, and its radius. */
const WORLDS: { name: string; orbit: number; deg: number; r: number }[] = [
  { name: 'Ember', orbit: 1, deg: 40, r: 24 },
  { name: 'Thalassa', orbit: 2, deg: 160, r: 26 },
  { name: 'Ochre', orbit: 2, deg: 335, r: 26 },
  { name: 'Aurelia', orbit: 3, deg: 265, r: 27 },
  { name: 'Glacia', orbit: 4, deg: 95, r: 24 },
  { name: 'Meridian Station', orbit: 4, deg: 180, r: 24 },
];
/**
 * The bands between two orbits. A band is cut into territories by its borders, clockwise from the top:
 * a number is the degrees at which a border leaves the inner orbit, and a world's name is a border that ends on that world.
 * Each border comes with the territory that follows it. A border sweeps `sweep` degrees clockwise on its way out.
 */
const BANDS: { sweep: number; cuts: [number | string, string, Terrain][] }[] = [
  {
    sweep: 10,
    cuts: [['Ember', 'Perihelion', 'sand'], [132, 'Corona Shallows', 'sand'], [218, 'Flare Reach', 'sand'], [303, 'Furnace Drift', 'sand']],
  },
  {
    sweep: 6,
    cuts: [
      ['Ember', 'Ironfall', 'rock'], [85, 'The Grindstones', 'rock'], [121, 'Lantern Gap', 'sand'], ['Thalassa', 'Tidewater Passage', 'sand'],
      [205, 'Shepherd Rocks', 'rock'], [246, 'Tumbledown', 'rock'], [285, 'Cinder Shoals', 'rock'], ['Ochre', 'Kepler Gap', 'sand'],
    ],
  },
  {
    sweep: 5,
    cuts: [
      [15, 'Sea of Lanterns', 'sand'], [62, 'Halcyon Drift', 'sand'], [110, 'Mare Serene', 'sand'], ['Thalassa', "Pilgrim's Road", 'sand'],
      [195, 'Gossamer Veil', 'sand'], [230, 'Amber Nebula', 'sand'], ['Aurelia', "Giant's Wake", 'sand'], [302, 'Rose Nebula', 'sand'],
      ['Ochre', 'Dustlight', 'sand'],
    ],
  },
  {
    sweep: 4,
    cuts: [
      [36, 'Frostline Reef', 'rock'], ['Glacia', 'Icefall Gap', 'sand'], [137, 'Hollow Moons', 'rock'], ['Meridian Station', "Wreckers' Reef", 'rock'],
      [218, 'Trojan Gap', 'sand'], ['Aurelia', 'Broken Crown', 'rock'], [290, 'Scatterstone', 'rock'], [321, "Smugglers' Run", 'sand'],
      [355, 'The Shards', 'rock'],
    ],
  },
  {
    sweep: 3,
    cuts: [
      [15, 'Heliopause', 'sand'], [58, 'Farfall', 'sand'], ['Glacia', 'Comet Road', 'sand'], [118, 'Oort Shoals', 'rock'],
      [160, 'Long Night', 'sand'], ['Meridian Station', "Wanderers' Rest", 'sand'], [200, 'The Silence', 'sand'], [243, 'Voyager Deep', 'sand'],
      [280, 'Rogue Moons', 'rock'], [310, 'Starless Reach', 'sand'], [342, 'Termination Shock', 'sand'],
    ],
  },
];

/**
 * A board made for space: a star system seen from above.
 * The star is the pole. Around it run four orbits, and the bands between them are cut into territories by borders that sweep the way the worlds turn.
 * Six worlds are the strongholds, each a disc riding its orbit where two borders meet it. The second and fourth bands are asteroid belts, broken by gaps of open space.
 */
export function spaceBoard(): BoardCapture {
  const nodes: Board['nodes'] = {};
  const edges: Board['edges'] = [];
  const ids = new Map<string, string>();
  const node = (p: P) => {
    const key = p.join(',');
    let id = ids.get(key);
    if (!id) {
      id = `n${ids.size}`;
      ids.set(key, id);
      nodes[id] = p;
    }
    return id;
  };
  const turn = (deg: number) => ((deg % 360) + 360) % 360;
  /* What stands on each orbit: the ends of borders, and the two points where a world's disc crosses it. `skip` marks a point after which the orbit runs under a world. */
  const stops: { deg: number; id: string; skip?: boolean }[][] = ORBITS.map(() => []);
  const seeds: { at: P; name: string; type: Terrain }[] = [];
  const world = (name: string) => WORLDS.find((w) => w.name === name)!;
  for (const w of WORLDS) {
    const R = ORBITS[w.orbit];
    const half = (2 * Math.asin(w.r / (2 * R)) * 180) / Math.PI;
    const centre = polar(R, w.deg);
    const on = [polar(R, w.deg - half), polar(R + w.r, w.deg), polar(R, w.deg + half), polar(R - w.r, w.deg)].map(node);
    stops[w.orbit].push({ deg: turn(w.deg - half), id: on[0], skip: true }, { deg: turn(w.deg + half), id: on[2] });
    /* The disc is four arcs: clockwise from where the orbit enters it, over its far side, and back along its near side. */
    on.forEach((id, i) => edges.push({ id: `world-${w.name}-${i}`, a: id, b: on[(i + 1) % 4], kind: 'arc', arc: [w.r, w.r, 0, 0, 1] }));
    seeds.push({ at: centre, name: w.name, type: 'stronghold' });
  }
  BANDS.forEach((band, i) => {
    const [r0, r1] = [ORBITS[i], ORBITS[i + 1]];
    const from = (cut: number | string) => (typeof cut === 'number' ? cut : world(cut).deg);
    band.cuts.forEach(([cut, name, type], n) => {
      if (typeof cut === 'number') {
        const [a, b] = [node(polar(r0, cut)), node(polar(r1, cut + band.sweep))];
        stops[i].push({ deg: turn(cut), id: a });
        stops[i + 1].push({ deg: turn(cut + band.sweep), id: b });
        /* The border leaves one orbit and meets the next square on, so it bends twice on the way. */
        const reach = (r1 - r0) * 0.5;
        edges.push({ id: `cut-${i}-${n}`, a, b, kind: 'cubic', c1: polar(r0 + reach, cut), c2: polar(r1 - reach, cut + band.sweep) });
      } else {
        const w = world(cut);
        const R = ORBITS[w.orbit];
        /* A world on the band's outer orbit is met from below, and one on its inner orbit from above. */
        const [ra, rb, orbit] = w.orbit === i + 1 ? [r0, R - w.r, i] : [R + w.r, r1, i + 1];
        const [a, b] = [node(polar(ra, w.deg)), node(polar(rb, w.deg))];
        stops[orbit].push({ deg: turn(w.deg), id: orbit === i ? a : b });
        line(edges, `cut-${i}-${n}`, a, b);
      }
      /* A point inside the territory: halfway between its two borders, halfway out. */
      const next = band.cuts[(n + 1) % band.cuts.length][0];
      const span = turn(from(next) - from(cut));
      seeds.push({ at: polar((r0 + r1) / 2, from(cut) + span / 2 + band.sweep / 2), name, type });
    });
  });
  stops.forEach((list, k) => {
    list.sort((a, b) => a.deg - b.deg);
    if (k === ORBITS.length - 1) return rim(list.map((s) => s.id), nodes, edges);
    list.forEach((s, n) => {
      const next = list[(n + 1) % list.length];
      if (s.skip) return;
      const large = turn(next.deg - s.deg) > 180 ? 1 : 0;
      edges.push({ id: `orbit-${k}-${n}`, a: s.id, b: next.id, kind: 'arc', arc: [ORBITS[k], ORBITS[k], 0, large, 1] });
    });
  });
  const board: Board = { nodes, edges, properties: {} };
  return capture(board, 'deep-space', 'Deep space', (face) => {
    if (contains(face.rings, CENTER as P)) return ['Helios', 'polar'];
    const seed = seeds.find((s) => contains(face.rings, s.at));
    if (!seed) throw new Error(`The deep space board has an unnamed territory at ${face.center}`);
    return [seed.name, seed.type];
  });
}
