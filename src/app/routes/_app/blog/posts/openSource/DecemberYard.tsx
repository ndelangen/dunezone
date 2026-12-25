import { VisuallyHidden } from '@mantine/core';
import clsx from 'clsx';
import { useRef } from 'react';
import type { CSSProperties } from 'react';

import { useSeen } from '../realtime/useSeen';
import styles from './DecemberYard.module.css';
import { BUSIEST_DAY, EARLY_FIX_DAY, LAST_DAY, RELEASES, TRAIN_START, changesIn } from './releases';
import type { Release } from './releases';

/*
 * The figure for what the release train changed: a rail yard seen from above, one track per day of December 2026.
 * Every release is a train heading up its day's track, an engine with one car per change it carried, in the order they left.
 * Before December 18 almost every change is its own train; from then on one train a day carries them all, apart from the fix that left early on December 23.
 * The yard is drawn twice, wide and for a phone, and the figure's own width picks one, so the words in it never shrink past reading.
 * The trains pull in once the reader reaches the figure; a table for screen readers carries the same numbers.
 */

type Note = {
  /** The day whose track the note stands beside. */
  day: number;
  /** Which side of the track the words sit on; `over` centres them on it. */
  side: 'left' | 'right' | 'over';
  /** How far above the ground line the first line's baseline is. */
  up: number;
  title?: string;
  details: readonly string[];
  /** The early fix is written in its train's pale gold. */
  early?: boolean;
};

type Layout = {
  width: number;
  height: number;
  /** Where the first track's column starts. */
  left: number;
  /** The width of one day's column. */
  column: number;
  /** The ground line the first train of a day stands on. */
  base: number;
  car: { width: number; height: number; gap: number };
  engine: number;
  /** The room between two trains on one track. */
  between: number;
  /** The room over a train whose departure time is written there. */
  timeRoom: number;
  /** A phone numbers every fourth day; the wide yard numbers them all. */
  numberEvery: number;
  /** A phone has no room for a time across a track, so it runs up the track instead. */
  timesUpright: boolean;
  /** The words at the line where the train starts. */
  start: readonly string[];
  lineStep: number;
  notes: readonly Note[];
};

const before = RELEASES.filter((release) => release.day < TRAIN_START);
const after = RELEASES.filter((release) => release.day >= TRAIN_START);
const onDay = (day: number) => RELEASES.filter((release) => release.day === day);

const DAYS = Array.from({ length: LAST_DAY }, (_, index) => index + 1);
const busiest = onDay(BUSIEST_DAY);
const lastTrain = onDay(LAST_DAY);

const BUSIEST_NOTE = {
  title: `Dec ${BUSIEST_DAY}: ${busiest.length} releases`,
  details: [`for ${changesIn(busiest)} changes`],
};
const LAST_NOTE = { title: `${changesIn(lastTrain)} changes`, details: ['on one train'] };

const WIDE: Layout = {
  width: 1000,
  height: 478,
  left: 20,
  column: 38.4,
  base: 444,
  car: { width: 26, height: 12, gap: 2 },
  engine: 14,
  between: 8,
  timeRoom: 24,
  numberEvery: 1,
  timesUpright: false,
  start: ['Dec 18: the train starts'],
  lineStep: 17,
  notes: [
    { day: BUSIEST_DAY, side: 'right', up: 372, ...BUSIEST_NOTE },
    { day: 20, side: 'over', up: 42, details: ['nothing new,', 'no train'] },
    {
      day: EARLY_FIX_DAY,
      side: 'left',
      up: 152,
      title: 'Early fix',
      details: ['#3168 leaves', 'on its own'],
      early: true,
    },
    { day: LAST_DAY, side: 'left', up: 224, ...LAST_NOTE },
  ],
};

const NARROW: Layout = {
  width: 360,
  height: 342,
  left: 8,
  column: 13.76,
  base: 314,
  car: { width: 10, height: 9, gap: 2 },
  engine: 10,
  between: 5,
  timeRoom: 42,
  numberEvery: 4,
  timesUpright: true,
  start: ['Dec 18:', 'the train', 'starts'],
  lineStep: 14,
  notes: [
    { day: BUSIEST_DAY, side: 'right', up: 276, ...BUSIEST_NOTE },
    { day: EARLY_FIX_DAY, side: 'left', up: 116, title: 'Early fix', details: ['#3168'], early: true },
    { day: LAST_DAY, side: 'left', up: 192, ...LAST_NOTE },
  ],
};

const centre = (layout: Layout, day: number) => layout.left + (day - 0.5) * layout.column;
const trainHeight = (layout: Layout, release: Release) =>
  release.cars.length * (layout.car.height + layout.car.gap) + layout.engine;

type Placed = { release: Release; bottom: number; top: number };

/** Every train with the stretch of its day's track it stands on, the day's first departure at the ground line. */
function placeTrains(layout: Layout): Placed[] {
  return DAYS.flatMap((day) => {
    let bottom = layout.base - 2;
    return onDay(day).map((release) => {
      const top = bottom - trainHeight(layout, release);
      const placed = { release, bottom, top };
      bottom = top - (release.kind === 'merge' ? layout.between : layout.timeRoom);
      return placed;
    });
  });
}

const ENGINE_CLASS: Record<Release['kind'], string | undefined> = {
  merge: undefined,
  train: styles.onTrain,
  early: styles.early,
};

export function DecemberYard() {
  const rootRef = useRef<HTMLDivElement>(null);
  const { armed, seen } = useSeen(rootRef);

  return (
    <div ref={rootRef} className={clsx(styles.root, armed && !seen && styles.waiting)}>
      <div
        className={styles.picture}
        role="img"
        aria-label={`A rail yard seen from above, one track per day of December 1 to ${LAST_DAY}, 2026. Every release of dune.zone is a train: an engine with one car per change it carried. From December 1 to ${TRAIN_START - 1}, when every merge shipped, ${before.length} releases carried ${changesIn(before)} changes; December ${BUSIEST_DAY} alone had ${busiest.length} releases for ${changesIn(busiest)} changes. From December ${TRAIN_START}, on the release train, ${after.length} releases carried ${changesIn(after)} changes: one train a day at most, no train on a day with nothing new, and one fix that left early on December ${EARLY_FIX_DAY}. The train of December ${LAST_DAY} carried ${changesIn(lastTrain)} changes.`}
      >
        <div className={styles.stats}>
          <Stat title={`December 1 to ${TRAIN_START - 1} · every merge ships`} releases={before} />
          <Stat
            title={`From December ${TRAIN_START} · one train a day`}
            releases={after}
            note="Leaves between 01:00 and 12:00 UTC, and only when something merged."
          />
        </div>
        <div className={styles.wide}>
          <Yard layout={WIDE} />
        </div>
        <div className={styles.narrow}>
          <Yard layout={NARROW} />
        </div>
        <Key />
      </div>
      <DataTable />
    </div>
  );
}

/** One of the two totals over the yard: how many releases it took to ship how many changes. */
function Stat({ title, releases, note }: Readonly<{ title: string; releases: readonly Release[]; note?: string }>) {
  return (
    <div className={styles.stat}>
      <span className={styles.statTitle}>{title}</span>
      <span className={styles.statLine}>
        <span className={styles.statReleases}>{releases.length} releases</span>{' '}
        <span className={styles.statChanges}>for {changesIn(releases)} changes</span>
      </span>
      {note ? <span className={styles.statNote}>{note}</span> : null}
    </div>
  );
}

/** The yard at one size: the lit ground of the days on the train, a track per day, the trains, and the words beside them. */
function Yard({ layout }: Readonly<{ layout: Layout }>) {
  const trains = placeTrains(layout);
  return (
    <svg className={styles.yard} viewBox={`0 0 ${layout.width} ${layout.height}`} aria-hidden>
      <Ground layout={layout} />
      {DAYS.map((day) => (
        <Track key={day} layout={layout} day={day} />
      ))}
      <path
        className={styles.groundLine}
        d={`M ${layout.left - 6} ${layout.base + 3} H ${layout.width - layout.left + 6}`}
      />
      {trains.map((placed) => (
        <Train key={`${placed.release.day}-${placed.release.time}`} layout={layout} placed={placed} />
      ))}
      {trains
        .filter(({ release }) => release.kind !== 'merge')
        .map((placed) => (
          <Departure key={`${placed.release.day}-${placed.release.time}`} layout={layout} placed={placed} />
        ))}
      {layout.notes.map((note) => (
        <YardNote key={note.day} layout={layout} note={note} />
      ))}
    </svg>
  );
}

/** The days on the train stand on lit ground, behind a dashed line with the day it started. */
function Ground({ layout }: Readonly<{ layout: Layout }>) {
  const x = layout.left + (TRAIN_START - 1) * layout.column;
  return (
    <g>
      <rect className={styles.lit} x={x} y="6" width={layout.width - layout.left - x + 6} height={layout.base - 3} />
      <path className={styles.startLine} d={`M ${x} 6 V ${layout.base + 3}`} />
      <text className={styles.start} x={x + 8} y="24">
        {layout.start.map((line, index) => (
          <tspan key={line} x={x + 8} dy={index === 0 ? 0 : layout.lineStep}>
            {line}
          </tspan>
        ))}
      </text>
    </g>
  );
}

function Track({ layout, day }: Readonly<{ layout: Layout; day: number }>) {
  const x = centre(layout, day);
  const numbered = (day - 1) % layout.numberEvery === 0;
  return (
    <g>
      <path className={styles.track} d={`M ${x} 60 V ${layout.base}`} strokeWidth={layout.car.width + 6} />
      {numbered ? (
        <text className={clsx(styles.dayNumber, day >= TRAIN_START && styles.onTrainDay)} x={x} y={layout.base + 22}>
          {day}
        </text>
      ) : null}
    </g>
  );
}

/** One train on its track: the cars from the back up, and the engine at the head. */
function Train({ layout, placed: { release, bottom, top } }: Readonly<{ layout: Layout; placed: Placed }>) {
  const { car, engine } = layout;
  const x = centre(layout, release.day) - car.width / 2;
  const shoulder = top + engine / 2;
  return (
    <g className={clsx(styles.train, ENGINE_CLASS[release.kind])} style={{ '--day': release.day } as CSSProperties}>
      {release.cars.map((number, index) => (
        <rect
          key={number}
          className={styles.car}
          x={x}
          y={bottom - (index + 1) * (car.height + car.gap) + car.gap}
          width={car.width}
          height={car.height}
          rx="2"
        />
      ))}
      <path
        className={styles.engine}
        d={`M ${x} ${top + engine - 1} V ${shoulder} L ${x + car.width / 2} ${top} L ${x + car.width} ${shoulder} V ${top + engine - 1} Z`}
      />
    </g>
  );
}

/** When a train left, written over its engine, or up the track where the columns are too narrow. */
function Departure({ layout, placed: { release, top } }: Readonly<{ layout: Layout; placed: Placed }>) {
  const x = centre(layout, release.day);
  const className = clsx(styles.departure, release.kind === 'early' && styles.earlyWords);
  if (layout.timesUpright) {
    return (
      <text className={clsx(className, styles.upright)} transform={`translate(${x + 3.5} ${top - 5}) rotate(-90)`}>
        {release.time}
      </text>
    );
  }
  return (
    <text className={className} x={x} y={top - 7}>
      {release.time}
    </text>
  );
}

const NOTE_ANCHOR: Record<Note['side'], string | undefined> = {
  left: styles.endAnchored,
  right: undefined,
  over: styles.middleAnchored,
};
const NOTE_SIDE: Record<Note['side'], number> = { left: -1, right: 1, over: 0 };

/** A few words beside a track, one line under the other. */
function YardNote({ layout, note }: Readonly<{ layout: Layout; note: Note }>) {
  const x = centre(layout, note.day) + NOTE_SIDE[note.side] * (layout.car.width / 2 + 8);
  const lines = [...(note.title ? [note.title] : []), ...note.details];
  return (
    <text className={clsx(styles.note, NOTE_ANCHOR[note.side])} x={x} y={layout.base - note.up}>
      {lines.map((line, index) => (
        <tspan
          key={line}
          className={clsx(line === note.title ? styles.noteTitle : styles.noteDetail, note.early && styles.earlyWords)}
          x={x}
          dy={index === 0 ? 0 : layout.lineStep}
        >
          {line}
        </tspan>
      ))}
    </text>
  );
}

/** What an engine and a car stand for, and how the tracks read. */
function Key() {
  return (
    <ul className={styles.key}>
      <li className={styles.keyItem}>
        <svg className={styles.keyMark} viewBox="0 0 26 14" aria-hidden>
          <path className={styles.engine} d="M 0 13 V 7 L 13 0 L 26 7 V 13 Z" />
        </svg>
        Engine: one release of the site
      </li>
      <li className={styles.keyItem}>
        <svg className={styles.keyMark} viewBox="0 0 26 14" aria-hidden>
          <rect className={styles.car} x="0.75" y="1.75" width="24.5" height="10.5" rx="2" />
        </svg>
        Car: one merged change
      </li>
      <li className={styles.keyItem}>One track per day, first departure at the bottom</li>
    </ul>
  );
}

const DAY_REMARK: Record<number, string> = {
  [TRAIN_START]: ' (the release train first leaves)',
  [EARLY_FIX_DAY]: ' (one release was an early fix)',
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
          {DAYS.map((day) => (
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
