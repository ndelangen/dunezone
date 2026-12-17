import { testingPreview } from '@sb/preview';
import { bugReportIdSchema } from '@shared/play/bugReports';
import type { BugReportProgress } from '@shared/play/bugReports';
import { install } from '@sinonjs/fake-timers';
import { expect, fn, mocked, userEvent, waitFor } from 'storybook/test';
import type { within } from 'storybook/test';

import { sendPlayBugReport } from '@db/playBugReports';

import { BugReportStory, gameId, reportBrowser } from './BugReport.stories.fixture';

const meta = testingPreview.meta({ title: 'Play/Panels/Bug reports', component: BugReportStory });
const issueUrl = 'https://github.com/ndelangen/dunezone/issues/1';

function sends() {
  return mocked(sendPlayBugReport).mock.calls.filter(([, request]) => request.operation === 'send');
}

async function submit(canvas: ReturnType<typeof within>, description: string) {
  await userEvent.type(canvas.getByRole('textbox', { name: 'What went wrong?' }), description);
  await userEvent.click(canvas.getByRole('button', { name: 'Send public report' }));
}

export const RequiresADescription = meta.story({
  play: async ({ canvas }) => {
    const send = canvas.getByRole('button', { name: 'Send public report' });
    await expect(send).toHaveAttribute('aria-disabled', 'true');
    await userEvent.type(canvas.getByRole('textbox', { name: 'What went wrong?' }), 'The troop stayed behind.');
    await expect(send).not.toHaveAttribute('aria-disabled', 'true');
  },
});

export const ShowsWhatIsAttached = meta.story({
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: "What's attached" }));
    /* The list slides open, so it is visible only once the slide has run. */
    await waitFor(() => expect(canvas.getByText('Apple M2')).toBeVisible());
    await expect(canvas.getByText('Full, including hidden cards')).toBeVisible();
  },
});

export const Sends = meta.story({
  beforeEach: () => {
    mocked(sendPlayBugReport).mockImplementation(async (_gameId, { operation, requestId }) =>
      operation === 'send' ? { requestId, stage: 'creating' } : { requestId, stage: 'complete', issueUrl }
    );
  },
  play: async ({ canvas }) => {
    const clock = install({ toFake: ['setInterval', 'clearInterval'], shouldClearNativeTimers: true });
    try {
      await submit(canvas, 'The troop stayed behind.');
      await expect(canvas.getByRole('status')).toHaveTextContent('Creating the GitHub issue...');
      await expect(mocked(sendPlayBugReport)).toHaveBeenCalledWith(
        gameId,
        expect.objectContaining({ operation: 'send', description: 'The troop stayed behind.', browser: reportBrowser })
      );

      const requestId = sends()[0]?.[1].requestId;
      await expect(bugReportIdSchema.safeParse(requestId).success).toBe(true);
      await clock.tickAsync(1500);
      await expect(await canvas.findByRole('link', { name: 'Open GitHub issue' })).toHaveAttribute('href', issueUrl);
      await expect(mocked(sendPlayBugReport)).toHaveBeenLastCalledWith(gameId, { operation: 'status', requestId });
    } finally {
      clock.uninstall();
    }
  },
});

export const WritesAnotherAfterFailure = meta.story({
  play: async ({ canvas }) => {
    const status = Promise.withResolvers<BugReportProgress>();
    mocked(sendPlayBugReport).mockImplementation(async (_gameId, { operation, requestId }) => {
      return operation === 'status'
        ? status.promise
        : { requestId, stage: 'failed', message: 'The report could not be sent. Your description is still here.' };
    });
    await submit(canvas, 'The troop did not move.');
    await expect(
      await canvas.findByText('The report could not be sent. Your description is still here.')
    ).toBeVisible();
    await expect(canvas.getByRole('textbox', { name: 'What went wrong?' })).toHaveValue('The troop did not move.');
    const first = sends()[0]![1];
    await userEvent.click(canvas.getByRole('button', { name: 'Check report status' }));
    await expect(mocked(sendPlayBugReport)).toHaveBeenLastCalledWith(gameId, {
      operation: 'status',
      requestId: first.requestId,
    });
    await userEvent.click(canvas.getByRole('button', { name: 'Write another report' }));
    status.resolve({ requestId: first.requestId, stage: 'complete', issueUrl });
    await submit(canvas, 'The troop is still stuck.');
    await waitFor(() => expect(sends()).toHaveLength(2));
    const second = sends()[1]?.[1];
    await expect(second).toMatchObject({ description: 'The troop is still stuck.' });
    await expect(second?.requestId).not.toBe(first.requestId);
  },
});

export const RetriesTheSameReport = meta.story({
  args: { collectBrowser: fn(() => reportBrowser) },
  beforeEach: () => {
    mocked(sendPlayBugReport)
      .mockRejectedValueOnce(new Error('The connection dropped.'))
      .mockImplementation(async (_gameId, { requestId }) => ({ requestId, stage: 'complete', issueUrl }));
  },
  play: async ({ args, canvas }) => {
    const collectBrowser = mocked(args.collectBrowser!);
    collectBrowser.mockReturnValue(reportBrowser);
    await submit(canvas, 'The troop did not move.');
    await expect(await canvas.findByText('The connection dropped.')).toBeVisible();
    collectBrowser.mockReturnValue({ ...reportBrowser, droppedLogs: 1 });
    await userEvent.click(canvas.getByRole('button', { name: 'Retry sending report' }));
    await expect(await canvas.findByRole('link', { name: 'Open GitHub issue' })).toHaveAttribute('href', issueUrl);
    await expect(sends()).toHaveLength(2);
    await expect(sends()[0]?.[1]).toMatchObject({ browser: reportBrowser });
    await expect(sends()[1]).toEqual(sends()[0]);
    await expect(collectBrowser).toHaveBeenCalledTimes(1);
  },
});
