import preview from '@sb/preview';

import { db } from '@db/storybook';

import { pageStoryMeta } from './storybookConfig';
import { withVideoTags } from './videos.stories.fixture';

/*
 * Design round: people to subscribe to, four ways to lay out the same links.
 */
const meta = preview.meta({
  ...pageStoryMeta,
  title: 'Videos/People to subscribe to (design)',
  args: { path: '/videos/channels' },
  parameters: { ...pageStoryMeta.parameters, database: db(withVideoTags) },
});

/** One list, most videos first, with what each channel makes under its name. */
export const OneList = meta.story({ args: { path: '/videos/channels' } });

/** Names alone, in columns. */
export const NamesOnly = meta.story({ args: { path: '/videos/channels?variant=names' } });

/** Grouped by what each channel makes most. */
export const ByWhatTheyMake = meta.story({ args: { path: '/videos/channels?variant=makes' } });

/** Grouped by language. */
export const ByLanguage = meta.story({ args: { path: '/videos/channels?variant=language' } });
