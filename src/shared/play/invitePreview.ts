import { z } from 'zod';

import { TABLE_SEAT_COUNTS } from './tableSettings';

/*
 * What a game's invite link may show to anyone holding it, signed in or not: the link preview a chat app draws
 * (workers/publisher/play-invite-card.tsx). The address is the invitation, so this is what the host shares by sending it.
 * No user ids and no seat assignments beyond the faction sitting there; the host by profile name only.
 */

export const PLAY_INVITE_PREVIEW_QUERY = 'playInvites:preview';

export const playInvitePreviewSchema = z
  .object({
    name: z.string().max(160),
    rulesetName: z.string().max(160).nullable(),
    host: z.string().max(160).nullable(),
    seatCount: z
      .number()
      .int()
      .positive()
      .max(TABLE_SEAT_COUNTS[TABLE_SEAT_COUNTS.length - 1]!),
    /* The taken seats in seat order; the rest of seatCount are open. A seat whose player has not drafted yet has no faction. */
    seats: z
      .array(
        z.object({
          faction: z
            .object({ id: z.string().max(128), name: z.string().max(160), color: z.string().max(32) })
            .nullable(),
        })
      )
      .max(TABLE_SEAT_COUNTS[TABLE_SEAT_COUNTS.length - 1]!),
  })
  .nullable();
export type PlayInvitePreview = NonNullable<z.infer<typeof playInvitePreviewSchema>>;

/** Game addresses are lowercase slugs; anything else is not an address and is never looked up. */
export const PLAY_GAME_ADDRESS = /^[a-z0-9][a-z0-9-]{0,99}$/;
