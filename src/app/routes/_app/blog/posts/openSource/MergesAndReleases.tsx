import { VisuallyHidden } from '@mantine/core';
import clsx from 'clsx';
import { useRef } from 'react';
import type { CSSProperties } from 'react';

import { useSeen } from '../realtime/useSeen';
import styles from './MergesAndReleases.module.css';

/*
 * The figure for what the release train changed: one column per day of December 2026, with the changes merged that day beside the versions released.
 * Before the train the two bars stand at about the same height, many a day; from December 18 the release bar is one a day while the merges carry on.
 * The bars grow from the baseline once the reader reaches the figure; a table for screen readers carries the same numbers.
 */

type Day = {
  /** The day of December 2026. */
  day: number;
  /** Pull requests merged to the main line that day. */
  merged: number;
  /** Versions released to the live site that day. */
  released: number;
};

/*
 * Counted from the repository on GitHub, by UTC day:
 * `merged` is its merged pull requests, `released` its successful "Deploy production" workflow runs.
 */
const DAYS: readonly Day[] = [
  { day: 1, merged: 2, released: 1 },
  { day: 2, merged: 7, released: 8 },
  { day: 3, merged: 3, released: 3 },
  { day: 4, merged: 0, released: 0 },
  { day: 5, merged: 7, released: 7 },
  { day: 6, merged: 5, released: 5 },
  { day: 7, merged: 14, released: 9 },
  { day: 8, merged: 0, released: 0 },
  { day: 9, merged: 3, released: 3 },
  { day: 10, merged: 0, released: 0 },
  { day: 11, merged: 0, released: 0 },
  { day: 12, merged: 4, released: 4 },
  { day: 13, merged: 0, released: 0 },
  { day: 14, merged: 1, released: 1 },
  { day: 15, merged: 0, released: 0 },
  { day: 16, merged: 5, released: 5 },
  { day: 17, merged: 5, released: 4 },
  { day: 18, merged: 0, released: 1 },
  { day: 19, merged: 0, released: 0 },
  { day: 20, merged: 0, released: 0 },
  { day: 21, merged: 3, released: 0 },
  { day: 22, merged: 5, released: 1 },
  { day: 23, merged: 2, released: 2 },
  { day: 24, merged: 5, released: 1 },
];

/** The first day the site shipped on the train. */
const TRAIN_START = 18;
/** The busiest day, whose two numbers the post quotes, so they are written on the chart. */
const BUSIEST = 7;
/** The day a fix for the live site went out ahead of the train. */
const EARLY_FIX = 23;

/** The top of the scale: a little over the tallest bar, so its label has room. */
const SCALE_MAX = 16;
const TICKS = [0, 5, 10, 15] as const;

const share = (value: number) => `${(value / SCALE_MAX) * 100}%`;

/** On a phone only these days keep their number under the axis. */
const keptOnPhone = (day: number) => (day - 1) % 4 === 0 || day === DAYS.length;

export function MergesAndReleases() {
  const rootRef = useRef<HTMLDivElement>(null);
  const { armed, seen } = useSeen(rootRef);
  const trainStart = { '--train-start': (TRAIN_START - 1) / DAYS.length } as CSSProperties;

  return (
    <div ref={rootRef} className={clsx(styles.root, armed && !seen && styles.waiting)}>
      <div
        className={styles.picture}
        role="img"
        aria-label="Bar chart of changes merged and versions released per day, December 1 to 24, 2026. Until December 16 each day has about as many releases as merges, up to 14 merges and 9 releases on December 7. From December 18, when the release train first leaves, there is at most one release a day while up to five changes merge, except December 23, when a fix went out early."
      >
        <ul className={styles.legend}>
          <li className={styles.key}>
            <span className={clsx(styles.swatch, styles.merged)} />
            Changes merged
          </li>
          <li className={styles.key}>
            <span className={clsx(styles.swatch, styles.released)} />
            Versions released
          </li>
        </ul>
        <div className={styles.chart}>
          <div className={styles.scale}>
            {TICKS.map((tick) => (
              <span key={tick} className={styles.tick} style={{ bottom: share(tick) }}>
                {tick}
              </span>
            ))}
          </div>
          <div className={styles.plot} style={trainStart}>
            {TICKS.map((tick) => (
              <span
                key={tick}
                className={clsx(styles.rule, tick === 0 && styles.baseline)}
                style={{ bottom: share(tick) }}
              />
            ))}
            <div className={styles.train}>
              <span className={styles.trainLabel}>Release train starts</span>
            </div>
            <div className={styles.days}>
              {DAYS.map((entry, index) => (
                <DayColumn key={entry.day} entry={entry} index={index} />
              ))}
            </div>
          </div>
          <div className={styles.dates}>
            {DAYS.map(({ day }) => (
              <span key={day} className={clsx(styles.date, !keptOnPhone(day) && styles.thinned)}>
                {day}
              </span>
            ))}
          </div>
          <span className={styles.month}>December 2026</span>
        </div>
      </div>
      <DataTable />
    </div>
  );
}

/** One day's pair of bars, with the busiest day's values and the early fix written beside them. */
function DayColumn({ entry: { day, merged, released }, index }: Readonly<{ entry: Day; index: number }>) {
  return (
    <div className={styles.day} style={{ '--column': index } as CSSProperties}>
      <span
        className={clsx(styles.bar, styles.merged, merged === 0 && styles.empty)}
        style={{ height: share(merged) }}
      />
      <span
        className={clsx(styles.bar, styles.released, released === 0 && styles.empty)}
        style={{ height: share(released) }}
      />
      {day === BUSIEST ? (
        <span className={clsx(styles.note, styles.busiest)} style={{ bottom: share(merged) }}>
          {merged} merged, {released} released
        </span>
      ) : null}
      {day === EARLY_FIX ? (
        <span className={clsx(styles.note, styles.early)} style={{ bottom: share(released) }}>
          <span className={styles.earlyLabel}>early fix</span>
        </span>
      ) : null}
    </div>
  );
}

/** The same numbers as a table, for screen readers. */
function DataTable() {
  return (
    <VisuallyHidden>
      <table>
        <caption>Changes merged and versions released per day, December 2026</caption>
        <thead>
          <tr>
            <th scope="col">Day</th>
            <th scope="col">Changes merged</th>
            <th scope="col">Versions released</th>
          </tr>
        </thead>
        <tbody>
          {DAYS.map(({ day, merged, released }) => (
            <tr key={day}>
              <th scope="row">
                December {day}
                {day === TRAIN_START ? ' (release train first leaves)' : ''}
                {day === EARLY_FIX ? ' (one release was an early fix)' : ''}
              </th>
              <td>{merged}</td>
              <td>{released}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </VisuallyHidden>
  );
}
