import { z } from 'zod';

import { actionKindGuard } from './actionKinds';
import { GAME_RESULT_KINDS, resultKindForCount } from './resultRules';
import type { GameResultKind } from './resultRules';
import { tableCountSchema, tableIdentitySchema } from './schema';
import { TABLE_SEAT_COUNTS } from './tableSettings';

export { describeResult } from './resultRules';
export type { GameResultKind } from './resultRules';

/**
 * The end of a real game: Determine winner opens the sequence during Mentat Pause, its player declares one faction, an alliance or no winner, and Continue playing drops the result again.
 * One seated player acts each time;
 * nobody votes or confirms.
 */
export const gameResultKindSchema = z.enum(GAME_RESULT_KINDS);

const factionIdsSchema = z.array(tableIdentitySchema).max(TABLE_SEAT_COUNTS[TABLE_SEAT_COUNTS.length - 1]!);

/** The seated player who acted, by the name they held then; a deleted account reads `[deleted user]`. */
const actorSchema = z.object({ seat: tableIdentitySchema, name: z.string().max(160) });

/** The open sequence: every panel shows who is determining the winner. */
export const gameEndingSchema = z.object({ by: actorSchema, startedAt: tableCountSchema });

/** The declared result while the game is finished. */
export const gameResultSchema = z.object({
  kind: gameResultKindSchema,
  factionIds: factionIdsSchema,
  by: actorSchema,
  declaredAt: tableCountSchema,
  /** When a player cleared the result's confetti for the whole table (#2992); absent while it is still on the table. */
  confettiClearedAt: tableCountSchema.optional(),
});

export const resultActionSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('result-open') }),
  z.strictObject({ kind: z.literal('result-cancel') }),
  z.strictObject({ kind: z.literal('result-declare'), result: gameResultKindSchema, factionIds: factionIdsSchema }),
  z.strictObject({ kind: z.literal('result-continue') }),
  /* The only seated player ends the game in any phase of play: it finishes with no winner, keeping its replay. */
  z.strictObject({ kind: z.literal('result-end') }),
  /* Any seated player clears the finished game's confetti for everyone at the table (#2992). */
  /*
   * It names the result its player saw by when it was declared, so a late clear never reaches a result declared since.
   * A page from before it sends none and clears the result showing, so it needs no new protocol version.
   */
  z.strictObject({ kind: z.literal('result-confetti-clear'), declaredAt: tableCountSchema.optional() }),
]);
export type ResultAction = z.infer<typeof resultActionSchema>;
export const isResultAction = actionKindGuard(resultActionSchema);

export function resultFactionCountFits(kind: GameResultKind, count: number): boolean {
  return resultKindForCount(count) === kind;
}
