import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

type Ring = readonly [radius: number, height: number, flute?: number];

/**
 * The vector exporter uses the corner of a 100 × 100 canvas.
 * A container needs its pivot at the centre of its collider, including through the hole in the spice symbol.
 * Keep the original triangles, winding and UVs.
 */
export function caseSymbol(obj: string, depth: number) {
  const vertices = [...obj.matchAll(/^v (\S+) (\S+) (\S+)$/gm)];
  const bounds = (axis: number) => {
    const values = vertices.map((v) => Number(v[axis]));
    const low = Math.min(...values);
    const high = Math.max(...values);
    return { centre: (low + high) / 2, span: high - low };
  };
  const x = bounds(1);
  const z = bounds(3);
  const radius = Math.max(x.span, z.span) / 2;
  const trim = (n: number) => Number(n.toFixed(6));
  return obj.replace(
    /^v (\S+) (\S+) (\S+)$/gm,
    (_, a, b, c) =>
      `v ${trim((Number(a) - x.centre) / radius)} ${trim(Number(b) / depth - 0.5)} ${trim((Number(c) - z.centre) / radius)}`
  );
}

type Projection = { u: number; v: number; scale: number };
type CaseMesh = { vertices: string[]; uv: string[]; segments: number };

function appendRing({ vertices, uv, segments }: CaseMesh, [radius, height, flute = 0]: Ring, print: Projection) {
  const first = vertices.length + 1;
  const count = radius ? segments : 1;
  const round = (value: number) => Number(value.toFixed(6));
  for (let i = 0; i < count; i++) {
    const angle = (2 * Math.PI * i) / segments;
    const r = radius - (i % 2) * flute;
    const x = r * Math.cos(angle);
    const z = r * Math.sin(angle);
    vertices.push(`v ${round(x)} ${height} ${round(z)}`);
    uv.push(`vt ${round(print.u - x * print.scale)} ${round(print.v + z * print.scale)}`);
  }
  return (i: number) => first + (i % count);
}

/**
 * Turn the profile from the foot up to the lip.
 * Each pair of rings has a separate strip of normals so TTS keeps the bevels crisp when it imports the OBJ.
 */
export function turn(profile: Ring[], segments: number) {
  const mesh: CaseMesh = { vertices: [], uv: [], segments };
  const faces: string[] = [];
  const face = (a: number, b: number, c: number) => faces.push(`f ${a}/${a} ${b}/${b} ${c}/${c}`);
  /**
   * The importer mirrors X.
   * The lid uses the whole print, the wall a narrow strip at its edge.
   */
  const wall = { u: 0.075, v: 0.925, scale: 0.05 };
  for (let j = 1; j < profile.length; j++) {
    const a = profile[j - 1]!;
    const b = profile[j]!;
    const print = j === profile.length - 1 ? { u: 0.5, v: 0.5, scale: 0.5 / a[0] } : wall;
    const from = appendRing(mesh, a, print);
    const to = appendRing(mesh, b, print);
    for (let i = 0; i < segments; i++) {
      if (b[0]) {
        face(from(i), to(i), to(i + 1));
      }
      if (a[0]) {
        face(from(i), to(i + 1), from(i + 1));
      }
    }
  }
  return [...mesh.vertices, ...mesh.uv, ...faces, ''].join('\n');
}

export function generateCases(objRoot: string) {
  const root = join(objRoot, 'cases');
  mkdirSync(root, { recursive: true });
  const write = (name: string, profile: Ring[], segments: number) => {
    writeFileSync(join(root, name + '.obj'), turn(profile, segments));
  };
  const foot: Ring[] = [
    [0, -0.5],
    [0.92, -0.5],
    [1, -0.44],
  ];
  const lid: Ring[] = [
    [1, 0.44],
    [0.94, 0.5],
    [0.855, 0.5],
    [0.825, 0.47],
    [0, 0.47],
  ];
  write(
    'spice',
    [
      ...foot,
      [1, -0.375],
      [0.935, -0.33],
      [0.935, -0.275],
      [0.975, -0.24, 0.045],
      [0.975, 0.22, 0.045],
      [0.935, 0.26],
      [0.935, 0.305],
      [1, 0.35],
      ...lid,
    ],
    80
  );

  const stack: Ring[] = [...foot];
  for (const y of [-0.3, -0.1, 0.1, 0.3]) {
    stack.push([1, y - 0.025], [0.943, y], [1, y + 0.025]);
  }
  write('reserve', [...stack, ...lid], 48);
  write(
    'collider',
    [
      [0, -0.5],
      [1, -0.5],
      [1, 0.5],
      [0, 0.5],
    ],
    18
  );
  return 3;
}
