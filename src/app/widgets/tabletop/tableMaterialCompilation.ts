import type { WebGPURenderer } from 'three/webgpu';

const pendingCompiles = new WeakMap<WebGPURenderer, Promise<unknown>>();

/** Three keeps the active render target in the renderer while compiling, so each renderer compiles one material at a time. */
export async function compileTableMaterial(renderer: WebGPURenderer, compile: () => Promise<unknown>): Promise<void> {
  const previous = pendingCompiles.get(renderer) ?? Promise.resolve();
  const pending = previous.then(compile, compile);
  pendingCompiles.set(renderer, pending);
  try {
    await pending;
  } finally {
    if (pendingCompiles.get(renderer) === pending) {
      pendingCompiles.delete(renderer);
    }
  }
}
