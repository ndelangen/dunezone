import { z } from 'zod';

import { VIDEO_CATEGORIES, isVideoLanguage } from './videos';
import type { VideoSource } from './videos';

/*
 * What the page of people to subscribe to means by a channel, shared by the backend and the pages.
 * A channel is someone's own page on YouTube or Twitch: the site stores who they are and what they make, and links there.
 */

export const CHANNEL_NAME_MAX = 100;
export const CHANNEL_ABOUT_MAX = 300;
const CHANNEL_LANGUAGES_MAX = 6;

/** A channel at its source: `path` is what follows the source's address, such as `@shutupandsitdown` or a Twitch name. */
export type ChannelLink = Readonly<{ source: VideoSource; path: string }>;

const YOUTUBE_HANDLE = /^@[^\s/?#@]{3,100}$/u;
const YOUTUBE_KEPT_PATHS: Readonly<Record<string, RegExp>> = {
  channel: /^UC[\w-]{22}$/,
  c: /^[^\s/?#]{1,100}$/u,
  user: /^\w{1,40}$/,
};
const TWITCH_NAME = /^\w{3,25}$/;
/* Words that stand where a channel's name would on Twitch, but open a page of Twitch's own. */
const TWITCH_PAGES = ['directory', 'downloads', 'jobs', 'search', 'settings', 'store', 'subscriptions', 'videos'];

function youtubeChannel([first = '', second = '']: readonly string[]): string | null {
  if (YOUTUBE_HANDLE.test(first)) {
    return first;
  }
  const kept = Object.hasOwn(YOUTUBE_KEPT_PATHS, first) ? YOUTUBE_KEPT_PATHS[first] : undefined;
  return kept?.test(second) ? `${first}/${second}` : null;
}

function twitchChannel([name = '']: readonly string[]): string | null {
  const login = name.toLowerCase();
  return TWITCH_NAME.test(login) && !TWITCH_PAGES.includes(login) ? login : null;
}

/* The address someone typed or pasted, with or without its `https://`, or null when it is not one. */
function readAddress(input: string): URL | null {
  const typed = input.trim();
  try {
    const url = new URL(/^[a-z]+:\/\//i.test(typed) ? typed : `https://${typed}`);
    return ['https:', 'http:'].includes(url.protocol) ? url : null;
  } catch {
    return null;
  }
}

/* The parts of an address's path as they read, or none when its escapes are broken. */
function pathParts(url: URL): string[] {
  try {
    return url.pathname.split('/').filter(Boolean).map(decodeURIComponent);
  } catch {
    return [];
  }
}

/* Each source, the site it lives on and how its addresses name a channel. */
const READERS = [
  { source: 'youtube', host: 'youtube.com', read: youtubeChannel },
  { source: 'twitch', host: 'twitch.tv', read: twitchChannel },
] as const;

/** Reads a pasted address as a YouTube or Twitch channel, or null when it is neither. */
export function parseChannelLink(input: string): ChannelLink | null {
  const url = readAddress(input);
  const reader = url && READERS.find(({ host }) => host === url.hostname.replace(/^(www|m)\./, ''));
  const path = reader ? reader.read(pathParts(url)) : null;
  return reader && path !== null ? { source: reader.source, path } : null;
}

/** Where a channel lives at its source. */
export function channelUrl({ source, path }: ChannelLink): string {
  const home = source === 'youtube' ? 'https://www.youtube.com' : 'https://www.twitch.tv';
  return `${home}/${path.split('/').map(encodeURIComponent).join('/').replace(/^%40/, '@')}`;
}

/** The one key a channel is stored under: capitals do not tell two channels apart, except in YouTube's own channel ids. */
export function channelKey({ source, path }: ChannelLink): string {
  return `${source}:${path.startsWith('channel/') ? path : path.toLowerCase()}`;
}

/** What a listed channel's details must be, checked by the form and again by the backend; the messages are for the person adding it. */
export const channelDetailsSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'A channel needs a name.')
    .max(CHANNEL_NAME_MAX, `Keep the name under ${CHANNEL_NAME_MAX} characters.`),
  about: z.string().trim().max(CHANNEL_ABOUT_MAX, `Keep the description under ${CHANNEL_ABOUT_MAX} characters.`),
  makes: z
    .array(z.enum(VIDEO_CATEGORIES))
    .min(1, 'Pick what the channel makes about Dune.')
    .transform((kinds) => [...new Set(kinds)]),
  languages: z
    .array(z.string().refine(isVideoLanguage, 'Pick a language from the list.'))
    .min(1, 'Pick the language the channel speaks.')
    .max(CHANNEL_LANGUAGES_MAX, `Pick at most ${CHANNEL_LANGUAGES_MAX} languages.`)
    .transform((languages) => [...new Set(languages)]),
});
