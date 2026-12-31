import preview from '@sb/preview';

import { feedbackPath, playerFeedback } from './adminFeedback.stories.fixture';
import { pageStoryMeta } from './storybookConfig';

const meta = preview.meta({ title: 'Admin/Player feedback', ...pageStoryMeta });

export const Messages = meta.story({ args: { path: feedbackPath }, parameters: playerFeedback });

export const NothingYet = meta.story({ args: { path: feedbackPath } });
