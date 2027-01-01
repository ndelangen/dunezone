import type { VideoCategory } from '../../src/shared/videos/videos';
import starterChannels from './starterChannels.json';

/*
 * The channels an admin can list in one go from the review page, so the page of people to subscribe to does not open empty.
 * Every one has made at least one video about the board game, and its details are its own, read on the day it was listed.
 * An entry already on the site is skipped, so the list can grow and be added again.
 */
export type StarterChannel = Readonly<{
  link: string;
  name: string;
  about: string;
  languages: readonly string[];
  /** What it makes about Dune, most of it first. */
  makes: readonly VideoCategory[];
  dedicated: boolean;
  /** Its own pictures at their source; some channels have no strip. */
  avatar: string;
  banner: string | null;
  /** The address of the profile of the person behind it, for the ones known to be on Dune Zone. */
  profile?: string;
}>;

/* The list lives in a data file beside this one; the test beside it checks every entry as an added channel would be. */
export const STARTER_CHANNELS = starterChannels as readonly StarterChannel[];
