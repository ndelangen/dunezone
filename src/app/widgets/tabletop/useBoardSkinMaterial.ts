import { useThree } from '@react-three/fiber';
import type { Board } from '@shared/boards/schema';
import { createContext, use, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { DataTexture, LinearFilter, Mesh, RGBAFormat, UnsignedByteType } from 'three';
import type { BufferGeometry, Camera, Material, Scene, Texture } from 'three';
import type { WebGPURenderer } from 'three/webgpu';

import { leaseBake, warmMaterial } from './bakeBoardSkin';
import type { BakedSkin, BakeLease } from './bakeBoardSkin';
import { useBoardSkin, usePlanetShading } from './boardSkinPreference';
import { createBoardPaintMaterial } from './boardSkins';
import type { BoardSkin } from './boardSkins';

type PixelSource = (board: Board, skin: Exclude<BoardSkin, 'none'>) => Promise<Uint8Array>;

/**
 * Where ready-made skin bytes come from (2048 square RGBA, as bakeBoardSkin writes them), in place of the GPU bake.
 * Null bakes on this viewer's GPU, as the table does today.
 */
export const SkinPixelSource = createContext<PixelSource | null>(null);

/** A look that wins over the viewer's own choice, for stories and previews that show one look. */
export const BoardSkinOverride = createContext<{
  skin: BoardSkin;
  planet: boolean;
} | null>(null);

/** The skin and planet shading the board paint draws with here. */
function useActiveBoardLook(): { skin: BoardSkin; planet: boolean } {
  const skin = useBoardSkin();
  const planet = usePlanetShading();
  return use(BoardSkinOverride) ?? { skin, planet };
}

/** The material on the board now, and its hold on the bake it reads. */
type Shown = Readonly<{ material: Material; lease: BakeLease | null }>;

type PaintOptions = Readonly<{
  geometry: BufferGeometry;
  bakeGeometry: BufferGeometry;
  board: Board | null;
  map: Texture | null;
  vertexColors: boolean;
  polygonOffset: boolean;
}>;

type Table = Readonly<{
  renderer: WebGPURenderer;
  scene: Scene;
  camera: Camera;
}>;

/** A ready-made skin's bytes as a texture the paint reads like a bake. */
function leasePixels(source: PixelSource, board: Board, skin: Exclude<BoardSkin, 'none'>): BakeLease {
  const baked = source(board, skin).then((pixels) => {
    const size = Math.sqrt(pixels.length / 4);
    const texture = new DataTexture(pixels, size, size, RGBAFormat, UnsignedByteType);
    texture.magFilter = LinearFilter;
    texture.minFilter = LinearFilter;
    texture.needsUpdate = true;
    return { texture, dispose: () => texture.dispose(), inkFlat: true };
  });
  return {
    baked,
    release: () => {
      baked.then(
        (done) => done.dispose(),
        () => {}
      );
    },
  };
}

/** Leases the bake a look reads, or none for the plain paint. */
function leaseFor(renderer: WebGPURenderer, skin: BoardSkin, paint: PaintOptions, source: PixelSource | null) {
  if (skin === 'none') {
    return null;
  }
  return source && paint.board
    ? leasePixels(source, paint.board, skin)
    : leaseBake(renderer, { skin, geometry: paint.bakeGeometry, board: paint.board, map: paint.map });
}

/** The paint material over a bake (or none), compiled for the table off the frame. */
async function warmPaint(
  table: Table,
  paint: PaintOptions,
  baked: BakedSkin | null,
  planet: boolean
): Promise<Material> {
  const { geometry, map, vertexColors, polygonOffset } = paint;
  const material = createBoardPaintMaterial({
    vertexColors,
    polygonOffset,
    map,
    baked: baked?.texture ?? null,
    inkFlat: baked?.inkFlat,
    planet,
  });
  const mesh = new Mesh(geometry, material);
  /* The board meshes receive shadows, and three keys its compiled variants on that. */
  mesh.receiveShadow = true;
  await warmMaterial(table.renderer, mesh, table).catch(() => {
    /* Compiling ahead is only a head start; the first draw compiles whatever is left. */
  });
  return material;
}

/** Bakes the look and compiles its material off the frame; null when a newer look took over first. */
export async function prepareLook(
  table: Table,
  look: Readonly<{ skin: BoardSkin; planet: boolean }>,
  paint: PaintOptions,
  signal: AbortSignal,
  source: PixelSource | null = null
): Promise<Shown | null> {
  const lease = leaseFor(table.renderer, look.skin, paint, source);
  /* Letting go at once stops a bake nobody else holds, rather than finishing it for a look already replaced. */
  const letGo = () => lease?.release();
  signal.addEventListener('abort', letGo, { once: true });
  try {
    const baked = lease ? await lease.baked : null;
    signal.throwIfAborted();
    const material = await warmPaint(table, paint, baked, look.planet);
    if (signal.aborted) {
      material.dispose();
      return null;
    }
    /* From here the caller owns the look, and frees it should its own abort land before it is shown. */
    return { material, lease };
  } catch (error) {
    letGo();
    throw error;
  } finally {
    signal.removeEventListener('abort', letGo);
  }
}

/** Frees a look's material and lets go of its bake (shared bakes stay while held). */
const drop = (look: Shown) => {
  look.material.dispose();
  look.lease?.release();
};

/** Holds the look on the board: a newer one replaces it and frees it, and the last one is freed on unmount. */
function useShownLook(initial: () => Shown, invalidate: () => void) {
  const [shown, setShown] = useState<Shown>(initial);
  /* The look on the board, for the unmount to release. */
  const current = useRef(shown);

  /* Once a new look is on the board, the old material goes and lets go of its bake (shared bakes stay while held). */
  useLayoutEffect(() => {
    const previous = current.current;
    current.current = shown;
    if (previous !== shown) {
      drop(previous);
    }
    invalidate();
  }, [shown, invalidate]);

  useEffect(() => () => drop(current.current), []);

  return [shown, setShown] as const;
}

type BoardSkinMaterialProps = Readonly<{
  /** The mesh's own geometry. */
  geometry: BufferGeometry;
  /** The geometry the skin is baked over: the mesh's own, or a larger one covering it, so meshes can share one bake. */
  bakeGeometry?: BufferGeometry;
  /** The board definition the patterns follow; the legacy map has none, so its patterns ignore borders. */
  board?: Board | null;
  map?: Texture | null;
  vertexColors: boolean;
  polygonOffset?: boolean;
  /** False while the mesh waits on its artwork and draws nothing, so no look is baked or compiled that nobody would see. */
  prepare?: boolean;
}>;

/**
 * The board paint's material in the active look, and whether a prepared look over the current artwork is on the board yet.
 * The skin is baked once, so every frame reads one texture;
 * a new look is baked and compiled off the frame, and the board keeps its current look, bake and all, until the new one is ready, so choosing a skin never stalls the table.
 * Meshes take the material as their `material` prop: swapping an attached child material can restore a stale one.
 * The table's opening waits on `ready`, so the board is painted in full before the frame lifts.
 */
export function useBoardSkinPaint({
  geometry,
  bakeGeometry = geometry,
  board = null,
  map = null,
  vertexColors,
  polygonOffset = false,
  prepare = true,
}: BoardSkinMaterialProps) {
  const { skin, planet } = useActiveBoardLook();
  const source = use(SkinPixelSource);
  const renderer = useThree((state) => state.renderer) as unknown as WebGPURenderer;
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);
  const invalidate = useThree((state) => state.invalidate);
  const [shown, setShown] = useShownLook(
    () => ({
      material: createBoardPaintMaterial({
        vertexColors,
        polygonOffset,
        map,
        baked: null,
        planet,
      }),
      lease: null,
    }),
    invalidate
  );
  /* What the plain look on the board was made from, while it is the look on the board, so a failed preparation installs a new plain look only when that changed. */
  const plainOver = useRef<{
    map: Texture | null;
    planet: typeof planet;
    vertexColors: boolean;
    polygonOffset: boolean;
  } | null>({
    map,
    planet,
    vertexColors,
    polygonOffset,
  });
  /* The artwork the last prepared look was made over; the board is ready once that is the artwork it has now. */
  const [preparedOver, setPreparedOver] = useState<{ map: Texture | null } | null>(null);

  useEffect(() => {
    if (!prepare) {
      return;
    }
    const controller = new AbortController();
    const paint = {
      geometry,
      bakeGeometry,
      board,
      map,
      vertexColors,
      polygonOffset,
    };
    prepareLook({ renderer, scene, camera }, { skin, planet }, paint, controller.signal, source).then(
      (next) => {
        if (!next) {
          return;
        }
        if (controller.signal.aborted) {
          drop(next);
          return;
        }
        plainOver.current = null;
        setShown(next);
        setPreparedOver({ map });
      },
      (error: unknown) => {
        if (!controller.signal.aborted) {
          /* The board falls back to the plain look over the current artwork, which is then the look it is painted in; say why the new one never came. */
          console.error('The board skin could not be prepared', error);
          const plain = plainOver.current;
          if (
            plain?.map !== map ||
            plain.planet !== planet ||
            plain.vertexColors !== vertexColors ||
            plain.polygonOffset !== polygonOffset
          ) {
            plainOver.current = { map, planet, vertexColors, polygonOffset };
            setShown({
              material: createBoardPaintMaterial({ vertexColors, polygonOffset, map, baked: null, planet }),
              lease: null,
            });
          }
          setPreparedOver({ map });
        }
      }
    );
    return () => controller.abort();
  }, [
    renderer,
    scene,
    camera,
    geometry,
    bakeGeometry,
    board,
    map,
    skin,
    planet,
    vertexColors,
    polygonOffset,
    prepare,
    source,
    setShown,
  ]);

  return { material: shown.material, ready: preparedOver !== null && preparedOver.map === map };
}
