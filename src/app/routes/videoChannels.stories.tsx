import preview from '@sb/preview';

import { db } from '@db/storybook';

import { pageStoryMeta } from './storybookConfig';
import { withVideoTags } from './videos.stories.fixture';

/*
 * Design round: people to subscribe to, by what they make.
 */
const meta = preview.meta({
  ...pageStoryMeta,
  title: 'Videos/People to subscribe to (design)',
  args: { path: '/videos/channels' },
  parameters: { ...pageStoryMeta.parameters, database: db(withVideoTags) },
  /* YouTube's picture server turns away requests that name localhost; the real page will serve its own copies. */
  beforeEach: () => {
    const policy = document.createElement('meta');
    policy.name = 'referrer';
    policy.content = 'no-referrer';
    document.head.append(policy);
    return () => policy.remove();
  },
});

/** A section per kind of video, each channel a tile with its own profile. */
export const ByWhatTheyMake = meta.story({ args: { path: '/videos/channels' } });

export const ByWhatTheyMakePhone = meta.story({
  args: { path: '/videos/channels' },
  globals: { viewport: { value: 'appMobile' } },
});
