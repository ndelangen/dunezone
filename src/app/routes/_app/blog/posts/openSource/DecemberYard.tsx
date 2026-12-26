import { VisuallyHidden } from '@mantine/core';
import clsx from 'clsx';
import { useId, useRef } from 'react';
import type { CSSProperties } from 'react';

import { useSeen } from '../realtime/useSeen';
import styles from './DecemberYard.module.css';
import { ENGINES, InkFilter, PrintedSheet } from './PrintedSheet';
import { BUSIEST_DAY, EARLY_FIX_DAY, LAST_DAY, RELEASES, TRAIN_START, changesIn } from './releases';
import type { Release } from './releases';

/*
 * The figure for what the release train changed: a yard ledger for December 2026, one ruled line per day, drawn in ink on the parchment of the post's cover.
 * Every release is a train standing on its day's line, an engine with one car per change it carried, in the order they left.
 * Before December 18 almost every change is its own train; from then on one train a day carries them all, apart from the fix that left early on December 23, which is printed in red.
 * The ledger is drawn twice, wide and for a phone, and the figure's own width picks one, so the words in it never shrink past reading.
 * The trains pull in once the reader reaches the figure; a table for screen readers carries the same numbers.
 */

type Line = { text: string; strong?: boolean };

type Note = {
  /** The day whose line the first line of the note is written on; the rest follow on the lines below. */
  day: number;
  x: number;
  anchor?: 'end';
  lines: readonly Line[];
};

type Layout = {
  width: number;
  height: number;
  /** Where the trains start, right of the day numbers. */
  left: number;
  /** The first line sits one pitch under this. */
  top: number;
  /** The room from one day's line to the next. */
  pitch: number;
  /** The extra room before December 18, where the pencil line runs. */
  rift: number;
  /** The size of the rolling stock: an engine is 30 long and 16 tall at 1. */
  scale: number;
  /** The room between two trains on one line. */
  between: number;
  /** The room after a train for its departure time. */
  timeRoom: number;
  /** How far the ruled lines drift from straight. */
  drift: number;
  /** The words after the early fix's departure time. */
  early: string;
  /** Braces in the margin, each gathering a run of days, on the wide ledger only. */
  braces: readonly { from: number; to: number; x: number }[];
  notes: readonly Note[];
};

const before = RELEASES.filter((release) => release.day < TRAIN_START);
const after = RELEASES.filter((release) => release.day >= TRAIN_START);
const onDay = (day: number) => RELEASES.filter((release) => release.day === day);

const DAYS = Array.from({ length: LAST_DAY }, (_, index) => index + 1);
const busiest = onDay(BUSIEST_DAY);
const lastTrain = onDay(LAST_DAY);

const tally = (releases: readonly Release[]) => `${releases.length} releases for ${changesIn(releases)} changes`;
const BUSIEST_LINE = { text: `Dec ${BUSIEST_DAY}: ${tally(busiest)}` };

const WIDE: Layout = {
  width: 1000,
  height: 524,
  left: 70,
  top: 16,
  pitch: 19.5,
  rift: 12,
  scale: 1,
  between: 10,
  timeRoom: 48,
  drift: 3,
  early: 'the early fix, 3168, left on its own',
  braces: [
    { from: 1, to: TRAIN_START - 1, x: 742 },
    { from: TRAIN_START, to: LAST_DAY, x: 742 },
  ],
  notes: [
    { day: 1, x: 142, lines: [{ text: 'An engine is one release of the site; each car is one change it carried.' }] },
    { day: BUSIEST_DAY + 1, x: 714, anchor: 'end', lines: [BUSIEST_LINE] },
    {
      day: 9,
      x: 766,
      lines: [{ text: `Dec 1 to ${TRAIN_START - 1}, every merge shipped:` }, { text: tally(before), strong: true }],
    },
    {
      day: TRAIN_START + 1,
      x: 300,
      lines: [
        { text: `From Dec ${TRAIN_START} the site ships on a train:` },
        { text: 'one a day, between 01:00 and 12:00 UTC,' },
        { text: 'and only when something merged.' },
      ],
    },
    {
      day: 21,
      x: 766,
      lines: [{ text: `Dec ${TRAIN_START} to ${LAST_DAY}, on the train:` }, { text: tally(after), strong: true }],
    },
  ],
};

const NARROW: Layout = {
  width: 360,
  height: 546,
  left: 24,
  top: 12,
  pitch: 20.5,
  rift: 12,
  scale: 0.5,
  between: 5,
  timeRoom: 42,
  drift: 2,
  early: 'early fix, 3168',
  braces: [],
  notes: [
    { day: 1, x: 62, lines: [{ text: 'an engine is a release, a car a change it carried' }] },
    { day: BUSIEST_DAY + 1, x: 346, anchor: 'end', lines: [BUSIEST_LINE] },
    {
      day: 10,
      x: 350,
      anchor: 'end',
      lines: [{ text: `Dec 1 to ${TRAIN_START - 1}, every merge shipped:` }, { text: tally(before), strong: true }],
    },
    {
      day: TRAIN_START + 1,
      x: 118,
      lines: [
        { text: `From Dec ${TRAIN_START} the site ships on a train:` },
        { text: 'one a day, between 01:00 and 12:00 UTC,' },
        { text: 'and only when something merged.' },
      ],
    },
    { day: 24, x: 350, anchor: 'end', lines: [{ text: `on the train: ${tally(after)}`, strong: true }] },
  ],
};

/** The rule a day's trains stand on. */
const rail = (layout: Layout, day: number) => layout.top + day * layout.pitch + (day >= TRAIN_START ? layout.rift : 0);

/** A car is 21 long at 1, coupling included. */
const CAR_LENGTH = 21;
const trainLength = (layout: Layout, release: Release) => (30 + release.cars.length * CAR_LENGTH) * layout.scale;

type Placed = { release: Release; x: number; end: number; index: number };

/** Every train with the stretch of its day's line it stands on, the day's first departure nearest the margin. */
function placeTrains(layout: Layout): Placed[] {
  return DAYS.flatMap((day) => {
    let x = layout.left;
    return onDay(day).map((release, index) => {
      const placed = { release, x, end: x + trainLength(layout, release), index };
      x = placed.end + layout.between + (release.kind === 'merge' ? 0 : layout.timeRoom);
      return placed;
    });
  });
}

/* The cars, each 21 long with its coupling: a box car, an open wagon under a load, a tank car and a flat car with crates. */
const CARS = [
  'M -0.6 10.9 H 1.6 M 1.6 11.7 V 4.5 H 19.6 V 11.7 Z M 0.9 4.3 H 20.3 M 8.3 4.7 V 11.5 M 12.9 4.7 V 11.5',
  'M -0.6 10.9 H 1.7 M 1.7 11.7 V 7.2 H 19.5 V 11.7 Z M 3.2 7 Q 6 3.1 9.4 5.2 Q 13 2.6 17.9 6.9',
  'M -0.6 10.9 H 1.6 M 4.6 5.3 H 16.4 Q 19.6 5.3 19.5 8.5 Q 19.6 11.6 16.4 11.7 H 4.6 Q 1.5 11.6 1.6 8.5 Q 1.5 5.3 4.6 5.3 Z M 9 5.1 V 3.4 H 12.2 V 5.1',
  'M -0.6 10.9 H 1.5 M 1.5 11.7 V 10.1 H 19.7 V 11.7 Z M 3.6 10 V 5.2 H 9.6 V 10 M 11.2 10 V 6.6 H 17.6 V 10',
] as const;
const CAR_WHEELS =
  'M 3.5 13.8 a 1.9 1.9 0 1 0 3.8 0 a 1.9 1.9 0 1 0 -3.8 0 Z M 13.9 13.8 a 1.9 1.9 0 1 0 3.8 0 a 1.9 1.9 0 1 0 -3.8 0 Z';

export function DecemberYard() {
  const rootRef = useRef<HTMLDivElement>(null);
  const { armed, seen } = useSeen(rootRef);

  return (
    <div ref={rootRef} className={clsx(styles.root, armed && !seen && styles.waiting)}>
      <div
        role="img"
        aria-label={`A yard ledger with one line per day of December 1 to ${LAST_DAY}, 2026. Every release of dune.zone is a train: an engine with one car per change it carried. From December 1 to ${TRAIN_START - 1}, when every merge shipped, ${before.length} releases carried ${changesIn(before)} changes; December ${BUSIEST_DAY} alone had ${busiest.length} releases for ${changesIn(busiest)} changes. From December ${TRAIN_START}, on the release train, ${after.length} releases carried ${changesIn(after)} changes: one train a day at most, no train on a day with nothing new, and one fix that left early on December ${EARLY_FIX_DAY}. The train of December ${LAST_DAY} carried ${changesIn(lastTrain)} changes.`}
      >
        <PrintedSheet
          title="Yard ledger, December 2026"
          corner="All times UTC"
          lead="One line a day, and on it every release that left for dune.zone, in the order they left."
        >
          <div className={styles.wide}>
            <Ledger layout={WIDE} />
          </div>
          <div className={styles.narrow}>
            <Ledger layout={NARROW} />
          </div>
        </PrintedSheet>
      </div>
      <DataTable />
    </div>
  );
}

/** The ledger at one size: the ruled lines, the trains on them, and the words written between. */
function Ledger({ layout }: Readonly<{ layout: Layout }>) {
  const ink = useId().replaceAll(':', '');
  const trains = placeTrains(layout);
  return (
    <svg className={styles.ledger} viewBox={`0 0 ${layout.width} ${layout.height}`} aria-hidden>
      <defs>
        <InkFilter id={ink} width={layout.width} height={layout.height} drift={layout.drift} />
      </defs>
      <g filter={`url(#${ink})`}>
        <Ruling layout={layout} />
      </g>
      {DAYS.map((day) => (
        <text key={day} className={styles.dayNumber} x={layout.left - 11} y={rail(layout, day) - 3.5}>
          {day}
        </text>
      ))}
      {trains.map((placed) => (
        <Train key={`${placed.release.day}-${placed.release.time}`} layout={layout} placed={placed} />
      ))}
      {trains
        .filter(({ release }) => release.kind !== 'merge')
        .map((placed) => (
          <Departure key={`${placed.release.day}-${placed.release.time}`} layout={layout} placed={placed} />
        ))}
      {layout.notes.map((note) => (
        <LedgerNote key={note.day} layout={layout} note={note} />
      ))}
    </svg>
  );
}

/** The ruled page: a line per day, the margin the day numbers stand in, the braces, and a pencil line where the train starts. */
function Ruling({ layout }: Readonly<{ layout: Layout }>) {
  const margin = layout.left - 6;
  const pencil = rail(layout, TRAIN_START - 1) + layout.rift / 2 + 1;
  return (
    <g>
      {DAYS.map((day) => (
        <path key={day} className={styles.rule} d={`M 4 ${rail(layout, day)} H ${layout.width - 4}`} />
      ))}
      <path className={styles.margin} d={`M ${margin} ${layout.top + 2} V ${layout.height - 4}`} />
      {layout.braces.map((brace) => (
        <path key={brace.from} className={styles.brace} d={bracePath(layout, brace)} />
      ))}
      <path className={styles.pencil} d={`M 2 ${pencil + 1.2} L ${layout.width - 2} ${pencil - 1.2}`} />
    </g>
  );
}

/** A brace down the margin, from the top of its first day's train to its last day's line, pointing at the words beside it. */
function bracePath(layout: Layout, { from, to, x }: Layout['braces'][number]) {
  const top = rail(layout, from) - 15 * layout.scale;
  const bottom = rail(layout, to);
  const middle = (top + bottom) / 2;
  return `M ${x} ${top} q 8 0 8 9 V ${middle - 9} q 0 9 8 9 q -8 0 -8 9 V ${bottom - 9} q 0 9 -8 9`;
}

/** One train on its line: the engine at the head, nearest the margin, and its cars behind. */
function Train({ layout, placed: { release, x, index } }: Readonly<{ layout: Layout; placed: Placed }>) {
  const { scale } = layout;
  const y = rail(layout, release.day) - 16 * scale;
  return (
    <g className={styles.train} style={{ '--day': release.day } as CSSProperties}>
      <g className={clsx(release.kind === 'early' && styles.early)} transform={`translate(${x} ${y}) scale(${scale})`}>
        <path className={styles.engine} d={ENGINES[(release.day + index) % ENGINES.length]} />
        {release.cars.map((number, position) => (
          <g key={number} transform={`translate(${30 + position * CAR_LENGTH} 0)`}>
            <path className={styles.car} d={CARS[number % CARS.length]} />
            <path className={styles.wheels} d={CAR_WHEELS} />
          </g>
        ))}
      </g>
    </g>
  );
}

/** What is written after a train that left on the daily run or ahead of it: when it left, and a few words where the post quotes it. */
function Departure({ layout, placed: { release, end } }: Readonly<{ layout: Layout; placed: Placed }>) {
  const remark = REMARK[release.kind](layout, release);
  return (
    <text
      className={clsx(styles.departure, release.kind === 'early' && styles.earlyWords)}
      x={end + 3 + 3 * layout.scale}
      y={rail(layout, release.day) - 3.5}
    >
      <tspan className={styles.time}>{release.time}</tspan>
      {remark ? <tspan dx={2 + 4 * layout.scale}>{remark}</tspan> : null}
    </text>
  );
}

const REMARK: Record<Release['kind'], (layout: Layout, release: Release) => string | undefined> = {
  merge: () => undefined,
  train: (_, release) => (release.day === LAST_DAY ? `${release.cars.length} changes on one train` : undefined),
  early: (layout) => layout.early,
};

/** A few words written on the ledger's lines, one line under the other. */
function LedgerNote({ layout, note }: Readonly<{ layout: Layout; note: Note }>) {
  return (
    <text className={clsx(styles.note, note.anchor && styles.endAnchored)}>
      {note.lines.map((line, index) => (
        <tspan
          key={line.text}
          className={clsx(line.strong && styles.strong)}
          x={note.x}
          y={rail(layout, note.day + index) - 4}
        >
          {line.text}
        </tspan>
      ))}
    </text>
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
