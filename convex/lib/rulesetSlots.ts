import { RULESET_ASSET_SLOTS } from '../../src/shared/rulesets/assetSlots';
import type { Id } from '../_generated/dataModel';
import { DECK_CARD, DECK_CARD_LIMIT } from '../assets';
import type { QueryCtx } from '../types';
import { assetDisplayName } from './assetInput';
import { readBoardListing } from './boardListing';
import { rulesetBoard, rulesetBoardState } from './rulesetBoard';

/** Bounds one many-asset slot's contents. The many-asset slots are curated by hand, so this is a ceiling on nonsense rather than a paging limit. */
export const SLOT_CONTENTS_LIMIT = 100;

/* Every slot at its capacity, so a full ruleset's newest row is still read. */
const RULESET_SLOT_LIMIT = Object.values(RULESET_ASSET_SLOTS).reduce(
  (total, rule) => total + (rule.single ? 1 : 'limit' in rule ? rule.limit : SLOT_CONTENTS_LIMIT),
  0
);

/**
 * The assets a ruleset has slotted, by slot.
 *
 * A soft-deleted asset is filtered here rather than having its row removed, which is the same bargain `listPublicRulesetFactions` makes: the slot row survives, the slot presents empty, and undeleting the asset restores it.
 * Reads `by_ruleset` only.
 * Read by the capture a game makes of a ruleset's supply;
 * the ruleset detail page uses `readRulesetAssetSlots`, which includes its publication fields.
 */
export async function listRulesetAssetSlots(ctx: QueryCtx, rulesetId: Id<'rulesets'>, options: SlotReadOptions = {}) {
  return (await readRulesetAssetSlots(ctx, rulesetId, options)).map(({ slot, asset }) => ({ slot, asset }));
}

/** The slot entries and their presentation fields, with board geometry excluded when its summary is available. */
export async function readRulesetAssetSlots(
  ctx: QueryCtx,
  rulesetId: Id<'rulesets'>,
  { skipBoard = false }: SlotReadOptions = {}
) {
  const rows = await ctx.db
    .query('ruleset_asset_slots')
    .withIndex('by_ruleset', (q) => q.eq('ruleset_id', rulesetId))
    .take(RULESET_SLOT_LIMIT);

  const entries = [];
  for (const row of rows) {
    /* A board row is the whole board definition, hundreds of kilobytes; a caller that resolves the board its own way skips it. */
    if (skipBoard && row.slot === 'board') {
      continue;
    }
    const asset =
      row.slot === 'board' ? await readBoardListing(ctx, row.asset_id) : await ctx.db.get('assets', row.asset_id);
    if (asset && !asset.is_deleted) {
      entries.push({
        slot: row.slot,
        asset: {
          id: asset._id,
          type: asset.type,
          slug: asset.slug,
          name: assetDisplayName(asset),
        },
        doc: asset,
      });
    }
  }
  return entries;
}

type SlotReadOptions = { skipBoard?: boolean };

/**
 * A ruleset's live deck in a single-deck slot, or null: one slot row and one asset row, so a listing of every ruleset stays within a query's reads.
 * What game creation and the spice deck tool both count as the ruleset's deck.
 */
export async function rulesetDeck(ctx: QueryCtx, rulesetId: Id<'rulesets'>, slot: 'treachery' | 'spice') {
  const row = await ctx.db
    .query('ruleset_asset_slots')
    .withIndex('by_ruleset_slot', (q) => q.eq('ruleset_id', rulesetId).eq('slot', slot))
    .first();
  const asset = row ? await ctx.db.get('assets', row.asset_id) : null;
  return asset && !asset.is_deleted ? asset : null;
}

/* Create game lists up to 200 rulesets. Its existing capture checks the chosen decks in full. */
const DIRECTORY_CARD_CHECKS = 2;

/* Deleting a card leaves its links in place. Each deck gets the same checks regardless of catalogue order. */
function liveMemberReader(ctx: QueryCtx, mode: 'directory' | 'full' = 'full') {
  const known = new Map<Id<'assets'>, boolean | undefined>();
  return async (assetId: Id<'assets'>) => {
    if (known.has(assetId)) {
      return known.get(assetId);
    }
    const relations = ctx.db
      .query('asset_relations')
      .withIndex('by_from_kind', (q) => q.eq('from_asset_id', assetId).eq('kind', DECK_CARD));
    let found: boolean | undefined = false;
    let examined = 0;
    for await (const relation of relations) {
      if (mode === 'directory' && examined === DIRECTORY_CARD_CHECKS) {
        found = undefined;
        break;
      }
      const card = await ctx.db.get('assets', relation.to_asset_id);
      if (card && !card.is_deleted) {
        found = true;
        break;
      }
      if (++examined === DECK_CARD_LIMIT) {
        break;
      }
    }
    known.set(assetId, found);
    return found;
  };
}

/** Listings check the board summary and both required decks. Game creation checks the board itself. */
export async function rulesetObjection(
  ctx: QueryCtx,
  rulesetId: Id<'rulesets'>,
  board?: Awaited<ReturnType<typeof rulesetBoardState>>,
  hasLiveMember = liveMemberReader(ctx)
) {
  const state = board ?? (await rulesetBoardState(ctx, rulesetId));
  if (!(board ? board.usable : await rulesetBoard(ctx, rulesetId))) {
    return 'No usable board is linked.';
  }
  if (state.skinsPending) {
    return 'The board skins are still being made. Try again in a few minutes.';
  }
  for (const [slot, label] of [
    ['treachery', 'treachery deck'],
    ['spice', 'spice deck'],
  ] as const) {
    const deck = await rulesetDeck(ctx, rulesetId, slot);
    if (!deck) {
      return `No ${label} is linked.`;
    }
    /* Only the web directory can defer an unchecked card to the capture on selection. */
    if ((await hasLiveMember(deck._id)) === false) {
      return `The ${label} is empty.`;
    }
  }
  return null;
}

export function rulesetPlayStatusReader(ctx: QueryCtx, mode: 'directory' | 'full') {
  const hasLiveMember = liveMemberReader(ctx, mode);
  return async (rulesetId: Id<'rulesets'>) => {
    const board = await rulesetBoardState(ctx, rulesetId);
    return { selectable: board.usable, objection: await rulesetObjection(ctx, rulesetId, board, hasLiveMember) };
  };
}
