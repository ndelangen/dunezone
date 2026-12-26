import { VisuallyHidden } from '@mantine/core';
import clsx from 'clsx';
import { useRef } from 'react';
import type { CSSProperties } from 'react';

import { useSeen } from '../realtime/useSeen';
import styles from './PullRequestPipeline.module.css';

/*
 * The figure for how a change reaches the live site: pull request #3168, the fix of December 23, 2026, from its branch to dune.zone.
 * One line runs down the figure with a ring for each step. Two steps carry a chart of the jobs that ran, each a bar from its start to its end on a shared time axis.
 * Every time is GitHub's, in UTC: the pull request, the jobs of the "PR CI" run on its last commit (both attempts), the "Cloudflare live drift" run, the merge, and the "Deploy production" run started by hand.
 * Job names are the workflows' own. A job that runs as several shards is one bar, from the first shard's start to the last one's end.
 * The bars grow in once the reader reaches the figure; a table for screen readers carries the same facts.
 */

type Outcome = 'passed' | 'cancelled' | 'failed';

type Job = {
  name: string;
  /** How many shards the bar covers, when more than one. */
  shards?: number;
  from: string;
  to: string;
  outcome?: Outcome;
  /** The job the merge or the release waits on. */
  gate?: boolean;
};

type Chart = {
  title: string;
  /** The axis: its first and last tick, and every tick between. */
  ticks: readonly string[];
  jobs: readonly Job[];
};

const CHECKS: Chart = {
  title: 'Jobs on commit 5eabab0',
  ticks: ['02:10', '02:15', '02:20', '02:25', '02:30', '02:35', '02:40'],
  jobs: [
    { name: 'audit', from: '02:12:56', to: '02:13:12' },
    { name: 'lint', from: '02:13:20', to: '02:15:15' },
    { name: 'test', from: '02:13:22', to: '02:25:04' },
    { name: 'generate_and_build', from: '02:13:21', to: '02:16:29' },
    { name: 'browser_checks', from: '02:13:21', to: '02:17:00' },
    { name: 'game_release', from: '02:13:20', to: '02:17:09' },
    { name: 'publisher_release', from: '02:13:42', to: '02:20:06' },
    { name: 'storybook', shards: 7, from: '02:13:20', to: '02:24:54' },
    { name: 'e2e_docker', shards: 3, from: '02:13:22', to: '02:19:08' },
    { name: 'hosted_play', shards: 3, from: '02:13:20', to: '02:23:04' },
    { name: 'hosted_play_webgpu', from: '02:13:33', to: '02:30:07', outcome: 'cancelled' },
    { name: 'ci_ok', from: '02:30:15', to: '02:30:19', outcome: 'failed', gate: true },
    { name: 'hosted_play_webgpu, rerun', from: '02:30:44', to: '02:36:06' },
    { name: 'ci_ok, rerun', from: '02:36:12', to: '02:36:14', gate: true },
    { name: 'visual_review', shards: 3, from: '02:36:14', to: '02:39:13' },
  ],
};

const DEPLOY: Chart = {
  title: 'Jobs of the Deploy production run',
  ticks: ['09:47', '09:48', '09:49', '09:50', '09:51', '09:52', '09:53'],
  jobs: [
    { name: 'release_gate', from: '09:47:59', to: '09:48:14', gate: true },
    { name: 'deploy', from: '09:48:22', to: '09:51:40' },
    { name: 'storybook_build', from: '09:48:29', to: '09:50:51' },
    { name: 'storybook_deploy', from: '09:52:00', to: '09:52:31' },
    { name: 'dev_rebuild', from: '09:52:12', to: '09:52:49' },
  ],
};

type Step = {
  when: string;
  title: string;
  /** Names and numbers, set in the fixed-width face. */
  facts?: string;
  note?: string;
  chart?: Chart;
  kind?: 'wait' | 'live';
};

const STEPS: readonly Step[] = [
  {
    when: '02:05:53',
    title: 'Pull request #3168 opened',
    facts: 'claude/project-thread-a4on04 → main',
  },
  {
    when: '02:12:39',
    title: 'Checks start on the last commit',
    facts: '5eabab0 · 3 commits · 9 files · +144 −15',
    chart: CHECKS,
  },
  {
    when: '02:30:19',
    title: 'The gate fails',
    note: 'hosted_play_webgpu was cancelled after 16 min 34 s, so ci_ok failed. The job was run again at 02:30:38.',
  },
  {
    when: '02:36:14',
    title: 'The gate passes: the pull request may merge',
    facts: 'ci_ok · 22 verify jobs green',
  },
  { when: '7 h 11 min', title: 'Open until the merge', kind: 'wait' },
  {
    when: '09:47:32',
    title: 'Merged to main',
    facts: '0ebd13b',
    note: 'A merge deploys nothing. It waits for the daily release, which leaves between 01:00 and 12:00 UTC. That day’s had left at 02:52, and the next left on December 24 at 03:40.',
  },
  {
    when: '09:47:50',
    title: 'Deploy production, started by hand',
    facts: 'deploy-main.yml · workflow_dispatch',
    note: 'A run started by hand skips the wait for the daily release.',
    chart: DEPLOY,
  },
  {
    when: '09:51:10',
    title: 'Live on dune.zone',
    facts: 'Worker release deployed · smoke test passed 09:51:24',
    kind: 'live',
  },
];

/** Seconds since midnight, from `HH:MM` or `HH:MM:SS`. */
function seconds(time: string) {
  const [hours = 0, minutes = 0, rest = 0] = time.split(':').map(Number);
  return hours * 3600 + minutes * 60 + rest;
}

/** Where a job's bar starts and how wide it is, as shares of the chart's axis. */
function extent(chart: Chart, job: Job) {
  const start = seconds(chart.ticks[0] ?? job.from);
  const span = seconds(chart.ticks.at(-1) ?? job.to) - start;
  return { left: (seconds(job.from) - start) / span, width: (seconds(job.to) - seconds(job.from)) / span };
}

function outcomeOf(job: Job): Outcome {
  return job.outcome ?? 'passed';
}

function label(job: Job) {
  return job.shards ? `${job.name} ×${job.shards}` : job.name;
}

export function PullRequestPipeline() {
  const rootRef = useRef<HTMLDivElement>(null);
  const { armed, seen } = useSeen(rootRef);

  return (
    <div ref={rootRef} className={clsx(styles.root, armed && !seen && styles.waiting)}>
      <div
        className={styles.steps}
        role="img"
        aria-label="One change, pull request #3168, from its branch through the checks and the merge to dune.zone, with times in UTC"
      >
        {STEPS.map((step) => (
          <StepRow key={step.when} step={step} />
        ))}
      </div>
      <Facts />
    </div>
  );
}

function StepRow({ step }: Readonly<{ step: Step }>) {
  return (
    <div className={clsx(styles.step, step.kind && styles[step.kind])}>
      <span className={styles.when}>{step.when}</span>
      <span className={styles.mark} />
      <div className={styles.body}>
        <span className={styles.title}>{step.title}</span>
        {step.facts ? <span className={styles.facts}>{step.facts}</span> : null}
        {step.note ? <span className={styles.note}>{step.note}</span> : null}
        {step.chart ? <JobChart chart={step.chart} /> : null}
      </div>
    </div>
  );
}

/** The jobs of one run: a row each, with a bar from the job's start to its end. */
function JobChart({ chart }: Readonly<{ chart: Chart }>) {
  const last = chart.ticks.length - 1;
  return (
    <div className={styles.chart} style={{ '--ticks': last } as CSSProperties}>
      <div className={clsx(styles.row, styles.axisRow)}>
        <span className={styles.axis}>
          {chart.ticks.map((tick, index) => (
            <span
              key={tick}
              className={clsx(styles.tick, index === 0 && styles.first, index === last && styles.last)}
              style={{ '--at': index / last } as CSSProperties}
            >
              {tick}
            </span>
          ))}
        </span>
      </div>
      {chart.jobs.map((job, index) => (
        <JobRow key={job.name} chart={chart} job={job} index={index} />
      ))}
    </div>
  );
}

function JobRow({ chart, job, index }: Readonly<{ chart: Chart; job: Job; index: number }>) {
  const { left, width } = extent(chart, job);
  const outcome = outcomeOf(job);
  return (
    <div className={clsx(styles.row, styles[outcome], job.gate && styles.gate)}>
      <span className={styles.name}>{label(job)}</span>
      <span className={styles.track}>
        <span className={styles.bar} style={{ '--left': left, '--width': width, '--row': index } as CSSProperties} />
      </span>
      <span className={styles.times}>
        {job.from} to {job.to}
        {outcome === 'passed' ? null : <span className={styles.outcome}> {outcome}</span>}
      </span>
    </div>
  );
}

/** The same facts as a list and two tables, for screen readers. */
function Facts() {
  return (
    <VisuallyHidden>
      <ol>
        {STEPS.map((step) => (
          <li key={step.when}>
            {step.when}: {step.title}. {step.facts} {step.note}
          </li>
        ))}
      </ol>
      <FactsTable chart={CHECKS} />
      <FactsTable chart={DEPLOY} />
    </VisuallyHidden>
  );
}

function FactsTable({ chart }: Readonly<{ chart: Chart }>) {
  return (
    <table>
      <caption>{chart.title}, December 23, 2026, in UTC</caption>
      <thead>
        <tr>
          <th scope="col">Job</th>
          <th scope="col">Started</th>
          <th scope="col">Ended</th>
          <th scope="col">Result</th>
        </tr>
      </thead>
      <tbody>
        {chart.jobs.map((job) => (
          <tr key={job.name}>
            <th scope="row">{label(job)}</th>
            <td>{job.from}</td>
            <td>{job.to}</td>
            <td>{outcomeOf(job)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
