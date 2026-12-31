/**
 * Measure depth from the midline toward the chosen side.
 * Aim 250 scaled pixels past the pin and keep the panel centre at least one pixel across the line.
 * TTS measures a pixel in board units.
 */
export function battlePanelDepth(pinDepth: number, pixel: number, scale = 1, maxDepth?: number) {
  const ideal = pinDepth + 250 * pixel * scale;
  return Math.max(pixel, maxDepth === undefined ? ideal : Math.min(maxDepth, ideal));
}
