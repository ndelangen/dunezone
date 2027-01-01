import { v } from 'convex/values';
import type { Infer } from 'convex/values';

import { NAMED_VIDEO_FACTIONS, NAMED_VIDEO_RULESETS, OTHER_RULESET } from '../../src/shared/videos/videos';
import type { QueryCtx } from '../types';
import { familyAt, formerFamilyAt, mergedInto } from './factionAddresses';
import { factionSharedValidator } from './factionData';
import { rulesetAt } from './formerSlugs';
import { memoised } from './memoised';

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

/* The address one of the earlier names stands for, or null for a tag stored as an id. */
const namedAddress = (names: Readonly<Record<string, string>>, stored: string) =>
  Object.hasOwn(names, stored) ? names[stored] : null;

async function factionFamily(ctx: QueryCtx, stored: string, named: string | null) {
  if (named !== null) {
    return await mergedInto(ctx, (await familyAt(ctx, named)) ?? (await formerFamilyAt(ctx, named)));
  }
  const id = ctx.db.normalizeId('faction_families', stored);
  return await mergedInto(ctx, id && (await ctx.db.get('faction_families', id)));
}

async function readFaction(ctx: QueryCtx, stored: string): Promise<FactionTag | null> {
  const named = namedAddress(NAMED_VIDEO_FACTIONS, stored);
  const family = await factionFamily(ctx, stored, named);
  if (family?.data && !family.is_deleted) {
    const { name, emblem, background } = family.data;
    return { id: family._id, name, token: { emblem, background } };
  }
  return named === null ? null : { id: stored, name: stored, token: null };
}

async function taggedRuleset(ctx: QueryCtx, stored: string, named: string | null) {
  if (named !== null) {
    return await rulesetAt(ctx, named);
  }
  const id = ctx.db.normalizeId('rulesets', stored);
  return id && (await ctx.db.get('rulesets', id));
}

async function readRuleset(ctx: QueryCtx, stored: string): Promise<RulesetTag | null> {
  if (stored === OTHER_RULESET) {
    return { id: stored, name: stored };
  }
  const named = namedAddress(NAMED_VIDEO_RULESETS, stored);
  const ruleset = await taggedRuleset(ctx, stored, named);
  if (ruleset && !ruleset.is_deleted) {
    return { id: ruleset._id, name: ruleset.name };
  }
  return named === null ? null : { id: stored, name: stored };
}

/* Reads each stored tag once per query, and drops those that lead nowhere or repeat one already read. */
function tagReader<Tag extends { id: string }>(read: (stored: string) => Promise<Tag | null>) {
  const once = memoised(read);
  return async (stored: readonly string[]): Promise<Tag[]> => {
    const tags = await Promise.all(stored.map(once));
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
