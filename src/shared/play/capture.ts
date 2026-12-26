import { z } from 'zod';

import { embeddedArtworkSchema } from '../boards/artwork';
import { HistoricalBoardDefinition } from '../boards/schema';
import { phaseDeclarationSchema } from '../factions/extraPhases';
import type { PhaseDeclaration } from '../factions/extraPhases';
import {
  HeroKeyedCanonicalFactionObject,
  HeroKeyedHistoricalFactionObject,
  heroKeyedDecoder,
  HistoricalFactionPublicationObject,
} from '../factions/schema';
import { RULESET_ASSET_SLOTS } from '../rulesets/assetSlots';
import type { RulesetAssetSlot } from '../rulesets/assetSlots';
import { battleDialingSchema } from '../rulesets/battleDialing';
import { storedSpawnContentsSchema } from './inventory';
import { tableCountSchema } from './schema';

/*
 * What a game retains of the catalogue, and when.
 * The selected ruleset's supply is captured once at creation; a faction is captured once at public
 * assignment.
 * A capture keeps enough to supply and replay the game after the source is edited or deleted, with
 * live image references rather than image files, and a readiness verdict that names what the
 * catalogue could not yet provide.
 * The catalogue stays the authority for definitions; these records are the game's copy of them.
 */

const identitySchema = z.string().min(1).max(160);
const sourceSchema = z.object({ id: identitySchema, slug: z.string().max(160), name: z.string().max(160) });
const slotAssetSchema = sourceSchema.extend({ type: z.string().max(160) });

const textureAddressSchema = z.object({ url: z.string().max(2048) });

/**
 * A custom board skin the ruleset offers its games' players beside the built-in ones.
 * The game keeps what the table shows of it and the address of each terrain's image: those name the skin's published image for this board (customSkinImageId), and paint it at the table where none is published.
 */
const boardSkinCaptureSchema = z.object({
  id: identitySchema,
  name: z.string().max(160),
  /* Who made it, by the name on their profile; null when they have none. */
  creator: z.string().max(160).nullable(),
  textures: z.object({
    sand: textureAddressSchema,
    rock: textureAddressSchema,
    stronghold: textureAddressSchema,
    polar: textureAddressSchema.optional(),
  }),
});
export type BoardSkinCapture = z.infer<typeof boardSkinCaptureSchema>;

export const boardCaptureSchema = z.object({
  asset: sourceSchema,
  definition: HistoricalBoardDefinition,
  /* The decal artwork's vector sources, kept at creation; absent from games created before, which fetch it by path. */
  artwork: embeddedArtworkSchema.optional(),
  /* The custom skins offered at this game's table; absent where the ruleset offers none, and from games created before it could. */
  skins: z.array(boardSkinCaptureSchema).max(RULESET_ASSET_SLOTS.boardSkins.limit).optional(),
});
export type BoardCapture = z.infer<typeof boardCaptureSchema>;

/** What the catalogue answers when a game captures a ruleset: its identity and its slotted assets. */
export const rulesetSupplySchema = z.object({
  ruleset: sourceSchema,
  board: boardCaptureSchema.nullish(),
  /* The ruleset's battle dialing mechanism; absent from a Convex one deploy behind, and for a ruleset that never chose. */
  battleDialing: battleDialingSchema.nullish(),
  /* A slot this Worker does not know yet, from a Convex one deploy ahead, is left out rather than refusing the whole supply. */
  slots: z
    .array(z.object({ slot: z.string(), asset: slotAssetSchema }))
    .transform((rows) => rows.filter((row): row is SuppliedSlot => isRulesetAssetSlot(row.slot))),
  /* The stock Storm Deck a ruleset without one falls back to (#3048); null where the catalogue has none, absent from a Convex one deploy behind. */
  defaultStorm: slotAssetSchema.nullish(),
});
type SuppliedSlot = { slot: RulesetAssetSlot; asset: z.infer<typeof slotAssetSchema> };
const isRulesetAssetSlot = (slot: string): slot is RulesetAssetSlot => Object.hasOwn(RULESET_ASSET_SLOTS, slot);
export type RulesetSupply = z.infer<typeof rulesetSupplySchema>;

/* The stored definition as the catalogue answer carries it, under the `hero` literal. */
const heroKeyedDefinitionData = HeroKeyedCanonicalFactionObject.extend({
  extraPhases: z.array(z.unknown()).optional(),
});

/**
 * What the catalogue answers when a game captures a faction: its stored definition when it parses, and the faces its generated components have published, the token and one per supporting leader.
 */
export const factionDefinitionSchema = z.object({
  faction: sourceSchema,
  /*
   * Phase declarations are widened here: the capture judges each one alone, so one invalid row names itself rather than refusing the faction (#1138).
   * The glossary term is "Faction leader"; this answer keeps the `hero` literal so a game Worker one deploy behind still reads it.
   */
  data: heroKeyedDecoder(heroKeyedDefinitionData).nullable(),
  token: z.string().nullable(),
  /* The reversible token's blocked face (#1228); the leaders' shared back is the token's front. Optional so a game Worker still reads a Convex that predates it. */
  tokenBack: z.string().nullish(),
  /* The Prediction back is optional so a game Worker still reads a Convex that predates it (#1753). */
  cardbacks: z.object({
    traitor: z.string().nullable(),
    alliance: z.string().nullable(),
    prediction: z.string().nullish(),
  }),
  leaders: z.array(z.object({ memberId: identitySchema, front: z.string().nullable() })),
  /* Each identified troop's published sides (#1228); `back` is read only where the troop authors one. Optional so a game Worker still reads a Convex that predates it. */
  troops: z
    .array(z.object({ troopId: identitySchema, front: z.string().nullable(), back: z.string().nullable() }))
    .optional(),
  /* Each supporting leader's traitor front and the alliance front (#1228). Optional so a game Worker still reads a Convex that predates them. */
  traitors: z.array(z.object({ memberId: identitySchema, front: z.string().nullable() })).optional(),
  alliance: z.string().nullish(),
  /* The shared prediction card's front, the base a prediction is drawn on (#1753). Optional for the same reason. */
  prediction: z.string().nullish(),
});

/**
 * The same answer with its `data` as the plain `hero`-keyed object, so a Convex return validator derived from it keeps the structural check.
 * The preprocess on `factionDefinitionSchema.data` would derive as `v.any()`.
 */
export const factionDefinitionWireSchema = factionDefinitionSchema.extend({
  data: heroKeyedDefinitionData.nullable(),
});

/** The part of a faction's definition the battle wheel tool reads: who it is, and its stored data with linked backgrounds resolved. */
export const battleWheelFactionSchema = factionDefinitionWireSchema.pick({ faction: true, data: true });

/** A catalogue row as a capture reads it: its identity and its stored data, which the capture validates per type. */
const supplyEntrySchema = z.object({
  id: z.string(),
  type: z.string(),
  slug: z.string(),
  name: z.string(),
  data: z.unknown(),
});

/**
 * One asset with the faces a capture draws: its published front, its resolved back and the rows that back is authored on.
 * A face the catalogue has not published reads as null.
 */
const suppliedAssetSchema = z.object({
  asset: supplyEntrySchema,
  front: z.string().nullable(),
  back: z.string().nullable(),
  backMode: z.enum(['custom', 'same', 'reference', 'authored-cardback', 'preset', 'dangling']).nullable(),
  backToken: supplyEntrySchema.nullable(),
  backDeck: supplyEntrySchema.nullable(),
});

/**
 * What the catalogue answers when a game captures a card, token, deck or bundle: the asset and every member with its count, in one read.
 * A truncated member list cannot be captured.
 */
export const assetSupplySchema = suppliedAssetSchema.extend({
  members: z.array(suppliedAssetSchema.extend({ count: z.number().int().positive().max(100) })),
  membersTruncated: z.boolean(),
  /*
   * A single card's holding deck, whose back the card wears: the answer's back fields are then that deck's.
   * Null when the card is in no live deck; absent for every other type, and from a catalogue one deploy behind.
   */
  cardDeck: supplyEntrySchema.nullable().optional(),
});
export type AssetSupply = z.infer<typeof assetSupplySchema>;

/** A live publication reference, or null while the catalogue has no usable image for the face. */
const faceSchema = z.string().url().nullable();

const problemSchema = z.object({ subject: z.string().max(160), reason: z.string().max(400) });
/** Ready means every required definition and image is present; the problems say exactly what is not. */
const captureReadinessSchema = z
  .object({ ready: z.boolean(), problems: z.array(problemSchema) })
  .refine((verdict) => verdict.ready === (verdict.problems.length === 0), {
    message: 'A verdict is ready exactly when it names no problem.',
  });
export type CaptureProblem = z.infer<typeof problemSchema>;
export type CaptureReadiness = z.infer<typeof captureReadinessSchema>;

/**
 * One referenced deck, bundle or token as the game keeps it: the captured contents, or the reason the capture refused it.
 * A refused reference is kept by name so the verdict can be read back without the catalogue.
 */
const slotCaptureSchema = z.object({ asset: slotAssetSchema, contents: storedSpawnContentsSchema.nullable() });
export type SlotCapture = z.infer<typeof slotCaptureSchema>;

export const rulesetCaptureSchema = z.object({
  ruleset: sourceSchema,
  board: boardCaptureSchema,
  capturedAt: tableCountSchema,
  battleDialing: battleDialingSchema,
  decks: z.object({
    treachery: slotCaptureSchema.nullable(),
    spice: slotCaptureSchema.nullable(),
    /* The storm deck setup lays out beside the spice deck (#3048). */
    storm: slotCaptureSchema.nullable(),
    /* The extra spice decks the game's creator chose, shuffled into the spice deck at setup (#2986). */
    spiceExtras: z.array(slotCaptureSchema),
    custom: z.array(slotCaptureSchema),
  }),
  bundles: z.object({
    techToken: slotCaptureSchema.nullable(),
    /* The ruleset's Discovery tokens. */
    discovery: slotCaptureSchema.nullable(),
    custom: z.array(slotCaptureSchema),
  }),
  readiness: captureReadinessSchema,
});
export type RulesetCapture = z.infer<typeof rulesetCaptureSchema>;

/**
 * The generated components setup supplies for one faction, each with the faces the catalogue has published for it.
 * A leader's back is the faction token's face.
 * A face the catalogue has not published stays null, and the verdict names it.
 */
const factionComponentsSchema = z.object({
  token: z.object({ front: faceSchema, back: faceSchema }),
  leaders: z.array(
    z.object({
      memberId: identitySchema,
      name: z.string().max(160),
      strength: z.union([z.number().int(), z.string().length(1)]).nullable(),
      front: faceSchema,
      back: faceSchema,
    })
  ),
  troops: z.array(
    z.object({
      /** Absent in captures taken before troop identities (#1227). */
      troopId: identitySchema.optional(),
      name: z.string().max(160),
      count: z.number().int().positive(),
      front: faceSchema,
      back: faceSchema,
    })
  ),
  alliance: z.object({ front: faceSchema, back: faceSchema }),
  /* Absent in captures taken before prediction cards (#1753); a prediction card is dealt only with a back. */
  prediction: z.object({ front: faceSchema, back: faceSchema }).optional(),
  traitors: z.object({
    back: faceSchema,
    cards: z.array(z.object({ memberId: identitySchema, name: z.string().max(160), front: faceSchema })),
  }),
});

export const factionCaptureSchema = z.object({
  faction: sourceSchema,
  capturedAt: tableCountSchema,
  /*
   * The stored faction as it read at capture; later edits and deletion do not reach it.
   * Its `extraPhases` holds only the declarations that were valid at capture; the rest became readiness problems.
   * Read back through the historical decoder, so a later narrowing of the live faction schema
   * cannot make a game lose a faction it already holds.
   * The declarations are read loosely for the same reason; `capturedDeclarations` keeps the ones the live schema still accepts.
   * The glossary term is "Faction leader"; captures keep the `hero` literal because games already in Durable Object storage hold it.
   */
  definition: heroKeyedDecoder(
    HeroKeyedHistoricalFactionObject.extend({ extraPhases: z.array(z.unknown()).optional() })
  ),
  components: factionComponentsSchema,
  /** Each Extra is supplied once per faction; a refused reference keeps its name and the reason. */
  extras: z.array(slotCaptureSchema),
  readiness: captureReadinessSchema,
});
export type FactionCapture = z.infer<typeof factionCaptureSchema>;

/**
 * What any viewer may read of a seated faction: the starting sheet its public faction page shows, as the game captured it.
 * Faction info then describes the faction the table is playing, even after its source is edited.
 */
export const publicFactionSchema = HistoricalFactionPublicationObject.pick({
  leaders: true,
  rules: true,
  background: true,
  emblem: true,
});
export type PublicFaction = z.infer<typeof publicFactionSchema>;

export function publicFaction(capture: FactionCapture): PublicFaction {
  const { leaders, rules, background, emblem } = capture.definition;
  return { leaders, rules, background, emblem };
}

/** A capture's phase declarations, in the author's list order; one a later schema would refuse is left out rather than failing the game. */
export function capturedDeclarations(capture: FactionCapture): PhaseDeclaration[] {
  return (capture.definition.extraPhases ?? []).flatMap((row) => {
    const parsed = phaseDeclarationSchema.safeParse(row);
    return parsed.success ? [parsed.data] : [];
  });
}

export function readiness(problems: CaptureProblem[]): CaptureReadiness {
  return { ready: problems.length === 0, problems };
}
