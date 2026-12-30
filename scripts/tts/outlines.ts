import ClipperLib from 'clipper-lib';
import { Path, Shape, Vector2 } from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';

/**
 * On the printed cities, 2.35 units in the normalized artwork match the half-unit outline on the web board.
 * Keep the centre fixed at (50, 50).
 */
const radius = 2.35;
const precision = 1000;
const { Clipper } = ClipperLib;

function ring(points: Vector2[], exterior: boolean) {
  const path = points.map(({ x, y }) => ({ X: Math.round(x * precision), Y: Math.round(y * precision) }));
  if (Clipper.Orientation(path) !== exterior) {
    path.reverse();
  }
  return path;
}

export function outlineShapes(svg: string, segments: number) {
  const paths = new SVGLoader().parse(svg).paths.flatMap((part) =>
    part.toShapes().flatMap((shape) => {
      const { shape: points, holes } = shape.extractPoints(segments);
      return [ring(points, true), ...holes.map((h) => ring(h, false))];
    })
  );
  /**
   * Union the ink before expanding it.
   * Narrow lanes close cleanly, while larger counters stay open even when the artwork has multiple layers.
   */
  const ink = Clipper.SimplifyPolygons(paths, ClipperLib.PolyFillType.pftNonZero);
  const buffer = new ClipperLib.ClipperOffset(2, 0.01 * precision);
  buffer.AddPaths(ink, ClipperLib.JoinType.jtRound, ClipperLib.EndType.etClosedPolygon);
  const result = new ClipperLib.PolyTree();
  buffer.Execute(result, radius * precision);
  const points = (cs: ClipperLib.Path) => cs.map(({ X, Y }) => new Vector2(X / precision, Y / precision));
  return ClipperLib.JS.PolyTreeToExPolygons(result).map(({ outer, holes }) => {
    const shape = new Shape(points(outer));
    for (const h of holes) {
      shape.holes.push(new Path(points(h)));
    }
    return shape;
  });
}
