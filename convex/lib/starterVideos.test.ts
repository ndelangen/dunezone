import { expect, test } from 'vite-plus/test';

import {
  NAMED_VIDEO_FACTIONS,
  NAMED_VIDEO_RULESETS,
  VIDEO_CATEGORIES,
  VIDEO_SOURCES,
  parseVideoLink,
  videoPostSchema,
} from '../../src/shared/videos/videos';
import { STARTER_VIDEOS } from './starterVideos';

const link = (video: (typeof STARTER_VIDEOS)[number]) =>
  video.source === 'youtube'
    ? `https://www.youtube.com/watch?v=${video.sourceId}`
    : `https://www.twitch.tv/videos/${video.sourceId}`;

const within = (allowed: readonly string[], names: readonly string[]) => names.every((name) => allowed.includes(name));

/* Everything a post is checked for, one answer per check. */
function checks(video: (typeof STARTER_VIDEOS)[number]): boolean[] {
  const parsed = parseVideoLink(link(video));
  return [
    within(VIDEO_SOURCES, [video.source]),
    within(VIDEO_CATEGORIES, [video.category]),
    parsed?.source === video.source,
    parsed?.sourceId === video.sourceId,
    videoPostSchema.safeParse({ ...video, summary: video.note }).success,
    within(Object.keys(NAMED_VIDEO_RULESETS), video.rulesets),
    within(Object.keys(NAMED_VIDEO_FACTIONS), video.factions),
  ];
}

test('every starter video would pass as a post', () => {
  const broken = STARTER_VIDEOS.filter((video) => checks(video).includes(false));
  expect(broken.map((video) => video.sourceId)).toEqual([]);
});

test('no starter video is listed twice', () => {
  const ids = STARTER_VIDEOS.map((video) => video.sourceId);
  expect(ids.filter((id, nth) => ids.indexOf(id) !== nth)).toEqual([]);
});
