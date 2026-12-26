import type { CSSProperties } from 'react';

import { CHECKS, count, COUNTS, PULL_REQUEST, REPLAY } from './change';
import type { GateState } from './change';
import styles from './ChangeScenes.module.css';
import { Mark } from './Mark';

/*
 * The four scenes of the change's story that are drawn from GitHub's record alone: the pull request as it opened, the jobs that read the code, the merge, and the release.
 * The other four scenes are the site's own components at work, each in its own file.
 * A scene is told which beat of its step is up, and draws that moment: -1 before the reader has reached the step, 0 as they arrive, and so on to the step's last beat.
 *
 * Three of these scenes carry the change's way as one line: from its branch, through a ring for each check, to the main line, and on to the site.
 * It opens the story with every ring empty, joins the main line once every ring is full, and reaches the site at the end.
 */

export type SceneProps = Readonly<{ beat: number; compact: boolean }>;

/** Seconds since midnight, from `HH:MM` or `HH:MM:SS`. */
function seconds(time: string) {
  const [hours = 0, minutes = 0, rest = 0] = time.split(':').map(Number);
  return hours * 3600 + minutes * 60 + rest;
}

/** A custom property a stylesheet reads, written inline. */
function vars(values: Record<`--${string}`, string | number>) {
  return values as CSSProperties;
}

/** The state of a job that starts at one beat and passes at another. */
function jobState(beat: number, starts: number, passes: number): GateState {
  if (beat >= passes) {
    return 'passed';
  }
  return beat >= starts ? 'checking' : 'waiting';
}

type Job = Readonly<{
  name: string;
  from: string;
  to: string;
  /** What the job runs, in a few words, and in fewer for the narrow canvas, or none where that canvas has no room. */
  runs: string;
  brief?: string;
  state: GateState;
  /** A moment inside the job that the story names, marked on its bar. */
  flag?: Readonly<{ at: string; label: string }>;
}>;

type Axis = Readonly<{ start: number; span: number }>;

/**
 * Jobs on one time axis, replayed: a row each, with a bar from the job's start to its end.
 * While the replay runs a clock hand crosses the axis at one pace, and each bar grows with it from the job's start to its end, so the bars finish in the order and at the distances the jobs did.
 */
function JobChart({
  ticks,
  jobs,
  playing,
  play,
  compact,
}: Readonly<{ ticks: readonly string[]; jobs: readonly Job[]; playing: boolean; play: number; compact: boolean }>) {
  const start = seconds(ticks[0] ?? '00:00');
  const axis = { start, span: seconds(ticks.at(-1) ?? '24:00') - start };
  return (
    <div
      className={styles.chart}
      data-playing={playing || undefined}
      style={vars({ '--ticks': ticks.length - 1, '--play': `${play}ms` })}
    >
      <div className={styles.axis}>
        {ticks.map((tick, index) => (
          <span key={tick} className={styles.tick} style={vars({ '--at': index / (ticks.length - 1) })}>
            {tick}
          </span>
        ))}
      </div>
      <div className={styles.rows}>
        {jobs.map((job) => (
          <JobRow key={job.name} job={job} axis={axis} compact={compact} />
        ))}
        <span className={styles.lane}>
          <span className={styles.hand} />
        </span>
      </div>
    </div>
  );
}

function JobRow({ job, axis, compact }: Readonly<{ job: Job; axis: Axis; compact: boolean }>) {
  const share = (time: string) => (seconds(time) - axis.start) / axis.span;
  return (
    <div className={styles.job} data-state={job.state}>
      <span className={styles.jobName}>
        <Mark state={job.state} /> {job.name}
      </span>
      <span className={styles.track}>
        <span
          className={styles.bar}
          style={vars({ '--left': share(job.from), '--width': share(job.to) - share(job.from) })}
        />
        {job.flag ? (
          <span className={styles.flag} style={vars({ '--left': share(job.flag.at) })}>
            {job.flag.label}
          </span>
        ) : null}
      </span>
      <span className={styles.jobEnd}>{job.to}</span>
      <span className={styles.jobRuns}>{compact ? (job.brief ?? job.runs) : job.runs}</span>
    </div>
  );
}

/**
 * The change's way as one line: its branch, a ring for each check, the main line, and the site.
 * A ring fills when its check has passed.
 * The first stretch is drawn whole when the branch merges, and the second when the release is out.
 */
function Route({
  passed,
  merge,
  ship,
  compact,
  gated = true,
  lead = false,
}: Readonly<{
  passed: number;
  merge: GateState;
  ship: GateState;
  compact: boolean;
  gated?: boolean;
  /** Drawn larger, where the way itself is what the scene is about. */
  lead?: boolean;
}>) {
  return (
    <div className={styles.route} data-lead={lead || undefined}>
      <span className={styles.node}>{compact ? 'branch' : 'fix branch'}</span>
      <span className={styles.leg} data-state={merge} data-gated={gated || undefined}>
        {CHECKS.map((gate, index) => (
          <span
            key={gate.name}
            className={styles.ring}
            data-passed={index < passed || undefined}
            style={vars({ '--ring': index })}
          />
        ))}
        <span className={styles.arrow} />
        <span className={styles.legLabel}>{CHECKS.length} checks</span>
      </span>
      <span className={styles.node} data-reached={merge === 'passed' || undefined}>
        main
      </span>
      <span className={styles.leg} data-state={ship} data-short>
        <span className={styles.arrow} />
        <span className={styles.legLabel}>release</span>
      </span>
      <span className={styles.node} data-reached={ship === 'passed' || undefined}>
        dune.zone
      </span>
    </div>
  );
}

/** Step 1: the pull request as it opened, the files it changes, and the way ahead of it. */
export function Opened({ beat, compact }: SceneProps) {
  return (
    <div className={styles.scene} data-compact={compact || undefined} data-shown={beat >= 0 || undefined}>
      <div className={styles.head}>
        <span className={styles.number}>#{PULL_REQUEST.number}</span>
        <span className={styles.title}>{PULL_REQUEST.title}</span>
      </div>
      <p className={styles.facts}>
        opened {PULL_REQUEST.opened} UTC · {PULL_REQUEST.commits} commits · {PULL_REQUEST.files.length} files · +
        {PULL_REQUEST.added} −{PULL_REQUEST.removed}
      </p>
      <ul className={styles.files}>
        {PULL_REQUEST.files.map((file, index) => (
          <li key={file.path} className={styles.file} style={vars({ '--row': index })}>
            <span className={styles.path}>{compact ? file.path.split('/').at(-1) : file.path}</span>
            <span className={styles.added}>+{file.added}</span>
            <span className={styles.removed}>−{file.removed}</span>
          </li>
        ))}
      </ul>
      <Route passed={0} merge="waiting" ship="waiting" compact={compact} gated={beat >= 1} lead />
    </div>
  );
}

const CODE_TICKS = ['02:12', '02:15', '02:18', '02:21', '02:24', '02:27'];

/** Step 2: the jobs that read the code without running the site, replayed on the clock they ran by. */
export function CodeRead({ beat, compact }: SceneProps) {
  const jobs: Job[] = [
    {
      name: 'lint',
      from: '02:13:20',
      to: '02:15:15',
      runs: 'lint rules · formatting · style sheets · type check · unused code',
      brief: 'rules · formatting · types',
      state: jobState(beat, 0, 2),
    },
    {
      name: 'build + 5 more',
      from: '02:12:56',
      to: '02:20:06',
      runs: 'audit · generate_and_build · browser_checks · game_release · publisher_release · e2e_docker ×3',
      brief: 'audit · build · browser · e2e',
      state: jobState(beat, 0, 3),
    },
    {
      name: 'test',
      from: '02:13:22',
      to: '02:25:04',
      runs: `${count(COUNTS.unitTests)} unit tests in ${COUNTS.unitTestFiles} files, with coverage`,
      brief: `${count(COUNTS.unitTests)} unit tests`,
      state: jobState(beat, 0, 4),
    },
  ];
  return (
    <div className={styles.scene} data-compact={compact || undefined} data-roomy>
      <div className={styles.head}>
        <span className={styles.number}>PR CI</span>
        <span className={styles.note}>
          {compact
            ? 'three jobs, started together'
            : `three of the jobs on commit ${PULL_REQUEST.commit}, started together`}
        </span>
      </div>
      <JobChart ticks={CODE_TICKS} jobs={jobs} playing={beat >= 1} play={REPLAY.code} compact={compact} />
    </div>
  );
}

/** Every job of the run, as GitHub names them, with what it counted where its log says. */
const VERIFY_JOBS: readonly Readonly<{ name: string; counted?: string }>[] = [
  { name: 'audit' },
  { name: 'lint' },
  { name: 'test', counted: `${count(COUNTS.unitTests)} tests` },
  { name: 'generate_and_build' },
  { name: 'browser_checks' },
  { name: 'game_release' },
  { name: 'publisher_release' },
  { name: 'storybook ×7', counted: `${count(COUNTS.stories)} stories` },
  { name: 'e2e_docker ×3', counted: `${COUNTS.endToEndTests} tests` },
  { name: 'hosted_play ×3', counted: `${COUNTS.games} games` },
  { name: 'hosted_play_webgpu', counted: '1 game' },
  { name: 'ci_ok' },
  { name: 'visual_review ×3', counted: `${COUNTS.reviewedScreens} screens` },
];

/** Step 7: every job green, every ring on the way full, and the branch joins the main line. */
export function Merged({ beat, compact }: SceneProps) {
  const merge = jobState(beat, 1, 2);
  return (
    <div className={styles.scene} data-compact={compact || undefined} data-shown={beat >= 0 || undefined} data-roomy>
      {/* The narrow canvas gives the row of this line to the jobs. */}
      {compact ? null : (
        <div className={styles.head}>
          <span className={styles.number}>#{PULL_REQUEST.number}</span>
          <span className={styles.note}>every job on commit {PULL_REQUEST.commit}</span>
        </div>
      )}
      <ul className={styles.chips}>
        {VERIFY_JOBS.map((job, index) => (
          <li key={job.name} className={styles.chip} style={vars({ '--row': index })}>
            <Mark state="passed" /> {job.name}
            {job.counted ? <span className={styles.counted}>{job.counted}</span> : null}
          </li>
        ))}
      </ul>
      <Route passed={beat >= 0 ? CHECKS.length : 0} merge={merge} ship="waiting" compact={compact} />
      <p className={styles.outcome} data-state={merge}>
        <Mark state={merge} />{' '}
        {merge === 'passed'
          ? `Merged to main · ${PULL_REQUEST.mergeCommit} · ${PULL_REQUEST.merged}`
          : 'open for 7 h 41 min'}
      </p>
    </div>
  );
}

const DEPLOY_TICKS = ['09:47', '09:48', '09:49', '09:50', '09:51', '09:52'];

/** Step 8: the day's release window, the release started by hand, and the change on the site. */
export function Shipped({ beat, compact }: SceneProps) {
  const ship = jobState(beat, 1, 4);
  const jobs: Job[] = [
    {
      name: 'release_gate',
      from: '09:47:59',
      to: '09:48:14',
      runs: 'does production still need this commit?',
      brief: '',
      state: jobState(beat, 1, 2),
    },
    {
      name: 'deploy',
      from: '09:48:22',
      to: '09:51:40',
      runs: 'build, release, smoke test',
      brief: '',
      state: jobState(beat, 2, 4),
      flag: { at: '09:51:10', label: 'live' },
    },
  ];
  return (
    <div className={styles.scene} data-compact={compact || undefined}>
      <Day compact={compact} />
      <div className={styles.reveal} data-shown={beat >= 1 || undefined}>
        <div className={styles.head}>
          <span className={styles.number}>Deploy production</span>
          <span className={styles.note}>started by hand 09:47:50</span>
        </div>
        <JobChart ticks={DEPLOY_TICKS} jobs={jobs} playing={beat >= 1} play={REPLAY.deploy} compact={compact} />
      </div>
      <Route passed={CHECKS.length} merge="passed" ship={ship} compact={compact} />
      <p className={styles.live} data-shown={ship === 'passed' || undefined}>
        <Mark state={ship === 'passed' ? 'passed' : 'waiting'} stamped /> Live on dune.zone · 09:51:10
        <span className={styles.note}>smoke test passed 09:51:24</span>
      </p>
    </div>
  );
}

const DAY = 24 * 3600;

/** December 23 as one line from midnight to midnight, with the hours a daily release may leave in, the one that left, and the merge. */
function Day({ compact }: Readonly<{ compact: boolean }>) {
  return (
    <div className={styles.day}>
      <span className={styles.dayLabel}>
        {compact
          ? 'December 23, UTC · daily release, 01:00 to 12:00'
          : 'December 23, UTC · the daily release leaves between 01:00 and 12:00'}
      </span>
      <div className={styles.dayLine}>
        <span
          className={styles.window}
          style={vars({ '--left': seconds('01:00') / DAY, '--width': seconds('11:00') / DAY })}
        />
        <span className={styles.pin} style={vars({ '--left': seconds('02:52') / DAY })}>
          <span className={styles.pinLabel}>02:52 daily release</span>
        </span>
        <span className={styles.pin} data-kind="merge" style={vars({ '--left': seconds('09:47:32') / DAY })}>
          <span className={styles.pinLabel}>09:47 merge</span>
        </span>
      </div>
      <div className={styles.hours}>
        <span>00:00</span>
        <span>12:00</span>
        <span>24:00</span>
      </div>
    </div>
  );
}
