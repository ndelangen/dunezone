import type { CSSProperties } from 'react';

import { count, COUNTS } from './change';
import type { SceneProps } from './ChangeScenes';
import { Mark } from './Mark';
import styles from './UnitTests.module.css';

/*
 * The scene for the test job: the four tests of `src/app/widgets/tabletop/canvasSizeLimit.test.ts`, a file pull request #3168 adds, run one after another.
 * A test has the name the file gives it. Under the name stand the windows that test tries, each with the size the file writes, and all drawn to one scale.
 * A window's row reads from left to right: the canvas it asks for at full sharpness, a scale of canvas pixels with the limit as a line across it, the canvas it gets, and the sharpness that leaves it.
 * On the scale a faint bar is the canvas asked for, there from the start, and a solid bar the canvas the window gets. When a test runs, the solid bar grows, stops at the line or short of it and turns green, and the test gets its tick.
 * The numbers are worked out here the way the code under test works them out: the sharpness is the lower of 2 and the limit over the window's longest side.
 * Last comes what the job counted: every unit test of the site, these four among them.
 */

/** The widest canvas every graphics card accepts, in pixels, and the sharpness a window asks for. The code under test calls them `MAX_CANVAS_PIXELS` and a pixel ratio of 2. */
const LIMIT = 8192;
const SHARPEST = 2;

type Trial = Readonly<{ width: number; height: number }>;
type Test = Readonly<{ name: string; trials: readonly Trial[] }>;

/** The four tests, by the names the file gives them, each with the windows it tries. */
const TESTS: readonly Test[] = [
  {
    name: 'leaves ordinary windows at full sharpness',
    trials: [
      { width: 2560, height: 1440 },
      { width: 4096, height: 2304 },
    ],
  },
  {
    name: 'keeps a very wide window within the largest texture every GPU accepts',
    trials: [{ width: 4098, height: 2568 }],
  },
  {
    name: 'measures by the longest side, so a tall window is capped too',
    trials: [{ width: 1440, height: 5000 }],
  },
  {
    name: 'lowers the floor as well on a window wider than the limit itself',
    trials: [{ width: 10_000, height: 3000 }],
  },
];

/** What a window asks for at full sharpness, the sharpness it is given, and the canvas it gets, in pixels along its longest side. */
function measure({ width, height }: Trial) {
  const longest = Math.max(width, height);
  const sharpness = Math.min(SHARPEST, LIMIT / longest);
  return { asked: longest * SHARPEST, sharpness, canvas: Math.floor(longest * sharpness) };
}

/** The longest side among the windows, which their pictures are scaled by. */
const LONGEST = Math.max(...TESTS.flatMap((test) => test.trials.flatMap((trial) => [trial.width, trial.height])));

/** Where the scale of canvas pixels ends. A canvas asked for beyond it runs off the scale. */
const SCALE = 12_000;

/** A custom property a stylesheet reads, written inline. */
function vars(values: Record<`--${string}`, string | number>) {
  return values as CSSProperties;
}

function told(trial: Trial) {
  const { asked, canvas } = measure(trial);
  return `a window of ${trial.width} by ${trial.height} asks for ${count(asked)} pixels and gets ${count(canvas)}`;
}

/** The words for the scene, for a reader who cannot see it. */
export const UNIT_TESTS_SUMMARY = `The four tests of canvasSizeLimit.test.ts, a file the pull request adds, each with a tick. A line marks the limit of ${count(LIMIT)} canvas pixels, and no canvas runs past it. ${TESTS.map((test) => `\u201c${test.name}\u201d: ${test.trials.map(told).join(', and ')}.`).join(' ')} Under them stands what the job counted: ${count(COUNTS.unitTests)} tests passed, in ${COUNTS.unitTestFiles} files.`;

export function UnitTests({ beat, compact }: SceneProps) {
  return (
    <div
      className={styles.root}
      data-compact={compact || undefined}
      data-done={beat > TESTS.length || undefined}
      style={vars({ '--limit': LIMIT / SCALE })}
    >
      <div className={styles.tab}>
        <span className={styles.file}>canvasSizeLimit.test.ts</span>
        <span className={styles.where}>{compact ? 'new file' : 'new file · the canvas size limit'}</span>
        <span className={styles.tool}>{TESTS.length} tests</span>
      </div>
      <div className={styles.columns}>
        <span>window</span>
        <span>asks for</span>
        <span className={styles.scaleHead}>
          <span className={styles.scaleName}>canvas pixels</span>
          <span className={styles.limitName}>limit {count(LIMIT)}</span>
        </span>
        <span>gets</span>
        <span>sharpness</span>
      </div>
      <ol className={styles.tests}>
        {TESTS.map((test, index) => (
          <TestCase key={test.name} test={test} run={beat > index} compact={compact} />
        ))}
      </ol>
      <p className={styles.total}>
        <Mark state="passed" />
        <strong>{count(COUNTS.unitTests)} tests passed</strong>
        <span>
          {COUNTS.unitTestFiles} files{compact ? '' : ' · these four among them'}
        </span>
      </p>
    </div>
  );
}

/** One test: its name as the file writes it, its tick, and a row for each window it tries. */
function TestCase({ test, run, compact }: Readonly<{ test: Test; run: boolean; compact: boolean }>) {
  return (
    <li className={styles.test} data-run={run || undefined} style={vars({ '--trials': test.trials.length })}>
      <p className={styles.name}>
        <code>
          {compact ? null : <span data-kind="name">it</span>}
          {compact ? null : '('}
          <span data-kind="string">{`'${test.name}'`}</span>
          {compact ? null : ')'}
        </code>
        <Mark state={run ? 'passed' : 'waiting'} />
      </p>
      {test.trials.map((trial, order) => (
        <TrialRow key={trial.width} trial={trial} order={order} />
      ))}
    </li>
  );
}

/**
 * Where a window's two bars end on the scale, as shares of its length, and how much of the faint bar lies within the limit.
 * A canvas asked for beyond the scale's end runs off it.
 */
function bars(asked: number, canvas: number) {
  const shown = Math.min(asked, SCALE);
  return vars({ '--asked': shown / SCALE, '--given': canvas / SCALE, '--within': Math.min(1, LIMIT / shown) });
}

/** One window a test tries: its picture, its size, the canvas it asks for, the scale of pixels, the canvas it gets, and its sharpness. */
function TrialRow({ trial, order }: Readonly<{ trial: Trial; order: number }>) {
  const { asked, sharpness, canvas } = measure(trial);
  return (
    <div className={styles.trial} style={vars({ '--order': order })}>
      <span className={styles.window}>
        <i style={vars({ '--wide': trial.width / LONGEST, '--tall': trial.height / LONGEST })} />
      </span>
      <span className={styles.size}>
        {trial.width} × {trial.height}
      </span>
      <span className={styles.asks} data-over={asked > LIMIT || undefined}>
        {count(asked)}
      </span>
      <span className={styles.track} style={bars(asked, canvas)}>
        <span className={styles.asked} data-off={asked > SCALE || undefined} />
        <span className={styles.given} />
      </span>
      <span className={styles.gets}>{count(canvas)}</span>
      <span className={styles.sharpness}>×{Number(sharpness.toFixed(3))}</span>
    </div>
  );
}
