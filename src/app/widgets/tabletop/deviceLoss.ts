import type { WebGPURenderer } from 'three/webgpu';

/*
 * A GPU can take its device back at any time: a driver reset, the browser's GPU process restarting, memory pressure.
 * Three then logs the loss and quietly skips every later draw, so the board would hold its last frame until a reload
 * while the page around it keeps going. The table answers a loss by starting a new renderer instead.
 */

/** Calls `onLost` once when this renderer loses its device (WebGPU) or context (WebGL), after three's own handling; the returned function stops watching. */
export function watchDeviceLoss(renderer: Pick<WebGPURenderer, 'onDeviceLost'>, onLost: () => void): () => void {
  const own = renderer.onDeviceLost;
  let watching = true;
  /* A loss between the renderer's start and this watcher reached three alone; it is answered as soon as the watcher is in place. */
  if ((renderer as { _isDeviceLost?: boolean })._isDeviceLost === true) {
    queueMicrotask(() => {
      if (watching) {
        watching = false;
        onLost();
      }
    });
  }
  renderer.onDeviceLost = (info) => {
    own.call(renderer, info);
    if (watching) {
      watching = false;
      onLost();
    }
  };
  return () => {
    watching = false;
  };
}

/** How long the table waits for the GPU to come back before it starts a new renderer. */
export const DEVICE_RECOVERY_DELAY_MS = 1000;

/** How many new renderers the table starts after losses within one window before it gives up and says it cannot draw. */
export const DEVICE_RECOVERY_LIMIT = 3;
export const DEVICE_RECOVERY_WINDOW_MS = 60_000;

/** Whether another recovery fits the budget, and the recent recoveries to keep counting against it. */
export function nextDeviceRecovery(
  recent: readonly number[],
  now: number
): Readonly<{ allowed: boolean; recent: number[] }> {
  const kept = recent.filter((at) => now - at < DEVICE_RECOVERY_WINDOW_MS);
  if (kept.length >= DEVICE_RECOVERY_LIMIT) {
    return { allowed: false, recent: kept };
  }
  return { allowed: true, recent: [...kept, now] };
}

/* What three hands its error hook: its types say a message, but r187 passes the error's API, type and message. */
type RendererError = string | Readonly<{ api?: string; type?: string; message?: string }>;

/**
 * Passes each error three only logs, such as WebGPU's uncaptured validation errors, to `report` as well as three's own handling.
 * Such an error can mean every frame is refused while the page carries on (#3159), and nothing else would tell anyone.
 */
export function reportRendererErrors(
  renderer: Pick<WebGPURenderer, 'onError'>,
  report: (name: string, detail: string) => void
): void {
  const own = renderer.onError;
  renderer.onError = (info: RendererError) => {
    own.call(renderer, info as never);
    if (typeof info === 'string') {
      report('Renderer error', info);
    } else {
      report(`${info.api ?? 'Renderer'} ${info.type ?? 'error'}`, info.message ?? '');
    }
  };
}
