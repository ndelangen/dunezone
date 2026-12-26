import type { CSSProperties } from 'react';

import { PULL_REQUEST } from './change';
import type { GateState } from './change';
import styles from './ChangeScenes.module.css';
import { Mark } from './Mark';

/*
 * The four scenes of the change's story that are drawn from GitHub's record alone: the pull request as it opened, the jobs that read the code, the merge, and the release.
 * The other four scenes are the site's own components at work, each in its own file.
 * A scene is told which beat of its step is up, and draws that moment: -1 before the reader has reached the step, 0 as they arrive, and so on to the step's last beat.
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
  /** What the job runs, in a few words. */
  runs: string;
  state: GateState;
}>;

/** Jobs on one time axis: a row each, with a bar from the job's start to its end that fills when the job passes. */
function JobChart({ ticks, jobs }: Readonly<{ ticks: readonly string[]; jobs: readonly Job[] }>) {
  const start = seconds(ticks[0] ?? '00:00');
  const span = seconds(ticks.at(-1) ?? '24:00') - start;
  return (
    <div className={styles.chart} style={vars({ '--ticks': ticks.length - 1 })}>
      <div className={styles.axis}>
        {ticks.map((tick, index) => (
          <span key={tick} className={styles.tick} style={vars({ '--at': index / (ticks.length - 1) })}>
            {tick}
          </span>
        ))}
      </div>
      {jobs.map((job) => (
        <div key={job.name} className={styles.job} data-state={job.state}>
          <span className={styles.jobName}>
            <Mark state={job.state} /> {job.name}
          </span>
          <span className={styles.track}>
            <span
              className={styles.bar}
              style={vars({
                '--left': (seconds(job.from) - start) / span,
                '--width': (seconds(job.to) - seconds(job.from)) / span,
              })}
            />
          </span>
          <span className={styles.jobEnd}>{job.to}</span>
          <span className={styles.jobRuns}>{job.runs}</span>
        </div>
      ))}
    </div>
  );
}

/** The branch joining the main line: two names with an arrow between them. */
function Route({ state }: Readonly<{ state: GateState }>) {
  return (
    <div className={styles.route} data-state={state}>
      <span className={styles.node}>fix branch</span>
      <span className={styles.arrow} />
      <span className={styles.node}>main</span>
    </div>
  );
}

/** Step 1: the pull request as it opened, with the files it changes. */
export function Opened({ compact }: SceneProps) {
  return (
    <div className={styles.scene} data-compact={compact || undefined}>
      <div className={styles.head}>
        <span className={styles.number}>#{PULL_REQUEST.number}</span>
        <span className={styles.title}>{PULL_REQUEST.title}</span>
      </div>
      <Route state="waiting" />
      <p className={styles.facts}>
        <span className={styles.opened}>opened {PULL_REQUEST.opened} UTC · </span>
        {PULL_REQUEST.commits} commits · {PULL_REQUEST.files.length} files · +{PULL_REQUEST.added} −
        {PULL_REQUEST.removed}
      </p>
      <ul className={styles.files}>
        {PULL_REQUEST.files.map((file) => (
          <li key={file.path} className={styles.file}>
            <span className={styles.path}>{compact ? file.path.split('/').at(-1) : file.path}</span>
            <span className={styles.added}>+{file.added}</span>
            <span className={styles.removed}>−{file.removed}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const CODE_TICKS = ['02:12', '02:15', '02:18', '02:21', '02:24', '02:27'];

/** Step 2: the jobs that read the code without running the site. */
export function CodeRead({ beat, compact }: SceneProps) {
  const jobs: Job[] = [
    {
      name: 'lint',
      from: '02:13:20',
      to: '02:15:15',
      runs: 'lint rules · formatting · style sheets · type check · unused code',
      state: jobState(beat, 0, 1),
    },
    {
      name: 'build + 5 more',
      from: '02:12:56',
      to: '02:20:06',
      runs: 'audit · generate_and_build · browser_checks · game_release · publisher_release · e2e_docker ×3',
      state: jobState(beat, 0, 2),
    },
    {
      name: 'test',
      from: '02:13:22',
      to: '02:25:04',
      runs: 'unit tests, with coverage',
      state: jobState(beat, 0, 3),
    },
  ];
  return (
    <div className={styles.scene} data-compact={compact || undefined}>
      <div className={styles.head}>
        <span className={styles.number}>PR CI</span>
        <span className={styles.note}>jobs on commit {PULL_REQUEST.commit}, started together</span>
      </div>
      <JobChart ticks={CODE_TICKS} jobs={jobs} />
    </div>
  );
}

/** Every job of the run, as GitHub names them. */
const VERIFY_JOBS = [
  'audit',
  'lint',
  'test',
  'generate_and_build',
  'browser_checks',
  'game_release',
  'publisher_release',
  'storybook ×7',
  'e2e_docker ×3',
  'hosted_play ×3',
  'hosted_play_webgpu',
  'visual_review ×3',
];

/** Step 7: every job green, the one required check passed, and the branch joins the main line. */
export function Merged({ beat, compact }: SceneProps) {
  const merge = jobState(beat, 0, 1);
  return (
    <div className={styles.scene} data-compact={compact || undefined}>
      <div className={styles.head}>
        <span className={styles.number}>#{PULL_REQUEST.number}</span>
        <span className={styles.note}>every job on commit {PULL_REQUEST.commit}</span>
      </div>
      <ul className={styles.chips}>
        {VERIFY_JOBS.map((name) => (
          <li key={name} className={styles.chip}>
            <Mark state="passed" /> {name}
          </li>
        ))}
      </ul>
      <p className={styles.required}>
        <Mark state="passed" /> <strong>ci_ok</strong> 02:36:14{' '}
        <span className={styles.note}>the check a merge waits on</span>
      </p>
      <Route state={merge} />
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

/** Step 8: the day's release window, and the release started by hand. */
export function Shipped({ beat, compact }: SceneProps) {
  const jobs: Job[] = [
    {
      name: 'release_gate',
      from: '09:47:59',
      to: '09:48:14',
      runs: 'does production still need this commit?',
      state: jobState(beat, 1, 2),
    },
    {
      name: 'deploy',
      from: '09:48:22',
      to: '09:51:40',
      runs: 'build, release, smoke test',
      state: jobState(beat, 2, 3),
    },
  ];
  return (
    <div className={styles.scene} data-compact={compact || undefined}>
      <Day />
      <div className={styles.reveal} data-shown={beat >= 1 || undefined}>
        <div className={styles.head}>
          <span className={styles.number}>Deploy production</span>
          <span className={styles.note}>started by hand 09:47:50</span>
        </div>
        <JobChart ticks={DEPLOY_TICKS} jobs={jobs} />
      </div>
      <p className={styles.live} data-shown={beat >= 3 || undefined}>
        <Mark state={beat >= 3 ? 'passed' : 'waiting'} /> Live on dune.zone · 09:51:10
        <span className={styles.note}>smoke test passed 09:51:24</span>
      </p>
    </div>
  );
}

const DAY = 24 * 3600;

/** December 23 as one line from midnight to midnight, with the hours a daily release may leave in, the one that left, and the merge. */
function Day() {
  return (
    <div className={styles.day}>
      <span className={styles.dayLabel}>December 23, UTC · the daily release leaves between 01:00 and 12:00</span>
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
