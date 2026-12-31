import { CENTER, RADIUS } from '../../../src/shared/boards/boardFrame';
import { contains } from '../../../src/shared/boards/contains';
import type { Face, Mark, Pieces } from './terrain';
import { vector } from './vector';

type Edge = { a: Mark; b: Mark; normal?: Mark };
type Center = { x: number; z: number };

/* The web table's 3.98-unit map radius spans 242.5 drawing units on the 30-inch board. */
const radius = (30 * RADIUS) / (2 * CENTER[0]);
const rimWidth = (0.032 * radius) / 3.98;
const rimGap = (0.004 * radius) / 3.98;

function corner(point: Mark, normal: Mark, other: Mark | undefined, offset: number): Mark {
  let [x, z] = normal;
  if (other) {
    x += other[0];
    z += other[1];
    /* Limit the miter to four line widths at a sharp bend. */
    const length = Math.sqrt(x * x + z * z);
    if (length > 0) {
      offset /= length * Math.max(0.25, length / 2);
    }
  }
  return [point[0] + x * offset, point[1] + z * offset];
}

function ringEdges(tile: Center, rings: Mark[][], ring: Mark[]) {
  function onRim(x: number, z: number) {
    return (tile.x + x) ** 2 + (tile.z + z) ** 2 > (radius * 0.998) ** 2;
  }
  const edges: Edge[] = [];
  let first = 0;
  let offset = 0;
  function addEdge(a: Mark, b: Mark) {
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const length = Math.sqrt(dx * dx + dz * dz);
    if (!(length > 0)) {
      return;
    }
    const edge: Edge = { a, b };
    edges.push(edge);
    const x = a[0] + dx / 2;
    const z = a[1] + dz / 2;
    if (onRim(...a) && onRim(...b) && onRim(x, z)) {
      first = edges.length;
      return;
    }
    const nx = -dz / length;
    const nz = dx / length;
    edge.normal = [nx, nz];
    /* Probe the first side. Holes and reversed paths point the other way. */
    if (offset === 0) {
      const inward = contains(rings, [x + nx * 0.00006, z + nz * 0.00006]);
      offset = (inward ? -1 : 1) * (rimGap + rimWidth / 2);
    }
  }
  let previous = ring.at(-1)!;
  for (const b of ring) {
    addEdge(previous, b);
    previous = b;
  }
  return { edges, first, offset };
}

function appendRing(paths: Mark[][], edges: Edge[], first: number, offset: number) {
  let path: Mark[] = [];
  const count = edges.length;
  for (let i = first; i < first + count; i++) {
    const edge = edges[i % count];
    if (edge.normal) {
      if (path.length === 0) {
        paths.push(path);
      }
      path.push(corner(edge.a, edge.normal, edges[(i + count - 1) % count].normal, offset));
      if (!edges[(i + 1) % count].normal) {
        path.push(corner(edge.b, edge.normal, undefined, offset));
        path = [];
      }
    }
  }
  if (path.length > 0) {
    path.push(path[0]);
  }
}

/* TTS draws the battle outline as a single vector stroke outside the territory. */
export function battleRim(tile: Center, rings: Mark[][]) {
  const paths: Mark[][] = [];
  for (const ring of rings) {
    const { edges, first, offset } = ringEdges(tile, rings, ring);
    appendRing(paths, edges, first, offset);
  }
  return paths;
}

function fullHex(hex: string) {
  if (hex.length !== 4) {
    return hex;
  }
  let expanded = '';
  for (const c of hex) {
    expanded += '0123456789abcdefABCDEF'.includes(c) ? c + c : c;
  }
  return expanded;
}

function strokePoints(path: Mark[], height: number) {
  const points: VectorTuple[] = [];
  let prev: Mark | undefined;
  for (const p of path) {
    if (prev?.[0] !== p[0] || prev?.[1] !== p[1]) {
      points.push(vector(p[0], height, p[1]));
      prev = p;
    }
  }
  return points;
}

function stroke(
  lines: VectorLineParameter[],
  paths: Mark[][],
  color: ColorInput,
  thickness: number,
  height: number,
  separate = false
) {
  if (thickness <= 0) {
    return;
  }
  for (const path of paths) {
    const points = strokePoints(path, height);
    if (separate) {
      /* TTS stretches a wide stroke at a miter. Round-ended segments keep the band inside the outline. */
      for (let i = 1; i < points.length; i++) {
        lines.push({ points: [points[i - 1], points[i]], color, thickness });
      }
    } else if (points.length > 1) {
      lines.push({ points, color, thickness });
    }
  }
}

export function createBoundaries(pieces: Pieces) {
  const battleRed = pieces.tint('#C92A2A');
  return (object: GObject, face: Face, guide?: ColorInput, rim?: Mark[][]) => {
    const lines: VectorLineParameter[] = [];
    /* Heights are local to the mesh, whose top is at 0.05. */
    if (face.band) {
      stroke(lines, face.band.tracks, pieces.tint(fullHex(face.band.color)), 0.34, 0.053, true);
    }
    if (face.inset) {
      stroke(lines, face.inset.tracks, pieces.tint(fullHex(face.inset.color)), face.inset.width, 0.056);
    }
    if (guide) {
      /* Even the edge shared with Polar Sink must clear its taller mesh. */
      stroke(lines, face.boundaries, pieces.tint('#150A04'), 0.205, 0.08);
      stroke(lines, face.boundaries, guide, 0.132, 0.083);
    } else {
      /* Keep the black border above sector dashes on the lowest sand tiles. */
      const center = face.landing ?? object.getPosition();
      const height = Math.max(0.059, pieces.board.sector + 0.002 - center.y);
      stroke(lines, face.boundaries, pieces.tint('#150A04'), face.width, height);
    }
    if (rim) {
      stroke(lines, rim, battleRed, rimWidth, 0.083);
    }
    object.setVectorLines(lines);
  };
}
