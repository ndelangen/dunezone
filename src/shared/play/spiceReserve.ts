import { z } from 'zod';

import { tableCountSchema, tableIdSchema, tablePositionSchema } from './schema';

/** The wire carries one faction's spice reserve, only to its current player. */
export const spiceReserveSchema = z.object({
  factionId: tableIdSchema,
  balance: tableCountSchema,
});

/*
 * Spice set down on a faction's token, the placer's own included, is either a payment, straight into that faction's spice reserve,
 * or a bribe, kept in a public pile by that faction until its player collects it.
 */
const SPICE_GIFTS = ['bribe', 'payment'] as const;
export type SpiceGift = (typeof SPICE_GIFTS)[number];
/* What the placer chose for spice let go over a token, and the faction it was offered to, so a token moved in between refuses it. */
export const spiceGiftSchema = z.strictObject({ as: z.enum(SPICE_GIFTS), factionId: tableIdSchema });
export type SpiceGiftChoice = z.infer<typeof spiceGiftSchema>;

export const spiceTransferSchema = z.object({
  revision: tableCountSchema,
  /* A `taking` comes out of the Spice Bank onto the table, a `disposal` goes back into it. */
  kind: z.enum(['withdrawal', 'collection', 'taking', 'disposal', ...SPICE_GIFTS]),
  actor: z.string(),
  amount: tableCountSchema.positive(),
  source: z.string(),
  destination: z.string().optional(),
  /** The faction a payment or bribe came from, as the room knew it when the spice was given; a display name can be shared or reused, a faction cannot. */
  giver: z.string().optional(),
});
export type SpiceTransfer = z.infer<typeof spiceTransferSchema>;

/* Withdrawing spice from a faction's spice reserve onto the table, or collecting a spice stack from the table into it. */
export const spiceReserveActionSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('reserve-withdraw'),
    amount: tableCountSchema.positive(),
    position: tablePositionSchema.optional(),
    /* Spice dragged from the reserve straight onto a faction's token is given as a bribe or a payment, as carried spice is. */
    give: spiceGiftSchema.optional(),
  }),
  z.strictObject({ kind: z.literal('reserve-collect'), pieceId: tableIdSchema }),
]);
export type SpiceReserveAction = z.infer<typeof spiceReserveActionSchema>;
