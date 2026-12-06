import { testingPreview } from '@sb/preview';
import { expect, fn, mocked, userEvent, within } from 'storybook/test';

import { sendPlayBugReport } from '@db/playBugReports';

import { gameMeta, install, session } from './game.stories.fixture';
import { openTab } from './playing.stories.fixture';
import { productTransport } from './product.stories.fixture';

const meta = testingPreview.meta({
  ...gameMeta,
  title: 'Play/Playing',
  loaders: [
    async () => {
      await import('../../../play/table/HostedTable');
    },
  ],
});

const connectedGame = fn<(gameId: string) => void>();
const logMessage = 'Collecting diagnostics for the Bug Report story.';

export const SendsBugReportDiagnostics = meta.story({
  beforeEach: [
    install(() => {
      const transport = productTransport();
      const openSocket = transport.runtime.openSocket.bind(transport.runtime);
      transport.runtime.openSocket = (gameId) => {
        connectedGame(gameId);
        return openSocket(gameId);
      };
      return transport;
    }),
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
    console.info(logMessage);
    await userEvent.type(page.getByRole('textbox', { name: 'What went wrong?' }), 'The troop stayed behind.');
    await userEvent.click(page.getByRole('checkbox'));
    await userEvent.click(page.getByRole('button', { name: 'Send report' }));
    await expect(await page.findByText('Report sent.')).toBeVisible();

    const { revision, stage } = session.transport.snapshot;
    const sent = mocked(sendPlayBugReport).mock.calls.find(([, request]) => request.operation === 'send');
    await expect(sent?.[0]).toBe(connectedGame.mock.lastCall?.[0]);
    const request = sent?.[1];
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
    const logs = request?.operation === 'send' ? request.browser.logs : [];
    await expect(logs.some((entry) => entry.level === 'info' && entry.text === logMessage)).toBe(true);
  },
});
