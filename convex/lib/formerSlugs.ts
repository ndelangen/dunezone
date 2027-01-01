import { v } from 'convex/values';
import type { Infer } from 'convex/values';

import type { Doc } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';

/**
 * One address a record left when a rename moved it.
 * `scope` is what the slug is unique within: the Asset type the address used, the Ruleset for a Rulebook, and nothing for the global kinds.
 * The row names the record rather than its new slug, so a later rename still resolves the old address to the record's current one.
 * Two kinds cover `/factions/` addresses.
 * A `faction` row is a variant's own former address, such as `atreides-original`, and names that variant.
 * A `faction_family` row is a faction's former address, such as `atreides`, and names the faction itself, so the old link leads to whichever variant is its default today, and stays with the faction when the default changes or a variant is deleted or moved to another faction.
 */
export const formerSlugValidator = v.object({
  kind: v.union(
    v.literal('faction'),
    v.literal('faction_family'),
    v.literal('asset'),
    v.literal('group'),
    v.literal('ruleset'),
    v.literal('rulebook'),
    v.literal('profile')
  ),
  scope: v.string(),
  slug: v.string(),
  record_id: v.union(
    v.id('factions'),
    v.id('faction_families'),
    v.id('assets'),
    v.id('groups'),
    v.id('rulesets'),
    v.id('rulebooks'),
    v.id('profiles')
  ),
});

export type FormerSlug = Infer<typeof formerSlugValidator>;

/**
 * Records the address a rename just left, in the rename's own transaction.
 * The newest row for an address decides where it leads, so a row is written only when that address last led somewhere else.
 */
export async function recordFormerSlug(ctx: MutationCtx, former: FormerSlug) {
  const latest = await ctx.db
    .query('former_slugs')
    .withIndex('by_kind_and_scope_and_slug', (q) =>
      q.eq('kind', former.kind).eq('scope', former.scope).eq('slug', former.slug)
    )
    .order('desc')
    .first();
  if (latest?.record_id !== former.record_id) {
    await ctx.db.insert('former_slugs', former);
  }
}

type Reader = Pick<QueryCtx, 'db'>;

/** Renames away from one address that a lookup follows, newest first, before giving up on it. */
const FORMER_HOLDERS_READ = 8;

/**
 * The newest live record a rename moved away from this address, read from the table the kind names.
 * A deleted former holder no longer holds the address, so an older live one behind it still answers.
 */
export async function formerRecord<
  Table extends 'factions' | 'faction_families' | 'assets' | 'groups' | 'rulesets' | 'rulebooks',
>(
  ctx: Reader,
  table: Table,
  kind: Doc<'former_slugs'>['kind'],
  scope: string,
  slug: string,
  holds: (record: Doc<Table>) => boolean = (record) => !record.is_deleted
) {
  const rows = await ctx.db
    .query('former_slugs')
    .withIndex('by_kind_and_scope_and_slug', (q) => q.eq('kind', kind).eq('scope', scope).eq('slug', slug))
    .order('desc')
    .take(FORMER_HOLDERS_READ);
  for (const row of rows) {
    const id = ctx.db.normalizeId(table, row.record_id);
    const record = id && (await ctx.db.get(table, id));
    if (record && holds(record)) {
      return record;
    }
  }
  return null;
}

/**
 * The live record an address leads to.
 * Deleted rows keep their addresses, so a current holder, live or deleted, is always newer than any rename away from that address and decides alone.
 */
export async function liveAt<Row extends { is_deleted: boolean }>(
  holder: Row | null,
  former: () => Promise<Row | null>
): Promise<Row | null> {
  const row = holder ?? (await former());
  return row && !row.is_deleted ? row : null;
}

/** The live Ruleset an address leads to, also one it was renamed away from. */
export async function rulesetAt(ctx: Reader, slug: string) {
  const holder = await ctx.db
    .query('rulesets')
    .withIndex('by_slug', (q) => q.eq('slug', slug))
    .first();
  return await liveAt(holder, () => formerRecord(ctx, 'rulesets', 'ruleset', '', slug));
}
