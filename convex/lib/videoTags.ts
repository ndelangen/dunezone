import { v } from 'convex/values';
import type { Infer } from 'convex/values';

import { NAMED_VIDEO_FACTIONS, NAMED_VIDEO_RULESETS, OTHER_RULESET } from '../../src/shared/videos/videos';
import type { QueryCtx } from '../types';
import { familyAt, mergedInto } from './factionAddresses';
import { factionSharedValidator } from './factionData';

/*
 * The factions and Rulesets a video is tagged with.
 * A tag is stored as the id of a Faction or Ruleset, or as one of the names the starter list and the first posts used;
 * both read back as the live record, so a tag follows a rename or a merge, and two ways of naming one faction are one tag.
 */

export const videoFactionTagValidator = v.object({
  id: v.string(),
  name: v.string(),
  /** What its token is drawn from; null for a base faction the site does not hold, whose token the page knows. */
  token: v.union(factionSharedValidator.pick('emblem', 'background'), v.null()),
});
export const videoRulesetTagValidator = v.object({ id: v.string(), name: v.string() });

type FactionTag = Infer<typeof videoFactionTagValidator>;
type RulesetTag = Infer<typeof videoRulesetTagValidator>;

async function readFaction(ctx: QueryCtx, stored: string): Promise<FactionTag | null> {
  const named = Object.hasOwn(NAMED_VIDEO_FACTIONS, stored) ? NAMED_VIDEO_FACTIONS[stored] : null;
  const id = named === null ? ctx.db.normalizeId('faction_families', stored) : null;
  const found = named === null ? id && (await ctx.db.get('faction_families', id)) : await familyAt(ctx, named);
  const family = await mergedInto(ctx, found);
  if (family?.data && !family.is_deleted) {
    const { name, emblem, background } = family.data;
    return { id: family._id, name, token: { emblem, background } };
  }
  return named === null ? null : { id: stored, name: stored, token: null };
}

async function readRuleset(ctx: QueryCtx, stored: string): Promise<RulesetTag | null> {
  if (stored === OTHER_RULESET) {
    return { id: stored, name: stored };
  }
  const named = Object.hasOwn(NAMED_VIDEO_RULESETS, stored) ? NAMED_VIDEO_RULESETS[stored] : null;
  const id = named === null ? ctx.db.normalizeId('rulesets', stored) : null;
  const ruleset =
    named === null
      ? id && (await ctx.db.get('rulesets', id))
      : await ctx.db
          .query('rulesets')
          .withIndex('by_slug', (q) => q.eq('slug', named))
          .first();
  if (ruleset && !ruleset.is_deleted) {
    return { id: ruleset._id, name: ruleset.name };
  }
  return named === null ? null : { id: stored, name: stored };
}

/* Reads each stored tag once per query, and drops those that lead nowhere or repeat one already read. */
function tagReader<Tag extends { id: string }>(read: (stored: string) => Promise<Tag | null>) {
  const known = new Map<string, Promise<Tag | null>>();
  return async (stored: readonly string[]): Promise<Tag[]> => {
    const tags = await Promise.all(
      stored.map((value) => {
        const tag = known.get(value) ?? read(value);
        known.set(value, tag);
        return tag;
      })
    );
    const live = tags.filter((tag) => tag !== null);
    return [...new Map(live.map((tag) => [tag.id, tag])).values()];
  };
}

/** Reads the tags of the videos one query answers with, sharing what they have in common. */
export function videoTagReader(ctx: QueryCtx) {
  return {
    factions: tagReader((stored) => readFaction(ctx, stored)),
    rulesets: tagReader((stored) => readRuleset(ctx, stored)),
  };
}

export type VideoTagReader = ReturnType<typeof videoTagReader>;
