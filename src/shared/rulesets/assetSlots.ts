/**
 * A ruleset's asset slots: the named positions it fills with decks, token bundles and board skins.
 *
 * Slots are **curatorial labels**, per «Ruleset deck-slot residual semantics».
 * A deck slot demands a deck and nothing finer, since a deck is not subtyped, and an empty slot is a legal state rather than a missing one.
 *
 * `holds` is the Asset type a slot accepts.
 * Which kind that is stays a rule of the link mutation rather than a column on the row: a `kind` column would be a second source of truth able to disagree with `slot`, which is why «Ruleset slot table generalises to assets» refused one.
 *
 * The literal union on `ruleset_asset_slots` in `convex/schema.ts` must list the same slots.
 * A drift test asserts it, since the schema cannot import this and stay a schema.
 */
/** How many extra spice decks a ruleset may slot: the create page offers each one as a switch, and a game's creator may tick them all. */
export const SPICE_EXTRAS_LIMIT = 20;

/** How many custom board skins a ruleset may offer: a table's skin menu lists them all beside the built-in ones. */
const BOARD_SKINS_LIMIT = 8;

/**
 * The stock Storm Deck a game falls back to when its ruleset has none, so every table has one (#3048).
 * It is the production deck of the six standard storm cards.
 * A backend without it, such as a local or fixture one, quietly lays out no storm deck.
 */
export const DEFAULT_STORM_DECK_ID = 'ns7cz4rengbffdkwx6rbar3r258g5rc1';

export const RULESET_ASSET_SLOTS = {
  board: { holds: 'board', single: true, label: 'Board', noun: 'a board' },
  treachery: { holds: 'deck', single: true, label: 'Treachery deck', noun: 'a deck' },
  spice: { holds: 'deck', single: true, label: 'Spice deck', noun: 'a deck' },
  /* Storm cards only: the link mutation refuses a deck holding anything else, since setup lays it out as the storm deck (#3048). */
  storm: { holds: 'deck', single: true, label: 'Storm deck', noun: 'a deck' },
  fate: { holds: 'deck', single: true, label: 'Fate deck', noun: 'a deck' },
  /* Decks a game's creator may choose to shuffle into the spice deck at table setup, such as a set of expansion cards (#2986). */
  spiceExtras: { holds: 'deck', single: false, limit: SPICE_EXTRAS_LIMIT, label: 'Extra spice decks', noun: 'decks' },
  custom: { holds: 'deck', single: false, label: 'Custom decks', noun: 'decks' },
  techToken: { holds: 'bundle', single: true, label: 'Tech token bundle', noun: 'a token bundle' },
  /* The Discovery tokens: setup puts them in the game box as Discovery tokens, which a random draw takes from and troops stand on. */
  discovery: { holds: 'bundle', single: true, label: 'Discovery token bundle', noun: 'a token bundle' },
  customTokens: { holds: 'bundle', single: false, label: 'Custom token bundles', noun: 'token bundles' },
  /* The custom board skins a ruleset's games offer at the table, beside the built-in ones. */
  boardSkins: { holds: 'skin', single: false, limit: BOARD_SKINS_LIMIT, label: 'Board skins', noun: 'board skins' },
} as const satisfies Record<
  string,
  /* `limit` is a many-asset slot's capacity where it is tighter than the link mutation's general ceiling. */
  { holds: string; single: boolean; limit?: number; label: string; noun: string }
>;

export type RulesetAssetSlot = keyof typeof RULESET_ASSET_SLOTS;

/**
 * Presentation order, for a new game's packing list.
 * Single-asset slots first, since they are the ones a ruleset is expected to fill.
 * `boardSkins` is left out: a skin is not a piece a game packs.
 */
export const RULESET_ASSET_SLOT_ORDER = [
  'board',
  'treachery',
  'spice',
  'storm',
  'fate',
  'spiceExtras',
  'techToken',
  'discovery',
  'custom',
  'customTokens',
] as const satisfies readonly RulesetAssetSlot[];

/** The ruleset editor's order: every packed slot, then the board skins a ruleset's games offer at the table. */
export const RULESET_EDITOR_SLOT_ORDER = [
  ...RULESET_ASSET_SLOT_ORDER,
  'boardSkins',
] as const satisfies readonly RulesetAssetSlot[];
