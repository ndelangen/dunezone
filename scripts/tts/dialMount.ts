import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { ShapeUtils, Vector2 } from 'three';

type Loop = Vector2[];
type Section = readonly [radius: number, height: number];

const pitch = 1.46;
const floor = 0.05;
const face = 0.073;
const brass = 0.081;

/**
 * Two semicircles joined by the straight sides of the plate.
 * A single socket has no straight sides and needs only one vertex at each join.
 */
function capsule(radius: number, reach: number, steps: number, z = 0) {
  const points: Loop = [];
  for (const sign of [1, -1]) {
    for (let i = 0; i < steps + (reach ? 1 : 0); i++) {
      const a = Math.PI * (i / steps - 0.5);
      points.push(new Vector2(sign * radius * Math.sin(a), z + sign * (reach + radius * Math.cos(a))));
    }
  }
  return points;
}

/* Major marks extend farther across the brass ring at each third tick. */
function ticks(z: number) {
  return Array.from({ length: 24 }, (_, i) => {
    const angle = (i * Math.PI) / 12;
    const s = Math.sin(angle),
      c = Math.cos(angle);
    const point = (r: number, w: number) => new Vector2(s * r + c * w, z + c * r - s * w);
    const major = i % 3 === 0;
    const w = major ? 0.012 : 0.007;
    const end = major ? 0.648 : 0.615;
    return (inset: number) => [
      point(end - inset, -w + inset),
      point(end - inset, w - inset),
      point(0.578 + inset, w - inset),
      point(0.578 + inset, -w + inset),
    ];
  });
}

function mountMesh() {
  const vertices: string[] = [];
  const faces: string[] = [];

  function ring(points: Loop, y: number) {
    const start = vertices.length + 1;
    for (const p of points) {
      vertices.push(`v ${p.x.toFixed(6)} ${y} ${p.y.toFixed(6)}`);
    }
    return start;
  }

  function cap(points: Loop, y: number, holes: Loop[] = [], bottom = false) {
    const start = ring(points, y);
    for (const hole of holes) {
      ring(hole, y);
    }
    for (const [a, b, c] of ShapeUtils.triangulateShape(points, holes)) {
      const [second, third] = bottom ? [b!, c!] : [c!, b!];
      faces.push(`f ${start + a!} ${start + second} ${start + third}`);
    }
  }

  /* Give each change of slope its own normals so the bevels catch the light. */
  function bevel(path: (r: number) => Loop, profile: Section[]) {
    for (let step = 1; step < profile.length; step++) {
      const [r, y] = profile[step - 1]!;
      const [s, h] = profile[step]!;
      const points = path(r);
      const a = ring(points, y);
      const b = ring(path(s), h);
      for (let i = 0; i < points.length; i++) {
        const j = (i + 1) % points.length;
        faces.push(`f ${a + i} ${a + j} ${b + i}`, `f ${a + j} ${b + j} ${b + i}`);
      }
    }
  }

  return { cap, bevel, source: () => [...vertices, ...faces, ''].join('\n') };
}

function socketTrim({ bevel, cap }: ReturnType<typeof mountMesh>, z: number) {
  bevel(
    (r) => capsule(r, 0, 64, z),
    [
      [0.56, face],
      [0.555, brass],
      [0.546, brass],
      [0.54, face],
    ]
  );
  for (const tick of ticks(z)) {
    bevel(tick, [
      [0, face],
      [0.002, brass],
    ]);
    cap(tick(0.002), brass);
  }
}

function plate({ cap, bevel }: ReturnType<typeof mountMesh>, edge: (radius: number) => Loop, centers: number[]) {
  cap(edge(0.738), 0, [], true);
  bevel(edge, [
    [0.738, 0],
    [0.75, 0.012],
    [0.75, 0.041],
    [0.741, 0.057],
    [0.713, face],
  ]);
  cap(
    edge(0.713),
    face,
    centers.map((z) => capsule(0.54, 0, 64, z))
  );
  for (const z of centers) {
    const socket = (r: number) => capsule(r, 0, 64, z);
    bevel(socket, [
      [0.54, face],
      [0.52, 0.061],
      [0.514, floor],
    ]);
    cap(socket(0.514), floor);
  }
}

function mount(count: number, part: 'plate' | 'brass' | 'collider') {
  const reach = ((count - 1) * pitch) / 2;
  const centers = Array.from({ length: count }, (_, i) => i * pitch - reach);
  const edge = (r: number) => capsule(r, reach, part === 'collider' ? 12 : 64);
  const mesh = mountMesh();
  const { cap, bevel } = mesh;
  if (part === 'collider') {
    /* A convex pickup surface ends at the floor of every socket. */
    cap(edge(0.73), 0, [], true);
    bevel(edge, [
      [0.73, 0],
      [0.73, floor],
    ]);
    cap(edge(0.73), floor);
  } else if (part === 'plate') {
    plate(mesh, edge, centers);
  } else {
    bevel(edge, [
      [0.695, face],
      [0.691, brass],
      [0.679, brass],
      [0.675, face],
    ]);
    for (const z of centers) {
      socketTrim(mesh, z);
    }
  }
  return mesh.source();
}

export function dialMounts(directory: string) {
  mkdirSync(directory, { recursive: true });
  for (const count of [1, 2, 3]) {
    const name = join(directory, 'mount-' + count);
    writeFileSync(name + '.obj', mount(count, 'plate'));
    writeFileSync(name + '-brass.obj', mount(count, 'brass'));
    writeFileSync(name + '-collider.obj', mount(count, 'collider'));
  }
  return 9;
}
