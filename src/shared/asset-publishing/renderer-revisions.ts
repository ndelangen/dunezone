import { CARD_FRONT_PUBLICATION_REVISIONS } from '../assets/cardFrontPresets';
import {
  CUSTOM_CARD_LEADER_TOKEN_REVISION,
  ROUND_TOKEN_SYMBOL_STYLE_REVISION,
  STORM_CARD_LEADER_TOKEN_REVISION,
  TREACHERY_TEXT_ONLY_REVISION,
} from '../assets/schema';
import { CUSTOM_SKIN_BAKE_REVISION, SKIN_DRAWING_REVISION } from '../boards/skins/skinBasics';
import {
  CUSTOM_CARD_ASSET_TYPE,
  LEADER_SKILL_ASSET_TYPE,
  NEXUS_CARD_ASSET_TYPE,
  HOMEWORLD_CARD_ASSET_TYPE,
  STORM_CARD_ASSET_TYPE,
  DECK_ASSET_TYPE,
  FACTION_SHEET_ASSET_TYPE,
  RULEBOOK_FIRST_PAGE_ASSET_TYPE,
  SPICE_CARD_ASSET_TYPE,
  STRONGHOLD_CARD_ASSET_TYPE,
  TREACHERY_CARD_ASSET_TYPE,
} from './publication';

/**
 * Increasing a number invalidates every eligible asset of that type.
 * It never selects a historical Renderer implementation.
 */
export const CHECKED_IN_RENDERER_REVISIONS = {
  /* Revision 2 stores the `sectors` part with each board's geometry, so Rulebook annotations can point at the sectors (#1971). */
  board: 2,
  /* Skin images are named by fingerprints that carry the drawing's own revision, so the two move together. */
  'board-skin': SKIN_DRAWING_REVISION,
  /* Likewise a custom skin's image id carries its bake's revision. */
  'board-custom-skin': CUSTOM_SKIN_BAKE_REVISION,
  /* Revision 2 records measured part metadata for existing Leader publications. */
  /* Revision 3 recaptures Leaders of factions with a preset background, whose captures completeJob discarded until #3085. */
  'faction-leader': 3,
  /* The first activation publishes tokens for existing factions; revision 2 adds the blocked `.back` face (#1228). */
  'faction-token': 2,
  /* The first activation publishes every identified troop's front, and its back where one is authored (#1228). */
  /* Revision 2 recaptures faces discarded for factions with a preset background before #3085; likewise Traitor and Alliance 5. */
  'faction-troop': 2,
  /* Revision 2 fits complete Traitor titles, owner subtitles and Alliance titles. */
  /* Revision 4 recaptures cards taken before capture waited for CSS artwork, which left some without their frame. */
  'faction-traitor': 5,
  'faction-alliance': 5,
  // 9: formatted text replaces Markdown while setup and revival stay inline (wayfinder #669).
  // 10: the PDF is titled after its faction rather than the capture page, since search engines show that title.
  /* Revision 11 uses the faction's section name, defaulting to Faction Special Karama (#2271). */
  [FACTION_SHEET_ASSET_TYPE]: 12,
  /* The next revisions settle complete card titles against their loaded fonts before capture. */
  // 1: cards join the pipeline (wayfinder #516). Activating this is also the backfill for cards that predate it.
  [TREACHERY_CARD_ASSET_TYPE]: TREACHERY_TEXT_ONLY_REVISION,
  // 1: spice cards join the pipeline with their editor (#1229).
  /* Revision 4 adds Discovery map treatment and the fixed type-token slot. */
  /* One more draws the classic highlight and dashed sectors on every card's board map (#1971). */
  [SPICE_CARD_ASSET_TYPE]: CARD_FRONT_PUBLICATION_REVISIONS[SPICE_CARD_ASSET_TYPE] + 1,
  /* Revision 4 retains styled token faces in Custom Cards. */
  /* Revision 6 draws a leader token layer (#3013). */
  [CUSTOM_CARD_ASSET_TYPE]: CUSTOM_CARD_LEADER_TOKEN_REVISION,
  /* Revision 4 captures the shared Leader Skill front preset. */
  [LEADER_SKILL_ASSET_TYPE]: CARD_FRONT_PUBLICATION_REVISIONS[LEADER_SKILL_ASSET_TYPE] + 1,
  /* Revision 3 aligns Homeworld effects and gives the removed type line's space to the rules. */
  /* Revision 4 recaptures cards taken before capture waited for each element to paint its own artwork, which published Arrakis without its frame. */
  [HOMEWORLD_CARD_ASSET_TYPE]: CARD_FRONT_PUBLICATION_REVISIONS[HOMEWORLD_CARD_ASSET_TYPE] + 3,
  /* Revision 4 captures the shared Nexus front preset while retaining its faction symbol. */
  [NEXUS_CARD_ASSET_TYPE]: CARD_FRONT_PUBLICATION_REVISIONS[NEXUS_CARD_ASSET_TYPE] + 1,
  /* Revision 4 captures the shared Stronghold front preset and restores icon texture contrast. */
  [STRONGHOLD_CARD_ASSET_TYPE]: CARD_FRONT_PUBLICATION_REVISIONS[STRONGHOLD_CARD_ASSET_TYPE] + 1,
  /* Revision 4 captures the shared Storm front preset. */
  /* Revision 7 draws a leader token layer (#3013). */
  [STORM_CARD_ASSET_TYPE]: STORM_CARD_LEADER_TOKEN_REVISION,
  /* Revision 5 retains clipped back emblems and fits complete back labels. */
  [DECK_ASSET_TYPE]: 5,
  /* Revision 7 fits complete back labels while keeping saved designs. */
  'cardback-preset': 8,
  /*
   * 1: token faces join the pipeline (wayfinder #547). Activating these is also the backfill for tokens that predate them.
   * One entry per shape rather than one per face, because both faces of a shape are drawn by one renderer, so bumping a front without its back is not a thing that can be meant.
   */
  /* Revision 3 retains optional symbol colours, outlines and shadow on both faces. */
  'token-disc': ROUND_TOKEN_SYMBOL_STYLE_REVISION,
  'token-leader': 1,
  'token-tech': ROUND_TOKEN_SYMBOL_STYLE_REVISION,
  'token-plate': ROUND_TOKEN_SYMBOL_STYLE_REVISION,
  'token-pointer': ROUND_TOKEN_SYMBOL_STYLE_REVISION,
  /*
   * Tombstone for the retired enhance token (#3013): production's stored map still holds this key, and activation refuses a stored key the checked-in map lacks.
   * No job of this type is picked up any more; drop the key once production's stored map no longer has it.
   */
  'token-enhance': 2,
  // 1: immutable Edition first pages join the publication pipeline (wayfinder #935).
  [RULEBOOK_FIRST_PAGE_ASSET_TYPE]: 1,
} as const;
