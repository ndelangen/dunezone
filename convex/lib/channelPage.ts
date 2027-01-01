import { CHANNEL_ABOUT_MAX, CHANNEL_NAME_MAX, channelUrl } from '../../src/shared/videos/channels';
import type { ChannelLink } from '../../src/shared/videos/channels';

/*
 * Reads what a channel's own page says about it, from the tags every link preview uses.
 * YouTube and Twitch have no open lookup for a channel, and their pages carry these for anyone.
 */

export type ChannelPage = Readonly<{ name: string; about: string; picture: string | null }>;

/* The picture servers of the two sources: an address anywhere else is never fetched. */
const PICTURE_HOSTS = ['yt3.googleusercontent.com', 'yt3.ggpht.com', 'static-cdn.jtvnw.net'];

/* A page is read no further than this; its tags stand well before. */
const PAGE_MAX_CHARS = 2_000_000;

/** Whether an address is a picture on one of the sources' own servers. */
export function isChannelPicture(address: string): boolean {
  try {
    const url = new URL(address);
    return url.protocol === 'https:' && PICTURE_HOSTS.includes(url.hostname);
  } catch {
    return false;
  }
}

const ENTITIES: Readonly<Record<string, string>> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>' };

/* The words behind a tag's escapes; a number that names no character reads as nothing. */
function unescaped(text: string): string {
  return text.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|(amp|quot|apos|lt|gt));/gi, (_, decimal, hex, name) => {
    if (name) {
      return ENTITIES[name.toLowerCase()];
    }
    const code = decimal ? Number.parseInt(decimal, 10) : Number.parseInt(hex, 16);
    return code <= 0x10_ff_ff ? String.fromCodePoint(code) : '';
  });
}

/* One of a page's preview tags, whichever way round its attributes stand. */
function previewTag(html: string, property: string): string {
  const named = new RegExp(`<meta\\b[^>]*\\bproperty="og:${property}"[^>]*>`, 'i').exec(html)?.[0] ?? '';
  const content = /\bcontent="([^"]*)"/i.exec(named)?.[1] ?? '';
  return unescaped(content).replace(/\s+/g, ' ').trim();
}

/* What the sources write where a channel said nothing about itself. */
const SOURCE_FILLER = [/^share your videos with friends/i, /streams live on twitch/i];

/** The name, words and picture in a channel's page, or null when it does not name one. */
export function readChannelPage(html: string): ChannelPage | null {
  const name = previewTag(html, 'title').replace(/ - (Twitch|YouTube)$/, '');
  if (name === '' || name === 'Twitch' || name === 'YouTube') {
    return null;
  }
  const about = previewTag(html, 'description');
  /* YouTube gives its picture far larger than the page draws it. */
  const picture = previewTag(html, 'image').replace(/=s\d+-/, '=s240-');
  return {
    name: name.slice(0, CHANNEL_NAME_MAX),
    about: SOURCE_FILLER.some((filler) => filler.test(about)) ? '' : about.slice(0, CHANNEL_ABOUT_MAX),
    picture: isChannelPicture(picture) ? picture : null,
  };
}

/** Fetches a channel's page at its source and reads it; null when there is no such channel. */
export async function fetchChannelPage(link: ChannelLink): Promise<ChannelPage | null> {
  const response = await fetch(channelUrl(link), {
    /* YouTube asks a European visitor about cookies before showing any page; this is that question answered with no. */
    headers: { 'Accept-Language': 'en', Cookie: 'SOCS=CAI' },
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    await response.body?.cancel();
    return null;
  }
  return readChannelPage((await response.text()).slice(0, PAGE_MAX_CHARS));
}
