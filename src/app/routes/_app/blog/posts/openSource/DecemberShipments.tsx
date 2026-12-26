import { VisuallyHidden } from '@mantine/core';
import clsx from 'clsx';
import { useRef } from 'react';
import type { CSSProperties } from 'react';

import { useSeen } from '../realtime/useSeen';
import styles from './DecemberShipments.module.css';
import { Troop, tableClass } from './pieces';
import { BUSIEST_DAY, EARLY_FIX_DAY, LAST_DAY, RELEASES, TRAIN_START, changesIn } from './releases';
import type { Release } from './releases';

/*
 * The figure for what the daily release changed: every release of December 2026 as troops on the table, a column for each day.
 * A troop is one change and a pile is one release. Before December 18 every merge shipped, so the days are columns of single troops, the day's first release at the bottom.
 * A release that carried several changes lies on a tray, so no troop covers another and each can be counted.
 * From December 18 the day's changes ship together, so a day is one tray, two troops wide. The troop with the red star above December 23's tray is the fix that went ahead on its own.
 * The two halves sit side by side, and one over the other on a phone, where a column of the first half would otherwise be too narrow to count.
 * The troops are put down day by day once the reader reaches the figure; a table for screen readers carries the same numbers.
 */

const before = RELEASES.filter((release) => release.day < TRAIN_START);
const after = RELEASES.filter((release) => release.day >= TRAIN_START);
const onDay = (day: number) => RELEASES.filter((release) => release.day === day);
const busiest = onDay(BUSIEST_DAY);
const lastStack = onDay(LAST_DAY);

const days = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => from + index);

/** Where a troop lands when a hand puts it down: a small scatter that is the same on every render. */
const scatter = (seed: number, range: number) => (((seed * 9301 + 49_297) % 233_280) / 233_280 - 0.5) * range;

export function DecemberShipments() {
  const rootRef = useRef<HTMLDivElement>(null);
  const { armed, seen } = useSeen(rootRef);

  return (
    <div ref={rootRef} className={clsx(styles.root, armed && !seen && styles.waiting)}>
      <div
        role="img"
        className={clsx(styles.table, tableClass)}
        aria-label={`Every release of dune.zone from December 1 to ${LAST_DAY}, 2026, as troops on a table, a column for each day. A troop is one change, and the troops of a release that carried several lie together on a tray. From December 1 to ${TRAIN_START - 1}, when every merge shipped, ${before.length} releases carried ${changesIn(before)} changes; December ${BUSIEST_DAY} alone had ${busiest.length} releases for ${changesIn(busiest)} changes. From December ${TRAIN_START}, with at most one release a day between 01:00 and 12:00 UTC, ${after.length} releases carried ${changesIn(after)} changes: one tray on each day that had something new, and a troop with a red star for the fix that went ahead on its own on December ${EARLY_FIX_DAY}. The tray of December ${LAST_DAY} holds ${changesIn(lastStack)} changes.`}
      >
        <Half
          className={styles.before}
          title={`December 1 to ${TRAIN_START - 1}`}
          releases={before}
          note="Every merge shipped. A troop is one change, and troops on one tray shipped together."
          from={1}
          to={TRAIN_START - 1}
        />
        <Half
          className={styles.after}
          title={`From December ${TRAIN_START}`}
          releases={after}
          note="One release a day at most, between 01:00 and 12:00 UTC."
          from={TRAIN_START}
          to={LAST_DAY}
          legend
        />
      </div>
      <DataTable />
    </div>
  );
}

/** One half of the month: its count in words, then its days. */
function Half({
  className,
  title,
  releases,
  note,
  from,
  to,
  legend = false,
}: Readonly<{
  className: string;
  title: string;
  releases: readonly Release[];
  note: string;
  from: number;
  to: number;
  legend?: boolean;
}>) {
  return (
    <div className={clsx(styles.half, className)}>
      <div className={styles.heading}>
        <span className={styles.title}>{title}</span>
        <span className={styles.count}>
          <span className={styles.big}>{releases.length}</span>
          <span className={styles.tally}>
            releases for
            <br />
            {changesIn(releases)} changes
          </span>
        </span>
        <span className={styles.note}>{note}</span>
        {legend ? (
          <span className={styles.legend}>
            <span className={styles.legendTroop}>
              <Troop starred />
            </span>
            <span className={styles.note}>The fix of Dec {EARLY_FIX_DAY} went ahead on its own.</span>
          </span>
        ) : null}
      </div>
      <div className={styles.strip} style={{ '--days': to - from + 1 } as CSSProperties}>
        {days(from, to).map((day) => (
          <Day key={day} day={day} />
        ))}
      </div>
    </div>
  );
}

/** A day's releases, the first at the bottom, over the day's number. */
function Day({ day }: Readonly<{ day: number }>) {
  return (
    <div className={styles.day} style={{ '--day': day } as CSSProperties}>
      <div className={styles.releases}>
        {onDay(day).map((release) => (
          <ReleasePile key={release.time} release={release} />
        ))}
      </div>
      <span className={styles.dayNumber}>{day}</span>
    </div>
  );
}

const PILE: Record<Release['kind'], string | undefined> = {
  /* One release for each merge: its troops lie one above the other, as wide as the day's column. */
  merge: styles.column,
  /* One release a day: the day's changes in a single pile, two troops wide. */
  train: styles.pairs,
  early: styles.early,
};

function ReleasePile({ release }: Readonly<{ release: Release }>) {
  /* A troop alone is put down loosely; troops on a tray lie straight, so they stay apart. */
  const loose = release.cars.length === 1;
  return (
    <span className={clsx(styles.pile, PILE[release.kind], !loose && styles.tray)}>
      {release.cars.map((car) => (
        <span
          key={car}
          className={styles.troop}
          style={
            {
              '--dx': loose ? scatter(car, 0.16) : 0,
              '--dy': loose ? scatter(car + 3, 0.1) : 0,
              '--turn': `${scatter(car + 7, loose ? 24 : 12)}deg`,
            } as CSSProperties
          }
        >
          <Troop starred={release.kind === 'early'} />
        </span>
      ))}
    </span>
  );
}

const DAY_REMARK: Record<number, string> = {
  [TRAIN_START]: ' (the first daily release)',
  [EARLY_FIX_DAY]: ' (one release was a fix that went ahead on its own)',
};

/** The same numbers as a table, for screen readers. */
function DataTable() {
  return (
    <VisuallyHidden>
      <table>
        <caption>Releases of dune.zone and the changes they carried, per day of December 2026, in UTC</caption>
        <thead>
          <tr>
            <th scope="col">Day</th>
            <th scope="col">Releases</th>
            <th scope="col">Changes carried</th>
            <th scope="col">Left at</th>
          </tr>
        </thead>
        <tbody>
          {days(1, LAST_DAY).map((day) => (
            <DayRow key={day} day={day} />
          ))}
        </tbody>
      </table>
    </VisuallyHidden>
  );
}

function DayRow({ day }: Readonly<{ day: number }>) {
  const releases = onDay(day);
  return (
    <tr>
      <th scope="row">
        December {day}
        {DAY_REMARK[day] ?? ''}
      </th>
      <td>{releases.length}</td>
      <td>{changesIn(releases)}</td>
      <td>{releases.map((release) => release.time).join(', ')}</td>
    </tr>
  );
}
