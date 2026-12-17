/*
 * Card renders in one isolate, catalogue and invite cards together: a slot covers artwork I/O and rasterization,
 * and there is no unbounded render queue.
 */
const MAX_ACTIVE_RENDERS = 2;
let activeRenders = 0;

/** Takes a render slot, or answers false when both are busy; a caller that took one releases it when done. */
export function takeRenderSlot(): boolean {
  if (activeRenders >= MAX_ACTIVE_RENDERS) {
    return false;
  }
  activeRenders += 1;
  return true;
}

export function releaseRenderSlot(): void {
  activeRenders -= 1;
}
