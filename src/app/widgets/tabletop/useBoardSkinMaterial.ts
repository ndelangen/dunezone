import { useThree } from '@react-three/fiber';
import type { Board } from '@shared/boards/schema';
import type { BoardSkinCapture } from '@shared/play/capture';
import { createContext, use, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { Mesh } from 'three';
import type { BufferGeometry, Camera, Material, Scene, Texture } from 'three';
import { uniform } from 'three/tsl';
import type { WebGPURenderer } from 'three/webgpu';

import { tableSkin, useBoardSkinChoice, usePlanetShading } from './boardSkinPreference';
import type { TableSkin } from './boardSkinPreference';
import { createBoardPaintMaterial, SKIN_FADE_MS } from './boardSkins';
import type { SkinPaint } from './boardSkins';
import { leaseSkin, preloadSkins } from './skinTextures';
import type { SkinLease } from './skinTextures';
import { compileTableMaterial } from './tableMaterialCompilation';

/** A look that wins over the viewer's own choice, for stories and previews that show one look. */
export const BoardSkinOverride = createContext<{
  skin: TableSkin;
  planet: boolean;
} | null>(null);

/** The skin and planet shading the board paint draws with here, at a table whose game offers `skins`. */
function useActiveBoardLook(skins: readonly BoardSkinCapture[] | undefined): { skin: TableSkin; planet: boolean } {
  const skin = tableSkin(useBoardSkinChoice(), skins);
  const planet = usePlanetShading();
  return use(BoardSkinOverride) ?? { skin, planet };
}

/** A material on the board, the skin image it reads, and its holds on the skin textures it reads. */
type Shown = Readonly<{ material: Material; skin: SkinPaint | null; leases: readonly SkinLease[] }>;

/** A prepared look: shown at once, or first through a blend from the look before it. */
type Prepared = Readonly<{ look: Shown; blend: (Shown & { progress: { value: number } }) | null }>;

type PaintOptions = Readonly<{
  geometry: BufferGeometry;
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

/** Compiles a material for the table's scene and camera off the frame, so its first draw does not stall the table. */
async function warmMaterial(table: Table, geometry: BufferGeometry, material: Material) {
  const mesh = new Mesh(geometry, material);
  /* The board meshes receive shadows, and three keys its compiled variants on that. */
  mesh.receiveShadow = true;
  await compileTableMaterial(table.renderer, () => table.renderer.compileAsync(mesh, table.camera, table.scene)).catch(
    () => {
      /* Compiling ahead is only a head start; the first draw compiles whatever is left. */
    }
  );
}

/**
 * Loads the look's skin texture and compiles its material off the frame;
 * null when a newer look took over first.
 * With `from`, the look on the board now, a change of skin also gets a blend from that look, which the board shows first.
 */
export async function prepareLook(
  table: Table,
  look: Readonly<{ skin: TableSkin; planet: boolean }>,
  paint: PaintOptions,
  signal: AbortSignal,
  from: Shown | null = null
): Promise<Prepared | null> {
  const { geometry, board, map, vertexColors, polygonOffset } = paint;
  const lease =
    look.skin === 'none' || !board
      ? null
      : leaseSkin(board, typeof look.skin === 'string' ? look.skin : look.skin.textures);
  const leases: SkinLease[] = lease ? [lease] : [];
  /* Letting go at once stops a load nobody else holds, rather than finishing it for a look already replaced. */
  const letGo = () => leases.forEach((held) => held.release());
  signal.addEventListener('abort', letGo, { once: true });
  try {
    const skin = lease ? await lease.baked : null;
    signal.throwIfAborted();
    const options = { vertexColors, polygonOffset, map, planet: look.planet };
    const material = createBoardPaintMaterial({ ...options, baked: skin });
    const blends = from !== null && from.skin?.texture !== skin?.texture;
    /* The blend holds both skins itself, so it outlives the look it blends from and the look that follows it can let go of its own. */
    const blendLeases = blends ? [...(lease ? [lease] : []), ...from.leases].map((held) => held.share()) : [];
    leases.push(...blendLeases);
    const progress = uniform(0);
    const blendMaterial = blends
      ? createBoardPaintMaterial({ ...options, baked: skin, fadeFrom: { baked: from.skin, progress } })
      : null;
    await Promise.all([
      warmMaterial(table, geometry, material),
      blendMaterial ? warmMaterial(table, geometry, blendMaterial) : null,
    ]);
    if (signal.aborted) {
      material.dispose();
      blendMaterial?.dispose();
      return null;
    }
    /* From here the caller owns the looks, and frees them should its own abort land before they are shown. */
    return {
      look: { material, skin, leases: lease ? [lease] : [] },
      blend: blendMaterial ? { material: blendMaterial, skin, leases: blendLeases, progress } : null,
    };
  } catch (error) {
    letGo();
    throw error;
  } finally {
    signal.removeEventListener('abort', letGo);
  }
}

/** Frees a look's material and lets go of its skin textures (shared textures stay while held). */
const drop = (look: Shown) => {
  look.material.dispose();
  look.leases.forEach((lease) => lease.release());
};

/** Runs `progress` from 0 to 1 over the blend's time, redrawing the table each frame; an abort finishes it at once. */
function runBlend(progress: { value: number }, invalidate: () => void, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const started = performance.now();
    let frame = 0;
    const finish = () => {
      cancelAnimationFrame(frame);
      signal.removeEventListener('abort', finish);
      progress.value = 1;
      invalidate();
      resolve();
    };
    signal.addEventListener('abort', finish, { once: true });
    const step = () => {
      progress.value = (performance.now() - started) / SKIN_FADE_MS;
      if (progress.value >= 1) {
        finish();
        return;
      }
      invalidate();
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  });
}

/**
 * Puts a prepared look on the board, through its blend when it has one;
 * false when a newer look took over first.
 * A look that never lands is freed here.
 */
async function showPrepared(
  next: Prepared,
  setShown: (look: Shown) => void,
  invalidate: () => void,
  signal: AbortSignal
): Promise<boolean> {
  if (signal.aborted) {
    drop(next.look);
    if (next.blend) {
      drop(next.blend);
    }
    return false;
  }
  if (next.blend) {
    setShown(next.blend);
    await runBlend(next.blend.progress, invalidate, signal);
    if (signal.aborted) {
      /* A newer look took over mid-blend and blends from this one, finished; the plain look waits unused. */
      drop(next.look);
      return false;
    }
  }
  setShown(next.look);
  return true;
}

/** The board's own look, with no skin. */
const plainLook = (
  options: Readonly<{ vertexColors: boolean; polygonOffset: boolean; map: Texture | null; planet: boolean }>
): Shown => ({
  material: createBoardPaintMaterial({ ...options, baked: null }),
  skin: null,
  leases: [],
});

/** Holds the look on the board: a newer one replaces it and frees it, and the last one is freed on unmount. */
function useShownLook(initial: () => Shown, invalidate: () => void) {
  const [shown, setShown] = useState<Shown>(initial);
  /* The look on the board, for the unmount to release and the next change to blend from. */
  const current = useRef(shown);

  /* Once a new look is on the board, the old material goes and lets go of its skin (shared textures stay while held). */
  useLayoutEffect(() => {
    const previous = current.current;
    current.current = shown;
    if (previous !== shown) {
      drop(previous);
    }
    invalidate();
  }, [shown, invalidate]);

  useEffect(() => () => drop(current.current), []);

  return [shown, setShown, current] as const;
}

type BoardSkinMaterialProps = Readonly<{
  /** The mesh's own geometry. */
  geometry: BufferGeometry;
  /** The board definition the skin is drawn from; without one the board keeps its own look. */
  board?: Board | null;
  /** The custom skins this table's game offers, which the viewer's choice may name. */
  skins?: readonly BoardSkinCapture[];
  map?: Texture | null;
  vertexColors: boolean;
  polygonOffset?: boolean;
  /** False while the mesh waits on its artwork and draws nothing, so no look is loaded or compiled that nobody would see. */
  prepare?: boolean;
}>;

/**
 * The board paint's material in the active look, and whether a prepared look over the current artwork is on the board yet.
 * The skin is one image per board, made when the board was saved, so every frame reads one texture;
 * a new look is loaded and compiled off the frame, and the board keeps its current look until the new one is ready, then blends into it, so choosing a skin never stalls the table.
 * Meshes take the material as their `material` prop: swapping an attached child material can restore a stale one.
 * The table's opening waits on `ready`, so the board is painted in full before the frame lifts.
 */
export function useBoardSkinPaint({
  geometry,
  board = null,
  skins,
  map = null,
  vertexColors,
  polygonOffset = false,
  prepare = true,
}: BoardSkinMaterialProps) {
  const { skin, planet } = useActiveBoardLook(skins);
  const renderer = useThree((state) => state.renderer) as unknown as WebGPURenderer;
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);
  const invalidate = useThree((state) => state.invalidate);
  const [shown, setShown, current] = useShownLook(
    () => plainLook({ vertexColors, polygonOffset, map, planet }),
    invalidate
  );
  /* The artwork the last prepared look was made over; the board is ready once that is the artwork it has now. */
  const [preparedOver, setPreparedOver] = useState<{ map: Texture | null } | null>(null);
  /* Only a board already showing its artwork blends into a new look; the first look appears with the board. */
  const showing = preparedOver !== null && preparedOver.map === map;
  /* Read as a look starts preparing: the look on the board changing is no reason to prepare again. */
  const blendFrom = useEffectEvent(() => (showing ? current.current : null));

  useEffect(() => {
    if (!prepare) {
      return undefined;
    }
    const controller = new AbortController();
    const paint = { geometry, board, map, vertexColors, polygonOffset };
    prepareLook({ renderer, scene, camera }, { skin, planet }, paint, controller.signal, blendFrom()).then(
      async (next) => {
        if (!next || !(await showPrepared(next, setShown, invalidate, controller.signal))) {
          return;
        }
        setPreparedOver({ map });
        if (board) {
          preloadSkins(
            board,
            skins?.map((offered) => offered.textures)
          );
        }
      },
      (error: unknown) => {
        if (!controller.signal.aborted) {
          /* The board falls back to the plain look over the current artwork, which is then the look it is painted in; say why the new one never came. */
          console.error('The board skin could not be prepared', error);
          setShown(plainLook({ vertexColors, polygonOffset, map, planet }));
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
    board,
    skins,
    map,
    skin,
    planet,
    vertexColors,
    polygonOffset,
    prepare,
    setShown,
    invalidate,
  ]);

  return { material: shown.material, ready: showing };
}
