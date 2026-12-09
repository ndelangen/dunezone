import type { WebGPURenderer } from 'three/webgpu';

/**
 * How long a compile holds the queue: compiling ahead is only a head start, so past this the queue moves on and the first draw compiles whatever is left.
 * A compile that never settles, as pipeline creation can on some GPUs and drivers, otherwise held every later look back, leaving the board on its plain stand-in without its map.
 */
export const TABLE_COMPILE_WAIT_MS = 4000;

const pendingCompiles = new WeakMap<WebGPURenderer, Promise<unknown>>();

/* The compile, or nothing once it has taken longer than the queue waits. */
function bounded(compile: () => Promise<unknown>) {
  return () => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const waited = new Promise<void>((resolve) => {
      timer = setTimeout(resolve, TABLE_COMPILE_WAIT_MS);
    });
    return Promise.race([compile(), waited]).finally(() => clearTimeout(timer));
  };
}

/** Three keeps the active render target in the renderer while compiling, so each renderer compiles one material at a time. */
export async function compileTableMaterial(renderer: WebGPURenderer, compile: () => Promise<unknown>): Promise<void> {
  const previous = pendingCompiles.get(renderer) ?? Promise.resolve();
  const run = bounded(compile);
  const pending = previous.then(run, run);
  pendingCompiles.set(renderer, pending);
  try {
    await pending;
  } finally {
    if (pendingCompiles.get(renderer) === pending) {
      pendingCompiles.delete(renderer);
    }
  }
}
