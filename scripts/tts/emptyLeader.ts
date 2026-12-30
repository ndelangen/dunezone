import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import ClipperLib from 'clipper-lib';
import { DOMParser } from 'linkedom';
import { createElement } from 'react';
import satori from 'satori';
import { ShapeUtils, Vector2 } from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';

/* Coordinates in BattleWheelFace.svg, relative to the centre of the leader well. */
const radius = 30.24;
const centreX = 90.96 + Math.sqrt(radius ** 2 - 12.96 ** 2);
const unit = 4.5 / 170;
const precision = 10_000;

function point(x: number, y: number) {
  return { X: Math.round(x * precision), Y: Math.round(y * precision) };
}

type DecalPlacement = { scale: number; left: number; top: number; height: number };

function decal(svg: string, { scale, left, top, height }: DecalPlacement) {
  const paths = new SVGLoader()
    .parse(svg)
    .paths.flatMap((part) =>
      part.subPaths.map((path) => path.getPoints(5).map(({ x, y }) => point(left + x * scale, top + y * scale)))
    );
  const circle = Array.from({ length: 192 }, (_, i) => {
    const t = (i * Math.PI) / 96;
    return point(radius * Math.cos(t), radius * Math.sin(t));
  });
  const clip = new ClipperLib.Clipper();
  clip.AddPaths(paths, ClipperLib.PolyType.ptSubject, true);
  clip.AddPath(circle, ClipperLib.PolyType.ptClip, true);
  const clipped = new ClipperLib.PolyTree();
  clip.Execute(ClipperLib.ClipType.ctIntersection, clipped);
  const vertices: string[] = [];
  const faces: string[] = [];
  const points = (ring: ClipperLib.Path) => ring.map(({ X, Y }) => new Vector2(X / precision, Y / precision));
  for (const { outer, holes } of ClipperLib.JS.PolyTreeToExPolygons(clipped)) {
    const contour = points(outer);
    const counters = holes.map(points);
    const triangles = ShapeUtils.triangulateShape(contour, counters);
    for (const side of [1, -1]) {
      const first = vertices.length + 1;
      for (const p of contour.concat(...counters)) {
        const x = (85 - centreX - p.x) * unit * side;
        const z = (85 - 109 - p.y) * unit;
        vertices.push(`v ${x.toFixed(7)} ${height * side} ${z.toFixed(7)}`);
      }
      /**
       * TTS mirrors X on import.
       * The back turns about Z when the plan opens.
       */
      for (const [a, b, c] of triangles) {
        faces.push(`f ${first + a!}/1 ${first + c!}/1 ${first + b!}/1`);
      }
    }
  }
  if (!faces.length) {
    throw new Error('Empty battle wheel decal');
  }
  return [...vertices, 'vt 0.5 0.5', ...faces, ''].join('\n');
}

export async function emptyLeader(directory: string): Promise<number> {
  Object.assign(globalThis, { DOMParser });
  mkdirSync(directory, { recursive: true });
  const hero = readFileSync(new URL('../../media/vector/decal/cheap-hero.svg', import.meta.url), 'utf8');
  /**
   * Play anchors a 50px square at the lower right.
   * The SVG viewBox is 99 by 98.
   */
  const scale = 50 / 99;
  writeFileSync(
    join(directory, 'cheap-hero.obj'),
    decal(hero, { scale, left: radius - 50, top: radius - 50 + scale / 2, height: 0.09 })
  );
  /* Size the line at 25x to keep Satori's pixel rounding below the bevel width. */
  const label = await satori(
    createElement(
      'div',
      {
        style: {
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          width: '100%',
          height: '100%',
          fontFamily: 'Copperplate',
          fontSize: 4.5 * 25,
          lineHeight: 1.2,
        },
      },
      'No leader'
    ),
    {
      width: radius * 2 * 25,
      height: 135,
      fonts: [
        {
          name: 'Copperplate',
          data: readFileSync(new URL('../../public/font/copperplategothic-bold.woff', import.meta.url)),
          weight: 400,
        },
      ],
    }
  );
  writeFileSync(
    join(directory, 'no-leader.obj'),
    decal(label, { scale: 1 / 25, left: -radius, top: radius * 0.2 - 5.4, height: 0.104 })
  );
  return 2;
}
