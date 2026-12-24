import { BOARD_RADIUS } from '@shared/play/tableGeometry';
import type { Texture } from 'three';
import {
  dot,
  float,
  luminance,
  materialColor,
  min,
  mix,
  normalize,
  positionLocal,
  smoothstep,
  texture,
  transformNormalToView,
  vec2,
  vec3,
} from 'three/tsl';
import type { UniformNode } from 'three/webgpu';
import { MeshStandardNodeMaterial } from 'three/webgpu';

/*
 * Board skins: a viewer's own look for the map's territory types, drawn by the board's material alone.
 * A skin shades the colour each territory already has, lighter or darker, and raises a relief the table's lights pick out;
 * it adds no hue of its own, and dark ink (borders, decals) stays flat and keeps its contrast.
 * The patterns themselves are drawn into an image per board (src/shared/boards/skins), which this paint reads.
 */

export const BOARD_SKINS = ['none', 'gf9', 'fancy', 'treachery'] as const;
export type BoardSkin = (typeof BOARD_SKINS)[number];

export const BOARD_SKIN_LABELS: Record<BoardSkin, string> = {
  none: 'None',
  gf9: 'GF9',
  fancy: 'Fancy',
  treachery: 'Treachery Online',
};

/** How a skin image holds the shading: over two, so mid-grey (half) is "no change" (bakeSkinPixels). */
const SHADE_RANGE = 2;

/** How long a change of skin takes to blend from the old look to the new. */
export const SKIN_FADE_MS = 330;

export type BoardPaintOptions = Readonly<{
  /** True for the legacy map, whose shapes carry colour and alpha per vertex. */
  vertexColors: boolean;
  polygonOffset: boolean;
  map: Texture | null;
  /** The board's skin image (useBoardSkinMaterial), or null for the board's own look. */
  baked: Texture | null;
  /**
   * Blends in from another look while `progress` runs from 0 to 1: its skin image, or null for the board's own look.
   * Left out, the material shows its own look at once.
   */
  fadeFrom?: Readonly<{ baked: Texture | null; progress: UniformNode<'float', number> }>;
  /** Shade the board like a lit planet: bright in the middle, darkening toward the rim. */
  planet: boolean;
}>;

/**
 * The board paint's material: the board's own look, its skin image and planet shading.
 * Every frame it reads the skin image once (twice while a change of skin blends);
 * the patterns themselves were drawn once, when the image was made.
 * Dark ink (borders, numerals, decals) stays flat under a skin and keeps its contrast, since the image is drawn from the board's shapes without its artwork.
 */
export function createBoardPaintMaterial(options: BoardPaintOptions) {
  const material = new MeshStandardNodeMaterial({
    transparent: true,
    depthWrite: false,
    roughness: 0.88,
    metalness: 0,
    vertexColors: options.vertexColors,
    polygonOffset: options.polygonOffset,
    polygonOffsetFactor: options.polygonOffset ? -1 : 0,
    polygonOffsetUnits: options.polygonOffset ? -1 : 0,
    map: options.map,
  });
  const fade = options.fadeFrom;
  if (!options.baked && !fade?.baked && !options.planet) {
    return material;
  }
  const p = positionLocal.xz;
  let color = materialColor.rgb;
  if (options.planet) {
    /* The board's disc lit like a sphere, its limb darkening toward the rim. */
    const facing = float(1)
      .sub(min(dot(p, p).div(BOARD_RADIUS * BOARD_RADIUS), float(1)))
      .sqrt();
    color = color.mul(float(0.25).add(facing.pow(0.9).mul(0.85)));
  }
  if (options.baked || fade?.baked) {
    const uv = vec2(p.x.div(BOARD_RADIUS * 2).add(0.5), p.y.div(BOARD_RADIUS * 2).add(0.5));
    /* A look as shading and the normal's x and z: a skin image's, or no change for the board's own look. */
    const look = (baked: Texture | null) => {
      if (!baked) {
        return { shade: float(1), nx: float(0), nz: float(0) };
      }
      const sample = texture(baked, uv);
      return { shade: sample.r.mul(SHADE_RANGE), nx: sample.g.mul(2).sub(1), nz: sample.b.mul(2).sub(1) };
    };
    let { shade, nx, nz } = look(options.baked);
    if (fade) {
      const from = look(fade.baked);
      shade = mix(from.shade, shade, fade.progress);
      nx = mix(from.nx, nx, fade.progress);
      nz = mix(from.nz, nz, fade.progress);
    }
    /* 1 away from dark ink, 0 on it. */
    const keep = smoothstep(0.03, 0.1, luminance(color));
    color = color.mul(mix(float(1), shade, keep));
    const ny = float(1).sub(nx.mul(nx)).sub(nz.mul(nz)).max(0).sqrt();
    material.normalNode = transformNormalToView(normalize(mix(vec3(0, 1, 0), vec3(nx, ny, nz), keep)));
  }
  material.colorNode = color;
  return material;
}
