/*
 * The board has no stand-in look: until the real map is painted it draws nothing and the table stays on its loading screen,
 * so neither its artwork's load nor its look's preparation may stall in silence (Norbert, 2026-12-09).
 * `load`: a load slower than this offers a retry and keeps loading; the offer goes away if the artwork arrives.
 * `paint`: a look not prepared this long after its artwork arrived is stuck on the GPU.
 * A shader compile that never resolves stays cached in its renderer, so the table then starts a new renderer,
 * once a minute by itself, and otherwise offers a retry that does.
 * `softwarePaint`: a software renderer has no GPU driver to hang and is merely slow, so it gets a longer bound.
 * Past it the board offers a retry and starts no new renderer by itself.
 * `skinPaint`: a board skin compiles a far larger shader, which a slow GPU can take more than `paint` to finish
 * (the Fancy skin on CI's macOS runner, #3160); a new renderer then compiles it from scratch and stalls again, so it gets the longer bound too.
 * Stories shorten these so they never wait in real time; the board reads them when it starts waiting.
 */
export const BOARD_STALL_MS = { load: 20_000, paint: 15_000, softwarePaint: 60_000, skinPaint: 60_000 };

/** How long the board waits on its artwork, or on its look once the artwork is in, before it answers. */
export function boardStallMs(stage: Readonly<{ loaded: boolean; software: boolean; skinned: boolean }>): number {
  if (!stage.loaded) {
    return BOARD_STALL_MS.load;
  }
  if (stage.software) {
    return BOARD_STALL_MS.softwarePaint;
  }
  return stage.skinned ? BOARD_STALL_MS.skinPaint : BOARD_STALL_MS.paint;
}

/*
 * How long the table waits on the board before it gives up on it: a safety net for a fault, never the board's own answer.
 * The board always answers for itself first (drawn, failed, slow or stuck); this outlasts its slowest answer twice over,
 * so even one new renderer after a stall answers before it, and the table never opens onto no map in silence.
 */
export function boardSafetyNetMs(): number {
  return (
    2 * (BOARD_STALL_MS.load + Math.max(BOARD_STALL_MS.paint, BOARD_STALL_MS.softwarePaint, BOARD_STALL_MS.skinPaint))
  );
}
