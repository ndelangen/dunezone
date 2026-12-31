type Point = readonly [number, number];

/** Fraction along the segment nearest the point, including either endpoint. */
export function nearestFraction(p: Point, a: Point, b: Point) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) {
    return 0;
  }
  return Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / lengthSquared));
}

/**
 * Count crossings over every ring so an enclosed territory cuts a hole in the surrounding one.
 * A token with a radius must also clear each edge, including the edges of holes.
 */
export function contains(rings: readonly (readonly Point[])[], p: Point, radius = 0) {
  let inside = false;
  const radiusSquared = radius * radius;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i],
        b = ring[j];
      if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) {
        inside = !inside;
      }
      if (radiusSquared > 0) {
        const t = nearestFraction(p, b, a);
        const x = p[0] - b[0] - t * (a[0] - b[0]);
        const y = p[1] - b[1] - t * (a[1] - b[1]);
        if (x * x + y * y < radiusSquared) {
          return false;
        }
      }
    }
  }
  return inside;
}
