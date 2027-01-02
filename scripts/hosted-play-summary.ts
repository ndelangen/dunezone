/*
 * Writes the hosted play summary table: one row for each of the shard's flows, and one for the protocol verifier where it runs, even when the run stopped before reaching them.
 * `.github/actions/hosted-play-summary` runs it from the repository root, with HEADING, SHARD and PROTOCOL_VERIFIER in the environment.
 * The table also goes to the job log, so a shard's rows can be read without the run page.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { addSummary, required } from './lib/github-actions';
import { flowsInShard } from './verify-hosted-flows';

const OUT = 'test-results/hosted-play';
const COLUMNS = ['Flow', 'Result', 'Seconds', 'Play at (s)', 'Renderer', 'Chromium', 'Failing step', 'Error'];
const MESSAGE_LENGTH = 200;

/** What the table reads of the report `verify-hosted-play-browser.ts` writes. */
export type FlowReport = {
  flow: string;
  startedAt: string;
  finishedAt: string;
  milestones?: { play?: number };
  renderer?: { kind?: string } | null;
  chromium?: { build?: string } | null;
  failure?: { message?: string; at?: string; afterCheck?: string } | null;
};

function row(cells: readonly (string | number)[]): string {
  return `| ${cells.map((cell) => String(cell).replaceAll('|', '/')).join(' | ')} |`;
}

/** A row for a flow that left no report to read. */
function gap(flow: string, result: string, error = ''): string {
  return row([flow, result, '', '', '', '', '', error]);
}

function seconds(time: string): number {
  const value = Math.floor(Date.parse(time) / 1000);
  if (Number.isNaN(value)) {
    throw new Error(`${time} is not a time`);
  }
  return value;
}

/** The report's message on one line: an assertion's first line only says what kind of comparison failed. */
function oneLine(message: string): string {
  const line = message.split(/\s+/).filter(Boolean).join(' ');
  return line.length > MESSAGE_LENGTH ? `${line.slice(0, MESSAGE_LENGTH - 3)}...` : line;
}

/**
 * The row of a flow's report.
 * The renderer is the kind its first table drew with, and the Chromium build the one that ran it.
 * Play at is the flow's seconds to Turn 1 from the report's milestones, blank for a flow that never reached it.
 * A failed flow's report names only the checks that passed, so its failing step is the source line the driver recorded for the error and the check it passed last.
 */
export function reportRow({
  flow,
  startedAt,
  finishedAt,
  milestones,
  renderer,
  chromium,
  failure,
}: FlowReport): string {
  const source = /(?:scripts\/)?verify-hosted-[^/:() ]+:\d+/.exec(failure?.at ?? '')?.[0];
  const step = [source, `after "${failure?.afterCheck}"`].filter(Boolean).join(', ');
  return row([
    flow,
    failure ? 'fail' : 'pass',
    seconds(finishedAt) - seconds(startedAt),
    milestones?.play ?? '',
    renderer?.kind ?? 'not read',
    chromium?.build ?? '',
    failure ? step : '',
    failure ? oneLine(failure.message ?? '') : '',
  ]);
}

function flowRow(flow: string): string {
  const log = path.join(OUT, `${flow}.log`);
  if (!existsSync(log)) {
    return gap(flow, 'did not run', 'see the run step');
  }
  /* A flow the launcher stops at its budget still writes a report; the launcher adds a process failure if the child left it clean. */
  const report = [...readFileSync(log, 'utf8').matchAll(/^REPORT (.*)$/gm)].at(-1)?.[1];
  if (!report || !existsSync(report)) {
    return gap(flow, 'no report', `see ${flow}.log`);
  }
  return reportRow(JSON.parse(readFileSync(report, 'utf8')));
}

function protocolRow(): string {
  const log = path.join(OUT, 'verification.log');
  if (!existsSync(log)) {
    return gap('protocol verifier', 'did not run', 'see the run step');
  }
  return readFileSync(log, 'utf8').includes('"status": "passed"')
    ? gap('protocol verifier', 'pass')
    : gap('protocol verifier', 'fail', 'see verification.log');
}

if (import.meta.main) {
  const shard = required(process.env, 'SHARD');
  const lines = [`### ${required(process.env, 'HEADING')}`, '', row(COLUMNS), row(COLUMNS.map(() => '---'))];
  if (process.env.PROTOCOL_VERIFIER === 'true') {
    lines.push(protocolRow());
  }
  const flows = flowsInShard(shard);
  /* A report that cannot be read keeps its row and fails the step once the table is written. */
  const failures: string[] = [];
  if (flows.length === 0) {
    lines.push(gap(`${shard} flows`, 'not listed'));
    failures.push(`No flow is listed for the shard ${shard}`);
  }
  for (const flow of flows) {
    try {
      lines.push(flowRow(flow));
    } catch (error) {
      lines.push(gap(flow, 'unreadable report', `see ${flow}.log`));
      failures.push(`${flow}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  console.log(lines.join('\n'));
  addSummary(lines.join('\n'));
  if (failures.length > 0) {
    throw new Error(failures.join('\n'));
  }
}
