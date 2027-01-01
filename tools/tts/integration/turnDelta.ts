/* Unwrap successive dial readings. At exactly half a turn, use the nearest even
 * revolution so the travel direction matches the original IEEE remainder.
 */
export function turnDelta(degrees: number) {
  const turns = degrees / 360;
  const nearest = Math.round(turns);
  const tie = nearest - turns === 0.5 && nearest % 2 !== 0;
  return degrees - (tie ? nearest - 1 : nearest) * 360;
}
