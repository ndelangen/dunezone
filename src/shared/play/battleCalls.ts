export type BattleOutcome = 'left' | 'right' | 'none';

/** Resolve accepts a single call. Two different calls or two silent sides give no winner. */
export function resolveCalls(left?: BattleOutcome | null, right?: BattleOutcome | null): BattleOutcome {
  return left && right && left !== right ? 'none' : (left ?? right ?? 'none');
}
