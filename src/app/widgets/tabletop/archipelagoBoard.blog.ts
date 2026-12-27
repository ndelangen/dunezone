import { CENTER, RADIUS, derive, defaults } from '@shared/boards/geometry';
import type { Board } from '@shared/boards/geometry';
import type { BoardCapture } from '@shared/play/capture';

type P = [number, number];
const round = (p: P): P => [+p[0].toFixed(2), +p[1].toFixed(2)];
const polar = (r: number, deg: number): P => {
  const a = ((deg - 90) * Math.PI) / 180;
  return round([CENTER[0] + r * Math.cos(a), CENTER[1] + r * Math.sin(a)]);
};

/* A closed island outline through points around (cx, cy), drawn as smooth cubic curves (Catmull-Rom). */
function island(id: string, c: P, radii: number[], turn: number, nodes: Board['nodes'], edges: Board['edges']) {
  const pts = radii.map((r, i) => {
    const a = turn + (i / radii.length) * Math.PI * 2;
    return round([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]);
  });
  pts.forEach((p, i) => (nodes[`${id}-${i}`] = p));
  for (let i = 0; i < pts.length; i++) {
    const p0 = pts[(i - 1 + pts.length) % pts.length], p1 = pts[i], p2 = pts[(i + 1) % pts.length], p3 = pts[(i + 2) % pts.length];
    const c1 = round([p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]);
    const c2 = round([p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]);
    edges.push({ id: `${id}-e${i}`, a: `${id}-${i}`, b: `${id}-${(i + 1) % pts.length}`, kind: 'cubic', c1, c2 });
  }
}

/** An archipelago: six curving sea lanes round a frozen pole, islands of every size, and three harbour islets. */
export function archipelagoBoard(): BoardCapture {
  const R0 = 40;
  const LANES = [8, 62, 118, 176, 236, 300];
  const nodes: Board['nodes'] = {};
  const edges: Board['edges'] = [];
  LANES.forEach((deg, i) => {
    const next = LANES[(i + 1) % LANES.length];
    nodes[`r${i}`] = polar(RADIUS, deg + 14);
    nodes[`p${i}`] = polar(R0, deg);
    edges.push({ id: `rim-${i}`, a: `r${i}`, b: `r${(i + 1) % LANES.length}`, kind: 'arc', arc: [RADIUS, RADIUS, 0, 0, 1] });
    edges.push({ id: `pole-${i}`, a: `p${i}`, b: `p${(i + 1) % LANES.length}`, kind: 'arc', arc: [R0, R0, 0, 0, 1] });
    edges.push({ id: `lane-${i}`, a: `p${i}`, b: `r${i}`, kind: 'cubic', c1: polar(110, deg - 6), c2: polar(180, deg + 20) });
    void next;
  });
  /* [lane centre angle, distance from the centre, outline radii, turn] */
  const ISLANDS: [number, number, number[], number][] = [
    [36, 140, [44, 30, 38, 52, 26, 40, 34], 0.3],
    [92, 120, [26, 34, 22, 30, 24], 1.1],
    [148, 150, [50, 36, 58, 40, 46, 30, 44], 2.0],
    [208, 115, [30, 22, 36, 28, 20, 26], 0.7],
    [270, 150, [56, 42, 34, 50, 60, 38, 46, 32], 1.6],
    [330, 128, [34, 26, 40, 22, 30], 2.4],
  ];
  ISLANDS.forEach(([deg, dist, radii, turn], i) => island(`isle${i}`, polar(dist, deg), radii, turn, nodes, edges));
  const HARBOURS: [number, number, number[]][] = [
    [98, 205, [12, 10, 13, 9, 11]],
    [210, 200, [11, 13, 10, 12]],
    [335, 210, [13, 10, 12, 11, 9]],
  ];
  HARBOURS.forEach(([deg, dist, radii], i) => island(`har${i}`, polar(dist, deg), radii, 0.5, nodes, edges));
  const board: Board = { nodes, edges, properties: {} };
  const faces = derive(board).faces;
  const ISLE = ['Ilse', 'Kord', 'Marrow', 'Vessa', 'Tarn', 'Oyl'];
  const HARBOUR = ['Saltmouth', 'Kelpgate', 'Brine Hollow'];
  const SEA = ['Eastern Reach', 'Sound of Kord', 'Marrow Deep', 'Southern Shoals', 'Tarn Channel', 'Oyl Straits'];
  let sea = 0;
  let isle = 0;
  let harbour = 0;
  board.properties = Object.fromEntries(
    faces.map((face) => {
      const d = Math.hypot(face.center[0] - CENTER[0], face.center[1] - CENTER[1]);
      if (d < R0 - 5) return [face.key, defaults('The Frozen Pole', 'polar')];
      if (face.area < 900) return [face.key, defaults(HARBOUR[harbour++ % 3], 'stronghold')];
      if (face.area < 14000) return [face.key, defaults(`${ISLE[isle++ % 6]} Isle`, 'rock')];
      return [face.key, defaults(SEA[sea++ % 6], 'sand')];
    })
  );
  return { asset: { id: 'archipelago', slug: 'archipelago', name: 'Archipelago' }, definition: board };
}
