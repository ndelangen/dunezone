/*
 * Where the story's camera looks.
 * Every screenshot is the same 1440 by 900 frame, so a place on the table is written once, as fractions of that frame, and holds for every picture.
 */

/** A rectangle on the frame: its top left corner and its size, each from 0 to 1. */
export type Region = Readonly<{ x: number; y: number; w: number; h: number }>;

/** How close a camera may come, and how much of the stage the region it looks at should fill. */
export type Lens = Readonly<{ cap: number; fill: number }>;

/** The wide stage beside the text, where the picture is already large. */
export const FAR: Lens = { cap: 1.9, fill: 0.8 };
/** The small stage pinned over the text on a phone, which comes closer so the detail stays readable. */
export const NEAR: Lens = { cap: 2.6, fill: 1.1 };

const WHOLE_FRAME = 'translate(0%, 0%) scale(1)';

/**
 * The transform that brings `view` to the middle of the stage, for a film whose origin is its top left corner.
 * The shift is clamped so the frame always covers the stage: a view in a corner sits off-centre rather than showing what lies beyond the picture.
 * No view is the whole frame.
 */
export function cameraTransform(view: Region | undefined, lens: Lens): string {
  if (!view) {
    return WHOLE_FRAME;
  }
  const scale = Math.min(lens.cap, Math.max(1, lens.fill / Math.max(view.w, view.h)));
  const shift = (centre: number) => Math.min(0, Math.max(1 - scale, 0.5 - centre * scale)) * 100;
  const x = shift(view.x + view.w / 2);
  const y = shift(view.y + view.h / 2);
  return `translate(${x.toFixed(2)}%, ${y.toFixed(2)}%) scale(${scale.toFixed(3)})`;
}
