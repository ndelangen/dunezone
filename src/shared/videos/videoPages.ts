/*
 * The addresses of the public video pages, for the pages that link them and the Worker that serves them and lists them in the sitemap.
 * It imports only types, so the Worker and the Node-run release verification can load it directly.
 */
import type { VideoCategory } from './videos';

/* Every category with a page of its own; the type holds this list to the categories there are. */
const CATEGORY_PAGES: Record<VideoCategory, true> = { teaching: true, analysis: true, play: true, announcement: true };

export const isVideoCategoryPage = (value: string): boolean => Object.hasOwn(CATEGORY_PAGES, value);

/** The id of a video at YouTube or Twitch, as the site's own links spell it. */
export const isVideoPageId = (value: string): boolean => /^(?:[\w-]{11}|\d{6,12})$/.test(value);

/**
 * The query of a video's own page, as the router should spell it.
 * The router reads a query of digits, as every Twitch id is, as a number, and wraps a string of digits in quotes.
 * Handing it the number keeps one plain address, `?v=2301234567`, for links, the sitemap and the canonical.
 */
export function videoPageSearch(sourceId: string): { v: string | number } {
  const number = Number(sourceId);
  return { v: String(number) === sourceId ? number : sourceId };
}

export const VIDEO_LANDING_PAGES = [
  '/videos',
  ...Object.keys(CATEGORY_PAGES).map((category) => `/videos?category=${category}`),
  '/videos/channels',
];
