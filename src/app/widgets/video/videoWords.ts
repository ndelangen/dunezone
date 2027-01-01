import type { VideoCategory, VideoSource } from '@shared/videos/videos';

import type { Video } from '@db/videos';

type CategoryWords = Readonly<{
  id: VideoCategory;
  label: string;
  one: string;
  about: string;
  /** The heading of the category's own page, in the words people search for. */
  title: string;
  /** What a search result says: its title, and the text under it. */
  search: Readonly<{ name: string; description: string }>;
}>;

/* The words every place that lists videos shares: each category's names and what it holds, in the order the shelves stand. */
export const CATEGORIES: readonly CategoryWords[] = [
  {
    id: 'teaching',
    label: 'Teachings',
    one: 'Teaching',
    about: 'Learn the rules, from your first game to the advanced game.',
    title: 'How to play the Dune board game',
    search: {
      name: 'How to play the Dune board game: video tutorials',
      description:
        "Learn how to play Gale Force Nine's Dune board game with video tutorials that teach the rules, from setup and your first game to the advanced game.",
    },
  },
  {
    id: 'analysis',
    label: 'Analysis',
    one: 'Analysis',
    about: 'Strategy, factions and reviews, for players who know the rules.',
    title: 'Dune board game strategy',
    search: {
      name: 'Dune board game strategy, faction guides and reviews',
      description:
        "Strategy videos for Gale Force Nine's Dune board game: faction guides, bidding, battles, alliances and reviews, for players who know the rules.",
    },
  },
  {
    id: 'play',
    label: 'Plays',
    one: 'Play',
    about: 'Whole games at real and online tables, to watch from start to finish.',
    title: 'Dune board game playthroughs',
    search: {
      name: 'Dune board game playthroughs: full games to watch',
      description:
        "Watch full playthroughs of Gale Force Nine's Dune board game, at real and online tables, from the opening storm to the last battle.",
    },
  },
  {
    id: 'announcement',
    label: 'Announcements',
    one: 'Announcement',
    about: 'News from Dune Zone and the community: releases, events and tournaments.',
    title: 'Dune board game news',
    search: {
      name: 'Dune board game news: releases, events and tournaments',
      description:
        "News videos about Gale Force Nine's Dune board game: new expansions and editions, events, tournaments and Dune Zone releases.",
    },
  },
];

/** The videos page as the step above every other video page, in the trail a search result shows. */
export const VIDEOS_CRUMB = { name: 'Videos', pathname: '/videos' };

export const categoryOf = (video: Pick<Video, 'category'>) =>
  CATEGORIES.find((category) => category.id === video.category) ?? CATEGORIES[0];

/** "3 h 32 min" for a long video, "34 min" for a short one. */
export function lengthOf(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) {
    return `${rest} min`;
  }
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

export const sourceName = (source: VideoSource): string => (source === 'youtube' ? 'YouTube' : 'Twitch');
