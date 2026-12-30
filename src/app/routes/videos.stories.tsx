import preview from '@sb/preview';

import { pageStoryMeta } from './storybookConfig';

/*
 * PROTOTYPE stories (design round two, 2026-12-30): the videos pages Norbert picked, with flagging, viewer suggestions, language and recording date added.
 * They carry no play functions; the pages are throwaway and get real stories when they are built.
 */
const meta = preview.meta({
  ...pageStoryMeta,
  title: 'Videos (design)',
  args: { path: '/videos' },
});

const phone = { viewport: { value: 'appMobile' } };

/** The videos page: the newest video large, then one sideways line per category. */
export const Shelves = meta.story({ args: { path: '/videos' } });

export const ShelvesPhone = meta.story({ args: { path: '/videos' }, globals: phone });

/** One category whole, where a shelf's "All" link leads: narrowed by language and source, ordered by added or recorded. */
export const Category = meta.story({ args: { path: '/videos?category=play' } });

/** A video, details A: one pane with the tags as lines and a plus at the end of each. A teaching with chapters. */
export const WatchDetailsAOnePane = meta.story({ args: { path: '/videos/watch?v=teFtMnO17_s&details=row' } });

/** A video, details B: reading, helping and chapters on three cards. */
export const WatchDetailsBThreeCards = meta.story({ args: { path: '/videos/watch?v=teFtMnO17_s&details=card' } });

/** A video just posted: the notice on top, and two tags a viewer suggested shown with a dashed edge. */
export const WatchJustPosted = meta.story({ args: { path: '/videos/watch?v=hiofWvad3vQ&details=row' } });

/** A flagged video: "This video has been flagged. An admin will have a look soon." */
export const WatchFlagged = meta.story({ args: { path: '/videos/watch?v=sLXvi9V98B0&details=row' } });

/** A video in German, with its six factions. */
export const WatchOtherLanguage = meta.story({ args: { path: '/videos/watch?v=IF-YAIOuNUk&details=row' } });

/** Signed out: suggesting and flagging are there and ask to sign in. */
export const WatchSignedOut = meta.story({ args: { path: '/videos/watch?v=teFtMnO17_s&details=row&viewer=out' } });

export const WatchPhone = meta.story({
  args: { path: '/videos/watch?v=hiofWvad3vQ&details=row' },
  globals: phone,
});

/** Posting a video: the link, what was detected, and optional details. It shows at once. */
export const PostAVideo = meta.story({ args: { path: '/videos/suggest' } });

/** The admin's page: flags, new videos, and suggested details to accept or decline. */
export const AdminReview = meta.story({ args: { path: '/videos/review' } });
