/* Offsets on the 170 px battle wheel, measured from the bottom of each card. */
export function battleCardOffset(index: number, count: number, spacing = 1) {
  const offset = (index - (count - 1) / 2) * spacing;
  return { x: offset * 32, degrees: offset * 14 };
}
