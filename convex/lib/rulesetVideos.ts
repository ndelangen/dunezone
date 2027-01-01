import type { Id } from '../_generated/dataModel';
import type { QueryCtx } from '../types';
import { byRowRecording, videoCard } from './videoCards';
import { videoTagReader } from './videoTags';

/* How many of the newest teachings a Ruleset's page considers, and how many it shows before its link to the rest. */
const TEACHINGS_READ = 200;
const TEACHINGS_SHOWN = 12;

/**
 * The videos that teach a Ruleset, latest recording first, for its page.
 * Only videos an admin has reviewed: anyone can tag a video, and the page belongs to the Ruleset's maintainers.
 */
export async function loadRulesetTeachings(ctx: QueryCtx, rulesetId: Id<'rulesets'>) {
  const rows = await ctx.db
    .query('videos')
    .withIndex('by_category_created', (q) => q.eq('category', 'teaching'))
    .order('desc')
    .take(TEACHINGS_READ);
  const tags = videoTagReader(ctx);
  const teaches = await Promise.all(
    rows.map(
      async (video) =>
        video.reviewed_at !== undefined && (await tags.rulesets(video.rulesets)).some(({ id }) => id === rulesetId)
    )
  );
  const shown = rows
    .filter((_, nth) => teaches[nth])
    .sort(byRowRecording)
    .slice(0, TEACHINGS_SHOWN);
  return await Promise.all(shown.map((video) => videoCard(tags, video)));
}
