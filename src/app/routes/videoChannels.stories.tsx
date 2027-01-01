import preview from '@sb/preview';

import { db } from '@db/storybook';

import { pageStoryMeta } from './storybookConfig';
import { sourcePictures, withVideoTags } from './videos.stories.fixture';

const meta = preview.meta({
  ...pageStoryMeta,
  title: 'Videos/People to subscribe to',
  args: { path: '/videos/channels' },
  parameters: { ...pageStoryMeta.parameters, database: db(withVideoTags) },
  beforeEach: sourcePictures,
});

/** The channels devoted to the board game as profiles, the others as plain links by what they make, one of them not reviewed yet. */
export const Page = meta.story({});

export const PagePhone = meta.story({ globals: { viewport: { value: 'appMobile' } } });

/** Before anyone has listed a channel. */
export const Empty = meta.story({
  parameters: {
    database: db((baseline) => {
      baseline.video_channels = [];
      return baseline;
    }),
  },
});

export const AddForm = meta.story({ args: { path: '/videos/add-channel' } });
