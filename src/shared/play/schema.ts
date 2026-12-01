import { z } from 'zod';

import { PhysicalSize } from '../assets/physicalSize';
import { spiceBlowSchema } from './spiceBlow';
import { TABLE_SEAT_COUNTS, TABLE_SECTOR_COUNT } from './tableSettings';

export const tableIdSchema = z.string().regex(/^[a-zA-Z0-9_-]{1,160}$/);
export const tableCountSchema = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
export const tablePositionSchema = z.tuple([
  z.number().min(-30).max(30),
  z.number().min(-30).max(30),
  z.number().min(-30).max(30),
]);
export const tableOrientationSchema = z.number().min(-100_000).max(100_000);

/** A viewer without a seat. Spectators watch; they never own, ready or publish. */
export const SPECTATOR_SEAT = 'neutral';
/** A piece no faction owns: decks, the spice disc, anything in the shared inventory. */
const SHARED_OWNER = 'shared';
const RESERVED_WORDS: ReadonlySet<string> = new Set([SPECTATOR_SEAT, SHARED_OWNER]);
/*
 * Seats and factions are identified by opaque strings the game assigned: a real game numbers its
 * seats and carries catalogue faction ids, the fixtures name theirs after the two houses they seat.
 * The two reserved words above are never identities, so a sentinel can never collide with a faction.
 */
export const tableIdentitySchema = tableIdSchema.refine((value) => !RESERVED_WORDS.has(value), {
  message: 'A reserved word is not a seat or faction identity.',
});
export const tableSeatSchema = z.union([z.literal(SPECTATOR_SEAT), tableIdentitySchema]);
const tableOwnerSchema = z.union([z.literal(SHARED_OWNER), tableIdentitySchema]);

export const tableSeatCountSchema = z.literal([...TABLE_SEAT_COUNTS]);
/*
 * The seating a game fixed: every seat's station around the rim and the faction it carries.
 * Occupancy is not here; the public controls list the seats a current player holds.
 * The faction's display name is presentation only and may repeat; its id is the identity.
 */
function distinct<T>(values: T[]) {
  return new Set(values).size === values.length;
}
export const tableRosterSchema = z
  .object({
    seatCount: tableSeatCountSchema,
    seats: z.array(
      z.object({
        id: tableIdentitySchema,
        position: z
          .number()
          .int()
          .min(0)
          .max(TABLE_SECTOR_COUNT - 1),
        faction: z.object({ id: tableIdentitySchema, name: z.string().max(160), color: z.string() }).nullable(),
      })
    ),
  })
  .refine((roster) => roster.seats.every((seat) => seat.position < roster.seatCount), {
    message: 'Every seat sits at a station below the count.',
  })
  .refine(
    (roster) =>
      distinct(roster.seats.map((seat) => seat.id)) &&
      distinct(roster.seats.map((seat) => seat.position)) &&
      distinct(roster.seats.flatMap((seat) => (seat.faction ? [seat.faction.id] : []))),
    { message: 'Seats, stations and factions are each held once.' }
  );
export type TableRoster = z.infer<typeof tableRosterSchema>;

/** The seat a roster names by this id, if any. */
export function rosterSeat(roster: TableRoster | undefined, seatId: string) {
  return roster?.seats.find((seat) => seat.id === seatId);
}

/** The longest description a captured token keeps; a longer one is cut to it. */
export const ARTWORK_DESCRIPTION_LIMIT = 2000;

/* A card's or token's artwork as the game captured it. */
const artworkSchema = z.object({
  front: z.string().url().optional(),
  back: z.string().url(),
  /* The word printed across this card's back, captured with it. */
  backName: z.string().min(1).optional(),
  name: z.string().optional(),
  type: z.string(),
  /* A token's physical size as its author set it, a share of the standard size; absent means standard. */
  size: PhysicalSize.optional(),
  /** What a tech token does, as its author described it on the asset; its tooltip shows it. */
  description: z.string().min(1).max(ARTWORK_DESCRIPTION_LIMIT).optional(),
  /* A prediction card's choice, drawn over its front (#1753); a hidden card's copy leaves it out with the front. */
  prediction: z.object({ stepId: tableIdSchema, factionId: tableIdSchema, turn: tableCountSchema.min(1) }).optional(),
  /* A spice card's territory and amount, so its revealed face can place its spice (#2678). */
  spiceBlow: spiceBlowSchema.optional(),
  /* A Discovery token: one of the ruleset's Discovery token bundle, which setup marks so (see discoveryToken.ts). */
  discovery: z.literal(true).optional(),
});
const storedItemSchema = z.object({
  id: tableIdSchema,
  faceUp: z.boolean(),
  artwork: artworkSchema.optional(),
  /* The factions that peeked at this card or token while it lay hidden, which every viewer may know; a shuffle forgets them. */
  peekedBy: z.array(tableIdSchema).optional(),
});

/** A spot in a faction's hidden zone: a piece's centre as fractions of the zone's width and depth. */
/** How many standard patches the hidden zone reaches each way, at most. */
export const HIDDEN_ZONE_SPOT_MAX = 8;
/* A spot in the hidden zone, in fractions of its standard patch; past 1 where a roomier tab shows more of the zone. */
/** A piece in the hidden zone turns in this many steps around, 15° each. */
export const HIDDEN_ZONE_TURNS = 24;
export const hiddenZoneSpotSchema = z.object({
  x: z.number().min(0).max(HIDDEN_ZONE_SPOT_MAX),
  y: z.number().min(0).max(HIDDEN_ZONE_SPOT_MAX),
  /* How far the piece is turned clockwise, in 15° steps; absent is upright. */
  turn: z
    .number()
    .int()
    .min(1)
    .max(HIDDEN_ZONE_TURNS - 1)
    .optional(),
});

/** A piece as the game Worker stores it: every item with artwork carries its type. */
export const storedPieceSchema = z.object({
  id: tableIdSchema,
  label: z.string(),
  owner: tableOwnerSchema,
  color: z.string(),
  accent: z.string(),
  items: z.array(storedItemSchema),
  inventory: z.literal('shared').optional(),
  /* Where a piece lies in its faction's hidden zone, as fractions of the zone's width and depth; absent means the plain inventory. */
  hiddenZone: hiddenZoneSpotSchema.optional(),
  battleOverlay: tableIdSchema.optional(),
  stackKey: z.string().nullable(),
  position: tablePositionSchema,
  orientation: tableOrientationSchema,
  /* Counts explicit flips, so rendering can distinguish them from other item changes. */
  flipRevision: tableCountSchema.optional(),
  /* A committed shuffle restarts its scene animation without exposing the order. */
  shuffleRevision: tableCountSchema.optional(),
  zoneId: z.string().nullable(),
  locked: z.boolean(),
  /* 'force' is a stored wire literal: Dune Zone says troop (see the glossary), and leader discs and tokens share this kind. */
  kind: z.enum(['force', 'marker', 'card']),
});

/*
 * A card the viewer may not see, as it reaches that viewer: its back and the word printed on it, and nothing else.
 * Its front, name and type stay with the Worker, since cards of different types can share one back.
 */
const concealedArtworkSchema = z.strictObject({
  back: artworkSchema.shape.back,
  backName: artworkSchema.shape.backName,
  front: z.never().optional(),
  name: z.never().optional(),
  type: z.never().optional(),
  size: z.never().optional(),
  description: z.never().optional(),
  prediction: z.never().optional(),
  spiceBlow: z.never().optional(),
  discovery: z.never().optional(),
});

/** A piece as a viewer receives it and the table logic reads it: a card the viewer may not see carries only its back and the word on it. */
export const tablePieceSchema = storedPieceSchema.extend({
  items: z.array(storedItemSchema.extend({ artwork: z.union([artworkSchema, concealedArtworkSchema]).optional() })),
});

/** The turns over a carry may count; far more than a hand makes, and small enough to keep a flip revision safe. */
export const CARRY_FLIPS_LIMIT = 10_000;
export const carryFlipsSchema = z.number().int().nonnegative().max(CARRY_FLIPS_LIMIT);

export const draftMoveSchema = z.object({
  operation: z.enum(['move', 'merge']),
  pieceId: tableIdSchema,
  sourcePieceId: tableIdSchema,
  pickedUpItemIds: z.array(tableIdSchema),
  withdrawals: z.array(z.object({ sourcePieceId: tableIdSchema, itemId: tableIdSchema })),
  origin: tablePositionSchema,
  originOrientation: tableOrientationSchema,
  position: tablePositionSchema,
  orientation: tableOrientationSchema,
  targetZoneId: z.string().nullable(),
  targetPieceId: tableIdSchema.nullable(),
  /* How many times the carrier turned the held piece over in hand; it lands turned over when this is odd. */
  flips: carryFlipsSchema.optional(),
  /*
   * Where the stacks already in the landing territory shift to make room, as the game settled it.
   * Present only on a draft settled into a territory, so applying it moves them without packing the territory again.
   */
  nudges: z.array(z.object({ pieceId: tableIdSchema, position: tablePositionSchema })).optional(),
});

const tableEventSchema = z.object({
  id: tableIdSchema,
  command: z.string(),
  message: z.string(),
  status: z.enum(['accepted', 'rejected']),
  /* Version 1 uses public labels for hidden pieces. Older messages may contain their names. */
  publicCopyVersion: z.literal(1).optional(),
});

export const durableTableSchema = z.object({
  stormSectorIndex: tableCountSchema,
  pieces: z.array(tablePieceSchema),
  events: z.array(tableEventSchema),
  nextEventNumber: tableCountSchema,
});
export const storedTableSchema = durableTableSchema.extend({ pieces: z.array(storedPieceSchema) });
