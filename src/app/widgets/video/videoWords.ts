import type { VideoCategory, VideoSource } from '@shared/videos/videos';

import type { Video } from '@db/videos';

/* The words every place that lists videos shares: each category's names and what it holds, in the order the shelves stand. */
export const CATEGORIES: readonly Readonly<{ id: VideoCategory; label: string; one: string; about: string }>[] = [
  {
    id: 'teaching',
    label: 'Teachings',
    one: 'Teaching',
    about: 'Learn the rules, from your first game to the advanced game.',
  },
  {
    id: 'analysis',
    label: 'Analysis',
    one: 'Analysis',
    about: 'Strategy, factions and reviews, for players who know the rules.',
  },
  {
    id: 'play',
    label: 'Plays',
    one: 'Play',
    about: 'Whole games at real and online tables, to watch from start to finish.',
  },
  {
    id: 'announcement',
    label: 'Announcements',
    one: 'Announcement',
    about: 'News from Dune Zone and the community: releases, events and tournaments.',
  },
];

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
