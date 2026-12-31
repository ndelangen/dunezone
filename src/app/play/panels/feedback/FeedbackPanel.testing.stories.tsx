import { testingPreview } from '@sb/preview';
import { install } from '@sinonjs/fake-timers';
import { expect, fn, mocked, userEvent } from 'storybook/test';

import { sendPlayFeedback } from '@db/playFeedback';

import { FeedbackStory, feedbackPanelMeta } from './FeedbackPanel.stories.fixture';

const meta = testingPreview.meta({
  ...feedbackPanelMeta,
  title: 'Play/Panels/Feedback',
  component: FeedbackStory,
  args: { onReportBug: fn() },
});

export const Sends = meta.story({
  beforeEach: () => {
    mocked(sendPlayFeedback).mockResolvedValue(undefined);
  },
  play: async ({ canvas }) => {
    const send = canvas.getByRole('button', { name: 'Send public feedback' });
    await expect(send).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(canvas.getByRole('radio', { name: 'Something I like' }));
    await userEvent.type(canvas.getByRole('textbox', { name: 'What do you like?' }), 'The storm.');
    await userEvent.click(send);
    await expect(await canvas.findByText('Feedback sent')).toBeVisible();
    await expect(mocked(sendPlayFeedback)).toHaveBeenCalledExactlyOnceWith({ kind: 'praise', text: 'The storm.' });
    await userEvent.click(canvas.getByRole('button', { name: 'Write more feedback' }));
    await expect(canvas.getByRole('textbox', { name: 'What would you add or change?' })).toHaveValue('');
  },
});

export const KeepsWhatWasWrittenWhenRefused = meta.story({
  beforeEach: () => {
    mocked(sendPlayFeedback).mockRejectedValue(new Error('The connection dropped.'));
  },
  play: async ({ canvas }) => {
    const field = canvas.getByRole('textbox', { name: 'What would you add or change?' });
    await userEvent.type(field, 'A second board.');
    await userEvent.click(canvas.getByRole('button', { name: 'Send public feedback' }));
    await expect(await canvas.findByText('Your feedback could not be sent. Try again in a moment.')).toBeVisible();
    await expect(field).toHaveValue('A second board.');
  },
});

export const SaysItWaitsForAConnection = meta.story({
  play: async ({ canvas }) => {
    const sent = Promise.withResolvers<void>();
    mocked(sendPlayFeedback).mockReturnValue(sent.promise);
    await userEvent.type(canvas.getByRole('textbox', { name: 'What would you add or change?' }), 'A second board.');
    const clock = install({ toFake: ['setTimeout', 'clearTimeout'], shouldClearNativeTimers: true });
    try {
      canvas.getByRole('button', { name: 'Send public feedback' }).click();
      await expect(canvas.queryByText('Waiting for a connection')).toBeNull();
      await clock.tickAsync(6000);
    } finally {
      clock.uninstall();
    }
    await expect(await canvas.findByText('Waiting for a connection')).toBeVisible();
    sent.resolve();
    await expect(await canvas.findByText('Feedback sent')).toBeVisible();
    await expect(mocked(sendPlayFeedback)).toHaveBeenCalledOnce();
  },
});

export const SendsBugsToTheirOwnReport = meta.story({
  play: async ({ args, canvas }) => {
    await userEvent.click(canvas.getByRole('radio', { name: 'Something is broken' }));
    await expect(canvas.queryByRole('textbox')).toBeNull();
    await expect(canvas.queryByRole('button', { name: 'Send public feedback' })).toBeNull();
    await userEvent.click(canvas.getByRole('button', { name: 'Report a bug' }));
    await expect(args.onReportBug).toHaveBeenCalledOnce();
  },
});
