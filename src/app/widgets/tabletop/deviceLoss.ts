import type { WebGPURenderer } from 'three/webgpu';

/*
 * A GPU can take its device back at any time: a driver reset, the browser's GPU process restarting, memory pressure.
 * Three then logs the loss and quietly skips every later draw, so the board would hold its last frame until a reload
 * while the page around it keeps going. The table answers a loss by starting a new renderer instead.
 */

type DeviceLostInfo = Parameters<WebGPURenderer['onDeviceLost']>[0];

/** Calls `onLost` once when this renderer loses its device (WebGPU) or context (WebGL), after three's own handling; the returned function stops watching. */
export function watchDeviceLoss(
  renderer: Pick<WebGPURenderer, 'onDeviceLost'>,
  onLost: (info: DeviceLostInfo) => void
): () => void {
  const own = renderer.onDeviceLost;
  let watching = true;
  renderer.onDeviceLost = (info) => {
    own.call(renderer, info);
    if (watching) {
      watching = false;
      onLost(info);
    }
  };
  return () => {
    watching = false;
  };
}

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
