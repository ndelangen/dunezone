import { expect, test } from 'vite-plus/test';

import type { FlowReport } from './hosted-play-summary';
import { reportRow } from './hosted-play-summary';

const report: FlowReport = {
  flow: 'battles',
  startedAt: '2027-01-01T00:00:00.900Z',
  finishedAt: '2027-01-01T00:01:05.100Z',
  milestones: { play: 12.5 },
  renderer: { kind: 'webgl2' },
  chromium: { build: '149.0' },
};

test('a passing flow shows its times, renderer and browser', () => {
  expect(reportRow(report)).toBe('| battles | pass | 65 | 12.5 | webgl2 | 149.0 |  |  |');
  expect(reportRow({ ...report, milestones: {}, renderer: null, chromium: null })).toContain('|  | not read |  |');
});

test('a failing flow names the source line, the last check, and its message on one short line', () => {
  const failure = {
    at: 'check (/work/scripts/verify-hosted-play-browser.ts:120:5)',
    afterCheck: 'Turn 1 | ready',
    message: `Expected\n  a | b ${'x'.repeat(300)}`,
  };
  const cells = reportRow({ ...report, failure }).split(' | ');
  expect(cells[1]).toBe('fail');
  expect(cells[6]).toBe('scripts/verify-hosted-play-browser.ts:120, after "Turn 1 / ready"');
  expect(cells[7]).toMatch(/^Expected a \/ b x+\.\.\. \|$/);
  expect(cells[7]).toHaveLength(202);
});
