import preview from '@sb/preview';

import { pageStoryMeta } from './storybookConfig';

/*
 * The videos pages on the Storybook database's seeded videos: real YouTube videos with sample details, one just posted and one flagged.
 */
const meta = preview.meta({
  ...pageStoryMeta,
  title: 'Videos',
  args: { path: '/videos' },
});

const phone = { viewport: { value: 'appMobile' } };

/** The videos page: the newest video large, then one sideways line per category. */
export const Shelves = meta.story({ args: { path: '/videos' } });

export const ShelvesPhone = meta.story({ args: { path: '/videos' }, globals: phone });

/** One category whole, where a shelf's "All" link leads: narrowed by language and source, ordered by added or recorded. */
export const Category = meta.story({ args: { path: '/videos?category=play' } });

/** A video: the wide screen, then one pane with what it is on the left and its chapters and what to watch next on the right. */
export const Watch = meta.story({ args: { path: '/videos/watch?v=teFtMnO17_s' } });

/** A video just posted: the notice on top, and two tags a viewer suggested marked as suggested. */
export const WatchJustPosted = meta.story({ args: { path: '/videos/watch?v=hiofWvad3vQ' } });

/** A flagged video: "This video has been flagged. An admin will have a look soon." */
export const WatchFlagged = meta.story({ args: { path: '/videos/watch?v=sLXvi9V98B0' } });

/** A video in German, with its six factions. */
export const WatchOtherLanguage = meta.story({ args: { path: '/videos/watch?v=IF-YAIOuNUk' } });

export const WatchPhone = meta.story({
  args: { path: '/videos/watch?v=hiofWvad3vQ' },
  globals: phone,
});

/** Posting a video: the link, what was detected, and optional details. It shows at once. */
export const PostAVideo = meta.story({ args: { path: '/videos/suggest' } });

/** The admin's page: flags, new videos, and suggested details to accept or decline. */
export const AdminReview = meta.story({ args: { path: '/videos/review' } });
