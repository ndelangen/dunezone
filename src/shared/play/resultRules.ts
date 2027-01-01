export const GAME_RESULT_KINDS = ['faction', 'alliance', 'none'] as const;
export type GameResultKind = (typeof GAME_RESULT_KINDS)[number];

/** Play checks a declaration against the count. TTS counts the crests on the wreath. */
export function resultKindForCount(count: number): GameResultKind | undefined {
  if (count === 0) {
    return 'none';
  }
  if (count === 1) {
    return 'faction';
  }
  if (count >= 2) {
    return 'alliance';
  }
  return undefined;
}

/** Keep the factions in the order the player chose them. */
export function describeResult(kind: GameResultKind, factions: readonly string[]): string {
  switch (kind) {
    case 'faction':
      return `${factions[0]} won`;
    case 'alliance':
      return `${listNames(factions)} won as an alliance`;
    case 'none':
      return 'No winner';
  }
  throw new Error('Unreachable');
}

function listNames(names: readonly string[]): string {
  return names.length <= 1 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}
