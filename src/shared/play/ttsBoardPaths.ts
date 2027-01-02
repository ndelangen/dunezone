type Points = [number, number][];
type Path = Points | string;
type Stroke = { tracks: Path[] };
type Face = { boundaries: Path[]; inset?: Stroke; band?: Stroke };
export type BoardPaths = { details?: Face[] };

// Each side owns a fresh JSON decode. Keep the rings and disconnected strokes separate.
export function mapBoardPaths(board: BoardPaths, convert: (this: void, path: Path) => Path) {
  for (const face of board.details ?? []) {
    face.boundaries = face.boundaries.map((path) => convert(path));
    if (face.inset) {
      face.inset.tracks = face.inset.tracks.map((path) => convert(path));
    }
    if (face.band) {
      face.band.tracks = face.band.tracks.map((path) => convert(path));
    }
  }
}

function coordinate(text: string) {
  const value = Number(text);
  // Only zero can be a blank field. Trimming every number costs a Lua pattern scan per coordinate.
  if (!Number.isFinite(value) || (value === 0 && text.trim() === '')) {
    throw new Error('Invalid board coordinate');
  }
  return value;
}

// Older publishers and the plain URL fallback send pairs directly.
export function expandPath(path: Path): Points {
  if (typeof path !== 'string') {
    return path;
  }
  const points: Points = [];
  if (path === '') {
    return points;
  }
  const values = path.split(',');
  if (values.length % 2 !== 0) {
    throw new Error('Missing board coordinate');
  }
  for (let i = 0; i < values.length; i += 2) {
    points.push([coordinate(values[i]), coordinate(values[i + 1])]);
  }
  return points;
}
