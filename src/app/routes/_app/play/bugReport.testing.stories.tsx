import { testingPreview } from '@sb/preview';
import { TABLE_PHASES } from '@shared/play/phases';
import { expect, fn, mocked, userEvent, within } from 'storybook/test';

import { sendPlayBugReport } from '@db/playBugReports';

import { WAIT } from './controls.stories.fixture';
import { gameMeta, install, session } from './game.stories.fixture';
import { playingSnapshot, productTransport } from './product.stories.fixture';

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
    /* The game menu is the way in. */
    await userEvent.click(await page.findByRole('button', { name: 'Game menu' }));
    await userEvent.click(await page.findByRole('menuitem', { name: 'Report a bug' }));
    console.info(logMessage);
    await userEvent.type(page.getByRole('textbox', { name: 'What went wrong?' }), 'The troop stayed behind.');
    const revision = 42;
    /* Refresh the report on turn 2. Storm would replace it with Phase when both side panels are pinned. */
    const phase = TABLE_PHASES.length + TABLE_PHASES.findIndex(({ id }) => id === 'revival');
    session.transport.deliver(session.transport.view({ ...playingSnapshot(), revision, phase }));
    await expect(await page.findByText('Turn 2 of 10', { exact: true })).toBeVisible();
    await userEvent.click(await page.findByRole('button', { name: 'Send public report' }, WAIT));
    await expect(await page.findByText('Report sent.', {}, WAIT)).toBeVisible();

    const sent = mocked(sendPlayBugReport).mock.calls.find(([, request]) => request.operation === 'send');
    await expect(sent?.[0]).toBe(connectedGame.mock.lastCall?.[0]);
    const request = sent?.[1];
    await expect(request).toMatchObject({
      operation: 'send',
      description: 'The troop stayed behind.',
      browser: {
        snapshot: {
          snapshot: { revision, phase, stage: 'play' },
          liveRevision: revision,
        },
        diagnostics: { clientRevision: revision, connection: 'authorized' },
        environment: { settings: { 'Panel dock': expect.any(Boolean) } },
      },
    });
    const logs = request?.operation === 'send' ? request.browser.logs : [];
    await expect(logs.some((entry) => entry.level === 'info' && entry.text === logMessage)).toBe(true);
  },
});

/** The game menu opens the feedback Panel, and its "Something is broken" leads on to the bug report. */
export const FeedbackLeadsBugsToTheReport = meta.story({
  beforeEach: install(() => productTransport()),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await userEvent.click(await page.findByRole('button', { name: 'Game menu' }));
    await userEvent.click(await page.findByRole('menuitem', { name: 'Send feedback' }));
    await userEvent.click(await page.findByRole('radio', { name: 'Something is broken' }, WAIT));
    await userEvent.click(page.getByRole('button', { name: 'Report a bug' }));
    await expect(await page.findByRole('textbox', { name: 'What went wrong?' }, WAIT)).toBeVisible();
  },
});
