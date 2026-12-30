import type { VideoCategory, VideoSource } from './videos';

/*
 * The videos an admin can add in one go from the review page, so the section does not open empty.
 * Every one is a real, public video, with its details read from its source on the day it was listed.
 * An entry already on the site is skipped, so the list can grow and be added again.
 */
export type StarterVideo = Readonly<{
  source: VideoSource;
  sourceId: string;
  title: string;
  channel: string;
  category: VideoCategory;
  minutes: number;
  recordedOn: string;
  language: string;
  rulesets: readonly string[];
  factions: readonly string[];
  note: string;
}>;

export const STARTER_VIDEOS: readonly StarterVideo[] = [];
