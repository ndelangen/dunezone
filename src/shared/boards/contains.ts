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

function withinRadius(p: Point, from: Point, to: Point, radiusSquared: number) {
  const t = nearestFraction(p, from, to);
  const x = p[0] - from[0] - t * (to[0] - from[0]);
  const y = p[1] - from[1] - t * (to[1] - from[1]);
  return x * x + y * y < radiusSquared;
}

function crossesRay(p: Point, a: Point, b: Point) {
  return a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0];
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
      const current = ring[i],
        previous = ring[j];
      if (crossesRay(p, current, previous)) {
        inside = !inside;
      }
      if (radiusSquared > 0 && withinRadius(p, previous, current, radiusSquared)) {
        return false;
      }
    }
  }
  return inside;
}
