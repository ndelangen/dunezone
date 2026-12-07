import type { BugReportBrowser } from '@shared/play/bugReports';

import { useBugReport } from './BugReport';

export const gameId = 'bug-report-story';

export const reportBrowser: BugReportBrowser = {
  snapshot: { liveRevision: 7 },
  conversations: {},
  logs: [],
  droppedLogs: 0,
  diagnostics: {
    clientRevision: 7,
    connection: 'authorized',
    viewport: [1200, 900],
    pixelRatio: 1,
    language: 'en',
    userAgent: 'Storybook',
    online: true,
  },
};

/** The story supplies the diagnostics fixture while this component mounts the report in a panel-width container. */
export function BugReportStory({ collectBrowser = () => reportBrowser }: { collectBrowser?: () => BugReportBrowser }) {
  const report = useBugReport(gameId, collectBrowser);
  return <div style={{ maxWidth: '28rem' }}>{report}</div>;
}
