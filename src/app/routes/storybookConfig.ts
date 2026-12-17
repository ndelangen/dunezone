import { db } from '@db/storybook';

import { StorybookPage, syncPreviewFrameHash } from './storybook';

export const pageStoryMeta = {
  component: StorybookPage,
  args: { path: '/' },
  beforeEach: syncPreviewFrameHash,
  globals: { backgrounds: { value: 'dark', grid: false } },
  parameters: {
    controls: { disable: true },
    layout: 'fullscreen' as const,
    database: db((baseline) => baseline),
  },
};
