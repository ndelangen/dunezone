import { v } from 'convex/values';

import { parseChannelLink } from '../src/shared/videos/channels';
import { internal } from './_generated/api';
import type { Id } from './_generated/dataModel';
import { action, internalAction } from './_generated/server';
import type { ActionCtx } from './_generated/server';
import { fetchChannelPage } from './lib/channelPage';
import { ingestBaseUrl, ingestWithToken } from './lib/userImageIngest';

/**
 * Reads a channel's name and its words about itself from its own page, for the form that adds one.
 * Null when the page names no channel or cannot be reached, and for anyone signed out, banned or past their lookup budget;
 * the form then asks for the name by hand.
 */
export const lookUp = action({
  args: { link: v.string() },
  returns: v.union(v.object({ name: v.string(), about: v.string() }), v.null()),
  handler: async (ctx, args): Promise<{ name: string; about: string } | null> => {
    const link = parseChannelLink(args.link);
    if (!link) {
      return null;
    }
    const admitted: boolean = await ctx.runMutation(internal.videos.admitLookup, {}).catch(() => false);
    const page = admitted ? await fetchChannelPage(link).catch(() => null) : null;
    return page ? { name: page.name, about: page.about } : null;
  },
});

type Picture = { channelId: Id<'video_channels'>; part: 'avatar' | 'banner'; source: string };

async function copyPicture(ctx: ActionCtx, baseUrl: string, { channelId, part, source }: Picture): Promise<void> {
  const { token }: { token: string } = await ctx.runMutation(internal.ingestTokens.mint, {
    capability: { kind: 'video_channel_picture', channel_id: channelId, part },
    source_url: source,
  });
  try {
    await ingestWithToken(baseUrl, source, token);
  } catch {
    console.warn(JSON.stringify({ event: 'video-channel-picture-failed', part }));
  }
}

/* The image Worker's address, or null on a deployment without image storage, whose pages then show initials. */
function storageUrl(): string | null {
  try {
    return ingestBaseUrl();
  } catch {
    return null;
  }
}

/**
 * Copies a channel's own pictures to our storage, so the page never asks YouTube or Twitch for anything.
 * A channel someone just added has no known pictures yet: its page names the one it goes by.
 * A failure is logged and dropped: the channel is already listed, and shows its initial instead.
 */
export const copyPictures = internalAction({
  args: { channelId: v.id('video_channels') },
  returns: v.null(),
  handler: async (ctx, { channelId }): Promise<null> => {
    const baseUrl = storageUrl();
    const known: {
      link: NonNullable<ReturnType<typeof parseChannelLink>>;
      avatar: string | null;
      banner: string | null;
    } | null = await ctx.runQuery(internal.videoChannels.pictureSources, { channelId });
    if (baseUrl !== null && known !== null) {
      const avatar = known.avatar ?? (await fetchChannelPage(known.link).catch(() => null))?.picture ?? null;
      for (const [part, source] of [['avatar', avatar] as const, ['banner', known.banner] as const]) {
        if (source) {
          await copyPicture(ctx, baseUrl, { channelId, part, source });
        }
      }
    }
    return null;
  },
});
