import { VisuallyHidden } from '@mantine/core';
import { TROOP_LAYER_PITCH, TROOP_TOP_RADIUS } from '@shared/play/tableGeometry';
import clsx from 'clsx';
import { useRef } from 'react';
import type { CSSProperties } from 'react';

import { HOUSE_ATREIDES } from '../anatomy/houseAtreides';
import { useSeen } from '../realtime/useSeen';
import styles from './DecemberShipments.module.css';
import { Troop, tableClass } from './pieces';
import { BUSIEST_DAY, EARLY_FIX_DAY, LAST_DAY, RELEASES, TRAIN_START, changesIn } from './releases';
import type { Release } from './releases';

/*
 * The figure for what the daily release changed: every release of December 2026 as troops on the table, a column for each day.
 * A troop is one change. A release that carried several changes is a stack of troops, drawn the way the play table draws one: the top troop's face, the edge of every troop under it, and the count on a pill.
 * Before December 18 every merge shipped, so a day is a column of troops and short stacks, the day's first release at the bottom.
 * From December 18 the day's changes ship together, so a day is one stack. The troop with the red star above December 23's stack is the fix that went ahead on its own.
 * The two halves sit side by side, and one over the other on a phone, where a column of the first half would otherwise be too narrow to read.
 * The troops are put down day by day once the reader reaches the figure; a table for screen readers carries the same numbers.
 */

/*
 * How far each troop of a stack shows under the one above, as a share of a troop's width.
 * It is the play table's own spacing, drawn larger so an edge can still be told from the next at the size of this figure.
 */
const LAYER_PITCH = (TROOP_LAYER_PITCH / (TROOP_TOP_RADIUS * 2)) * 1.6;
/* A hand-stacked troop sits a little off the one above it and turns a little, as on the play table (TroopStackLayers). */
const HAND_STACK_SHIFT = 0.12;
const HAND_STACK_TURN = 10;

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
        aria-label={`Every release of dune.zone from December 1 to ${LAST_DAY}, 2026, as troops on a table, a column for each day. A troop is one change, and a release that carried several is a stack of troops with its count on it. From December 1 to ${TRAIN_START - 1}, when every merge shipped, ${before.length} releases carried ${changesIn(before)} changes; December ${BUSIEST_DAY} alone had ${busiest.length} releases for ${changesIn(busiest)} changes. From December ${TRAIN_START}, with at most one release a day between 01:00 and 12:00 UTC, ${after.length} releases carried ${changesIn(after)} changes: one stack on each day that had something new, and a troop with a red star for the fix that went ahead on its own on December ${EARLY_FIX_DAY}. The stack of December ${LAST_DAY} holds ${changesIn(lastStack)} changes.`}
      >
        <Half
          className={styles.before}
          title={`December 1 to ${TRAIN_START - 1}`}
          releases={before}
          note="Every merge shipped. A troop is one change; a stack shipped together."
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
        <span className={styles.tallyRow}>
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

/** One release: a troop put down loosely, or a stack of them when it carried several changes. */
function ReleasePile({ release }: Readonly<{ release: Release }>) {
  const [seed = 0] = release.cars;
  const early = release.kind === 'early';
  return (
    <span
      className={clsx(styles.troop, early && styles.early)}
      style={
        {
          '--dx': scatter(seed, 0.16),
          '--dy': scatter(seed + 3, 0.1),
          '--layers': release.cars.length,
          '--pitch': LAYER_PITCH,
        } as CSSProperties
      }
    >
      <span className={styles.stack}>
        {/* The troops under the top one, the lowest first: each shows only its edge, in the faction's colour. */}
        {release.cars.slice(1).map((car, index) => (
          <span
            key={car}
            className={styles.layer}
            style={
              {
                '--index': index,
                '--shift': scatter(car, HAND_STACK_SHIFT),
                '--turn': `${scatter(car + 7, HAND_STACK_TURN)}deg`,
                backgroundColor: HOUSE_ATREIDES.themeColor,
              } as CSSProperties
            }
          />
        ))}
        <span className={styles.top} style={{ '--turn': `${scatter(seed + 7, 24)}deg` } as CSSProperties}>
          <Troop starred={early} />
        </span>
      </span>
      {release.cars.length > 1 ? <span className={styles.count}>{release.cars.length}</span> : null}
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
