import type { CSSProperties, ReactNode } from 'react';

import styles from './BuildFlow.module.css';
import { BUILD, count, KIND_COLORS, megabytes, PULL_REQUEST } from './change';
import type { GateState } from './change';
import type { SceneProps } from './ChangeScenes';
import { Mark } from './Mark';

/*
 * The scene for the build job, `generate_and_build`: the branch's source goes in on the left, the build stands in the middle, and what it makes comes out on the right.
 * On the left are the pull request's nine files, each in the colour of its kind, over the rest of the site's source. While the build runs a dot for each travels to it, and more follow for the rest.
 * The build counts the modules it folds together, up to the number its log reports.
 * Under the flow is the budget the build holds itself to: the JavaScript a page loads first, against the most it may weigh. The bar stops short of the limit.
 * On the right is what the log says the build made, in the log's order: the site for the browser, the site for the server, and the pages it drew ahead of time, one small page for each.
 * Every number is from the log of the job on the pull request's last commit (see `BUILD` in `change.ts`).
 */

/** Where things stand on each canvas, in its pixels: the height of a source's row, and the width of the lane from the sources to the build. */
const WIDE = { pitch: 25, lane: 56 };
const NARROW = { pitch: 14, lane: 22 };

/** The sources have a row each for the nine files and one for the rest of the site. */
const ROWS = PULL_REQUEST.files.length + 1;

/** How many dots stand for the rest of the site's source. */
const REST_DOTS = 12;

/** Where the limit stands on the scale, as a share of its length. */
const LIMIT_AT = 0.9;

type Shape = typeof WIDE;

/** The middle of a row, in pixels from the lane's top. */
function middle(row: number, shape: Shape) {
  return (row + 0.5) * shape.pitch;
}

/** The lane's curve from a row to the build, which stands level with the middle of the rows. */
function curve(row: number, shape: Shape) {
  const from = middle(row, shape);
  const to = (ROWS / 2) * shape.pitch;
  const half = shape.lane / 2;
  return `M0,${from} C${half},${from} ${half},${to} ${shape.lane},${to}`;
}

/** A custom property a stylesheet reads, written inline. */
function vars(values: Record<`--${string}`, string | number>) {
  return values as CSSProperties;
}

/** The dots that travel the lane: one for each changed file, in its colour, then the rest of the site's. */
const DOTS = [
  ...PULL_REQUEST.files.map((file, row) => ({ key: file.path, row, color: KIND_COLORS[file.kind], wait: row * 90 })),
  ...Array.from({ length: REST_DOTS }, (_, index) => ({
    key: `rest-${index}`,
    row: ROWS - 1,
    color: 'var(--muted)',
    wait: 300 + index * 130,
  })),
];

/** The words for the scene, for a reader who cannot see it. */
export const BUILD_FLOW_SUMMARY = `The pull request\u2019s nine files and the rest of the site\u2019s source go into the build, which counts ${count(BUILD.modules)} modules. Under it a bar shows the code a page loads first: ${megabytes(BUILD.startupBytes)} MB, short of the limit of ${megabytes(BUILD.startupBudget)} MB. Out of the build come three things, each with a tick: the site for the browser, from ${count(BUILD.modules)} modules in ${BUILD.seconds} seconds; the site for the server, from ${count(BUILD.serverModules)} modules in ${BUILD.serverSeconds} seconds; and ${BUILD.pages} pages drawn ahead of time.`;

/** The state of the build: at rest, at work from the second beat, and done once everything it makes is made. */
function buildState(beat: number): GateState {
  if (beat >= 4) {
    return 'passed';
  }
  return beat >= 1 ? 'checking' : 'waiting';
}

export function BuildFlow({ beat, compact }: SceneProps) {
  const shape = compact ? NARROW : WIDE;
  return (
    <div
      className={styles.root}
      data-compact={compact || undefined}
      data-building={beat >= 1 || undefined}
      data-weighing={beat >= 2 || undefined}
      data-drawing={beat >= 3 || undefined}
      data-passed={beat >= 4 || undefined}
      style={vars({ '--pitch': `${shape.pitch}px`, '--lane': `${shape.lane}px` })}
    >
      <span className={styles.label}>source</span>
      <span className={styles.label} data-over="build">
        build
      </span>
      <span className={styles.label} data-over="site">
        the site
      </span>
      <Sources compact={compact} />
      <Lane shape={shape} />
      <Build state={buildState(beat)} />
      <span className={styles.out} />
      <Site beat={beat} />
      <Weight weighed={beat >= 2} />
    </div>
  );
}

/** The branch's source: the nine files by name, each on the colour of its kind, and a row for everything else. */
function Sources({ compact }: Readonly<{ compact: boolean }>) {
  return (
    <ol className={styles.sources}>
      {PULL_REQUEST.files.map((file) => (
        <li key={file.path} className={styles.source} style={vars({ '--kind': KIND_COLORS[file.kind] })}>
          {file.path.split('/').at(-1)}
        </li>
      ))}
      <li className={styles.rest}>{compact ? '+ the rest' : '+ the rest of the site'}</li>
    </ol>
  );
}

/** The lane from the sources to the build: a faint curve from each row, and the dots that travel them while the build runs. */
function Lane({ shape }: Readonly<{ shape: Shape }>) {
  const height = ROWS * shape.pitch;
  return (
    <div className={styles.lane}>
      <svg width={shape.lane} height={height} viewBox={`0 0 ${shape.lane} ${height}`} aria-hidden>
        {Array.from({ length: ROWS }, (_, row) => (
          <path key={row} className={styles.path} d={curve(row, shape)} />
        ))}
      </svg>
      {DOTS.map((dot) => (
        <span key={dot.key} className={styles.dot} style={vars({ '--wait': `${dot.wait}ms` })}>
          <i
            style={vars({
              '--from': `${middle(dot.row, shape)}px`,
              '--to': `${(ROWS / 2) * shape.pitch}px`,
              '--kind': dot.color,
            })}
          />
        </span>
      ))}
    </div>
  );
}

/** The build itself: its mark, the count of modules as its log prints it, and a bar that fills while it runs. */
function Build({ state }: Readonly<{ state: GateState }>) {
  return (
    <div className={styles.build} data-state={state}>
      <span className={styles.command}>
        <Mark state={state} /> vp build
      </span>
      <span className={styles.modules}>
        <i className={styles.tally} style={vars({ '--modules-total': BUILD.modules })} /> modules
      </span>
      <span className={styles.progress}>
        <i />
      </span>
    </div>
  );
}

/** One thing the build makes: its picture, what it is, what the log counted for it, and its tick once it is made. */
function Made({
  made,
  done,
  name,
  counted,
  children,
}: Readonly<{ made: string; done: boolean; name: string; counted?: string; children: ReactNode }>) {
  return (
    <li className={styles.made} data-made={made}>
      {children}
      <span className={styles.what}>
        <strong>{name}</strong>
        {counted ? <span>{counted}</span> : null}
      </span>
      <Mark state={done ? 'passed' : 'waiting'} />
    </li>
  );
}

/** What the build makes: the site for the browser once its budget is weighed, then the site for the server and the pages drawn ahead of time. */
function Site({ beat }: Readonly<{ beat: number }>) {
  return (
    <ul className={styles.site}>
      <Made
        made="browser"
        done={beat >= 2}
        name="for the browser"
        counted={`${count(BUILD.modules)} modules · ${BUILD.seconds} s`}
      >
        <span className={styles.browser} />
      </Made>
      <Made
        made="server"
        done={beat >= 3}
        name="for the server"
        counted={`${count(BUILD.serverModules)} modules · ${BUILD.serverSeconds} s`}
      >
        <span className={styles.server} />
      </Made>
      <Made made="pages" done={beat >= 3} name={`${BUILD.pages} pages, drawn ahead`}>
        <span className={styles.sheets}>
          {Array.from({ length: BUILD.pages }, (_, index) => (
            <i key={index} style={vars({ '--page': index })} />
          ))}
        </span>
      </Made>
    </ul>
  );
}

/** The budget: what a page loads first as a bar on a scale, the limit as a line across it, and the weight in words. */
function Weight({ weighed }: Readonly<{ weighed: boolean }>) {
  return (
    <div className={styles.weight}>
      <span className={styles.weightName}>code loaded first</span>
      <span className={styles.scale}>
        <span
          className={styles.load}
          style={vars({ '--share': (BUILD.startupBytes / BUILD.startupBudget) * LIMIT_AT })}
        />
        <span className={styles.limit} style={vars({ '--at': LIMIT_AT })}>
          limit {megabytes(BUILD.startupBudget)} MB
        </span>
      </span>
      <span className={styles.weighs}>
        <Mark state={weighed ? 'passed' : 'waiting'} /> {megabytes(BUILD.startupBytes)} MB
      </span>
    </div>
  );
}
