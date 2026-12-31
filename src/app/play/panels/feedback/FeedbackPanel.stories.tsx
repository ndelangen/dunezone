import preview from '@sb/preview';
import { fn, userEvent } from 'storybook/test';

import { FeedbackStory, feedbackPanelMeta } from './FeedbackPanel.stories.fixture';

const meta = preview.meta({
  ...feedbackPanelMeta,
  title: 'Play/Panels/Feedback',
  component: FeedbackStory,
  args: { onReportBug: fn() },
});

/** A kind picked and its question under it. */
export const Form = meta.story({});

/** "Something is broken" swaps the field for the way to the bug report. */
export const SomethingBroken = meta.story({
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('radio', { name: 'Something is broken' }));
  },
});
