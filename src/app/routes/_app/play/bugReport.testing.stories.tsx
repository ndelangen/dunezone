import { testingPreview } from '@sb/preview';
import { expect, mocked, userEvent, within } from 'storybook/test';

import { sendPlayBugReport } from '@db/playBugReports';

import { gameMeta, install, session } from './game.stories.fixture';
import { openTab } from './playing.stories.fixture';
import { productTransport } from './product.stories.fixture';

const meta = testingPreview.meta({
  ...gameMeta,
  title: 'Play/Bug reports on the table',
  loaders: [
    async () => {
      await import('../../../play/table/HostedTable');
    },
  ],
});

export const SendsLiveDiagnostics = meta.story({
  beforeEach: [
    install(() => productTransport()),
    () => {
      mocked(sendPlayBugReport).mockImplementation(async (_gameId, { requestId }) => ({
        requestId,
        stage: 'complete',
      }));
    },
  ],
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await openTab(page, 'Report a bug');
    await userEvent.type(page.getByRole('textbox', { name: 'What went wrong?' }), 'The troop stayed behind.');
    await userEvent.click(page.getByRole('checkbox'));
    await userEvent.click(page.getByRole('button', { name: 'Send report' }));
    await expect(await page.findByText('Report sent.')).toBeVisible();

    const { revision, stage } = session.transport.snapshot;
    const request = mocked(sendPlayBugReport).mock.calls.find(([, call]) => call.operation === 'send')?.[1];
    await expect(request).toMatchObject({
      operation: 'send',
      description: 'The troop stayed behind.',
      browser: {
        snapshot: {
          snapshot: { revision, stage },
          liveRevision: revision,
        },
        diagnostics: { clientRevision: revision, connection: 'authorized' },
      },
    });
    await expect(request?.operation === 'send' && Array.isArray(request.browser.logs)).toBe(true);
  },
});
