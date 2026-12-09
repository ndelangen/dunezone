import type { BugReportBrowser, BugReportEnvironment } from '@shared/play/bugReports';

import type { AttachedPreview } from './AttachedFacts';
import { useBugReport } from './BugReport';

export const gameId = 'bug-report-story';

/** A laptop a player might report from: Chrome on a MacBook, with a few game menu choices changed. */
const reportEnvironment: BugReportEnvironment = {
  browser: 'Chrome 131',
  os: 'macOS 15',
  screen: [1512, 982],
  colorScheme: 'dark',
  reducedMotion: false,
  pointer: 'fine',
  touchPoints: 0,
  cores: 8,
  memoryGb: 8,
  timeZone: 'Europe/Amsterdam',
  webgl: { version: 'WebGL 2.0', vendor: 'Apple', renderer: 'Apple M2' },
  build: '2026.12.09-4f1c2ab',
  page: '/play/bug-report-story',
  settings: {
    'Interface size': '110%',
    'Board skin': 'GF9',
    'Planet shading': true,
    'Pointer names': true,
    'Panel dock': false,
    'Camera follows phase': true,
    'Table lighting': 1.2,
    'Chat notifications': true,
  },
};

const reportLogs: BugReportBrowser['logs'] = [
  { at: '2026-12-09T19:42:03.120Z', level: 'info', text: 'Table connected at revision 7.' },
  { at: '2026-12-09T19:44:51.774Z', level: 'warn', text: 'Texture storm-marker took 2140 ms to load.' },
  {
    at: '2026-12-09T19:45:10.008Z',
    level: 'error',
    text: "TypeError: Cannot read properties of undefined (reading 'position') at movePiece",
  },
];

export const reportBrowser: BugReportBrowser = {
  snapshot: { liveRevision: 7 },
  conversations: {},
  logs: reportLogs,
  droppedLogs: 0,
  diagnostics: {
    clientRevision: 7,
    connection: 'authorized',
    viewport: [1512, 860],
    pixelRatio: 2,
    language: 'en',
    userAgent: 'Storybook',
    online: true,
  },
  environment: reportEnvironment,
};

const reportPreview: AttachedPreview = {
  environment: reportEnvironment,
  logs: reportLogs,
  pixelRatio: reportBrowser.diagnostics.pixelRatio,
};

/** The story supplies the diagnostics fixture while this component mounts the report in a panel-width container. */
export function BugReportStory({ collectBrowser = () => reportBrowser }: { collectBrowser?: () => BugReportBrowser }) {
  const report = useBugReport(gameId, collectBrowser, () => reportPreview);
  return <div style={{ maxWidth: '28rem' }}>{report}</div>;
}
