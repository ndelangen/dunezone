import { initWasm } from '@resvg/resvg-wasm';
import resvgWasm from '@resvg/resvg-wasm/index_bg.wasm';
import layout from 'satori/layout.wasm';
import { init } from 'satori/standalone';

let ready: Promise<void[]> | undefined;

/**
 * Satori's layout engine and the PNG rasterizer, set up once per isolate for every card renderer.
 * Each WASM module may be initialised only once, so the catalogue and invite renderers share this promise.
 * A failed setup is forgotten, so the next render tries again.
 */
export function satoriReady(): Promise<void[]> {
  ready ??= Promise.all([init(layout), initWasm(resvgWasm)]).catch((error: unknown) => {
    ready = undefined;
    throw error;
  });
  return ready;
}
