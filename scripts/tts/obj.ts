/**
 * OBJ numbers positions, texture coordinates and normals independently, starting at one.
 * Share identical output lines.
 * Keep every position so TTS can shade each bevel separately.
 */
export function objAttribute() {
  const lines = new Map<string, number>();
  const indices: number[] = [];
  function add(line: string) {
    const index = lines.get(line) ?? lines.size + 1;
    lines.set(line, index);
    indices.push(index);
  }
  return { add, forVertex: (vertex: number) => indices[vertex - 1]!, lines: () => lines.keys() };
}

/** Keep the position and its print together. TTS computes the normals on import. */
export function texturedMesh() {
  const vertices: string[] = [];
  const uv = objAttribute();
  const faces: string[] = [];
  const corner = (i: number) => `${i}/${uv.forVertex(i)}`;
  function vertex({ point, texture }: { point: string; texture: string }) {
    uv.add(texture);
    return vertices.push(point);
  }
  function face([a, b, c]: [number, number, number]) {
    faces.push(`f ${corner(a)} ${corner(b)} ${corner(c)}`);
  }
  return {
    vertex,
    nextVertex: () => vertices.length + 1,
    face,
    source: () => [...vertices, ...uv.lines(), ...faces, ''].join('\n'),
  };
}
