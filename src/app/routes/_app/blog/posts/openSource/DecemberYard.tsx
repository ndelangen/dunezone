import { VisuallyHidden } from '@mantine/core';
import clsx from 'clsx';
import { useRef } from 'react';
import type { CSSProperties } from 'react';

import { useSeen } from '../realtime/useSeen';
import styles from './DecemberYard.module.css';
import { BUSIEST_DAY, EARLY_FIX_DAY, LAST_DAY, RELEASES, TRAIN_START, changesIn } from './releases';
import type { Release } from './releases';

/*
 * The figure for what the release train changed: a ledger for December 2026, one ruled line per day, drawn in the sand ink the earlier posts' figures use.
 * Every release is a train standing on its day's line, a filled engine with one outlined car per change it carried, in the order they left.
 * Before December 18 almost every change is its own train; from then on one train a day carries them all, apart from the fix that left early on December 23, which is drawn in spice.
 * The ledger is drawn twice, wide and for a phone, and the figure's own width picks one, so the words in it never shrink past reading.
 * The page artwork shows through the figure, so the words written on the ledger sit on a soft patch of the page's colour.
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

/** A run of days summed up in the margin of the wide ledger: a rule down its days, and its totals beside it. */
type Tally = {
  from: number;
  to: number;
  title: string;
  how: string;
  releases: readonly Release[];
  /** The run on the train is the one the post is about, so its numbers take the spice. */
  lit?: boolean;
};

type Layout = {
  width: number;
  height: number;
  /** Where the trains start, right of the day numbers. */
  left: number;
  /** Where the ruled lines end. */
  right: number;
  /** The first line sits one pitch under this. */
  top: number;
  /** The room from one day's line to the next. */
  pitch: number;
  /** The extra room before December 18, where the dividing line runs. */
  rift: number;
  /** The size of the rolling stock: an engine is 22 long and 12 tall at 1. */
  scale: number;
  /** The room between two trains on one line. */
  between: number;
  /** The room after a train for its departure time. */
  timeRoom: number;
  /** The words after the early fix's departure time. */
  early: string;
  tallies: readonly Tally[];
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

const TRAIN_NOTE: readonly Line[] = [
  { text: `From Dec ${TRAIN_START} the site ships on a train:` },
  { text: 'one a day, between 01:00 and 12:00 UTC,' },
  { text: 'and only when something merged.' },
];

const WIDE: Layout = {
  width: 880,
  height: 486,
  left: 56,
  right: 606,
  top: 10,
  pitch: 18,
  rift: 16,
  scale: 1,
  between: 9,
  timeRoom: 44,
  early: 'the early fix, 3168, left on its own',
  tallies: [
    {
      from: 1,
      to: TRAIN_START - 1,
      title: `Dec 1 to ${TRAIN_START - 1}`,
      how: 'every merge shipped',
      releases: before,
    },
    {
      from: TRAIN_START,
      to: LAST_DAY,
      title: `Dec ${TRAIN_START} to ${LAST_DAY}`,
      how: 'on the release train',
      releases: after,
      lit: true,
    },
  ],
  notes: [
    { day: BUSIEST_DAY + 1, x: 522, anchor: 'end', lines: [BUSIEST_LINE] },
    { day: TRAIN_START + 1, x: 300, lines: TRAIN_NOTE },
  ],
};

const NARROW: Layout = {
  width: 360,
  height: 532,
  left: 26,
  right: 356,
  top: 8,
  pitch: 20,
  rift: 14,
  scale: 0.66,
  between: 5,
  timeRoom: 40,
  early: 'early fix, 3168',
  tallies: [],
  notes: [
    { day: BUSIEST_DAY + 1, x: 352, anchor: 'end', lines: [BUSIEST_LINE] },
    {
      day: 10,
      x: 352,
      anchor: 'end',
      lines: [{ text: `Dec 1 to ${TRAIN_START - 1}, every merge shipped:` }, { text: tally(before), strong: true }],
    },
    { day: TRAIN_START + 1, x: 104, lines: TRAIN_NOTE },
    { day: 24, x: 352, anchor: 'end', lines: [{ text: `on the train: ${tally(after)}`, strong: true }] },
  ],
};

/** The rule a day's trains stand on. */
const rail = (layout: Layout, day: number) => layout.top + day * layout.pitch + (day >= TRAIN_START ? layout.rift : 0);

/** At 1 an engine is 22 long and a car 14, coupling included; both stand 12 tall on their rail. */
const ENGINE_LENGTH = 22;
const CAR_LENGTH = 14;
const STOCK_HEIGHT = 12;
const trainLength = (layout: Layout, release: Release) =>
  (ENGINE_LENGTH + release.cars.length * CAR_LENGTH) * layout.scale;

type Placed = { release: Release; x: number; end: number };

/** Every train with the stretch of its day's line it stands on, the day's first departure nearest the margin. */
function placeTrains(layout: Layout): Placed[] {
  return DAYS.flatMap((day) => {
    let x = layout.left;
    return onDay(day).map((release) => {
      const placed = { release, x, end: x + trainLength(layout, release) };
      x = placed.end + layout.between + (release.kind === 'merge' ? 0 : layout.timeRoom);
      return placed;
    });
  });
}

/* An engine heading left, with its stack, its cab and the cab's window cut out, on three wheels. */
const ENGINE = 'M 0.4 9.6 L 2 7.6 V 5 H 4.3 V 2.2 H 7 V 5 H 12 V 1.2 H 20.6 V 9.6 Z M 14.6 3.3 H 18.4 V 5.8 H 14.6 Z';
const ENGINE_WHEELS: readonly (readonly [number, number])[] = [
  [5.4, 2],
  [10.6, 2],
  [16.8, 2.5],
];
/* A car behind its coupling, on two wheels. */
const CAR_WHEELS = [4.4, 9.6] as const;

export function DecemberYard() {
  const rootRef = useRef<HTMLDivElement>(null);
  const { armed, seen } = useSeen(rootRef);

  return (
    <div ref={rootRef} className={clsx(styles.root, armed && !seen && styles.waiting)}>
      <div
        role="img"
        aria-label={`A ledger with one line per day of December 1 to ${LAST_DAY}, 2026. Every release of dune.zone is a train: an engine with one car per change it carried. From December 1 to ${TRAIN_START - 1}, when every merge shipped, ${before.length} releases carried ${changesIn(before)} changes; December ${BUSIEST_DAY} alone had ${busiest.length} releases for ${changesIn(busiest)} changes. From December ${TRAIN_START}, on the release train, ${after.length} releases carried ${changesIn(after)} changes: one train a day at most, no train on a day with nothing new, and one fix that left early on December ${EARLY_FIX_DAY}. The train of December ${LAST_DAY} carried ${changesIn(lastTrain)} changes.`}
      >
        <div className={styles.wide}>
          <Ledger layout={WIDE} />
        </div>
        <div className={styles.narrow}>
          <Ledger layout={NARROW} />
        </div>
      </div>
      <Legend />
      <DataTable />
    </div>
  );
}

/** The ledger at one size: the ruled lines, the trains on them, and the words written between. */
function Ledger({ layout }: Readonly<{ layout: Layout }>) {
  const trains = placeTrains(layout);
  return (
    <div className={styles.page}>
      <div className={styles.under} aria-hidden>
        {layout.notes.map((note) => (
          <span key={note.day} className={styles.backing} style={patch(layout, noteBox(layout, note))} />
        ))}
        {layout.tallies.map((entry) => (
          <span key={entry.from} className={styles.backing} style={patch(layout, tallyBox(layout, entry))} />
        ))}
      </div>
      <svg className={styles.ledger} viewBox={`0 0 ${layout.width} ${layout.height}`} aria-hidden>
        <Ruling layout={layout} />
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
        {layout.tallies.map((entry) => (
          <MarginTally key={entry.from} layout={layout} entry={entry} />
        ))}
      </svg>
    </div>
  );
}

/** The ruled page: a hairline per day with its number in the margin, and a spice line where the train starts. */
function Ruling({ layout }: Readonly<{ layout: Layout }>) {
  const divide = rail(layout, TRAIN_START - 1) + layout.rift / 2 + 1;
  return (
    <g>
      {DAYS.map((day) => (
        <g key={day}>
          <path className={styles.rule} d={`M ${layout.left - 6} ${rail(layout, day)} H ${layout.right}`} />
          <text className={styles.dayNumber} x={layout.left - 12} y={rail(layout, day) - 3}>
            {day}
          </text>
        </g>
      ))}
      <path className={styles.divide} d={`M 2 ${divide} H ${layout.right}`} />
    </g>
  );
}

/** One train on its line: the engine at the head, nearest the margin, and its cars behind. */
function Train({ layout, placed: { release, x } }: Readonly<{ layout: Layout; placed: Placed }>) {
  const { scale } = layout;
  const y = rail(layout, release.day) - STOCK_HEIGHT * scale;
  return (
    <g className={styles.train} style={{ '--day': release.day } as CSSProperties}>
      <g className={clsx(release.kind === 'early' && styles.early)} transform={`translate(${x} ${y}) scale(${scale})`}>
        <Engine />
        {release.cars.map((number, position) => (
          <Car key={number} x={ENGINE_LENGTH + position * CAR_LENGTH} />
        ))}
      </g>
    </g>
  );
}

/** The engine: one release of the site. */
function Engine() {
  return (
    <g className={styles.engine}>
      <path d={ENGINE} />
      {ENGINE_WHEELS.map(([x, r]) => (
        <circle key={x} cx={x} cy={STOCK_HEIGHT - r} r={r} />
      ))}
    </g>
  );
}

/** A car: one change the release carried. */
function Car({ x }: Readonly<{ x: number }>) {
  return (
    <g transform={`translate(${x} 0)`}>
      <path
        className={styles.car}
        d="M -1.6 8 H 1.5 M 2.7 3.6 H 11.3 Q 12.5 3.6 12.5 4.8 V 9.6 H 1.5 V 4.8 Q 1.5 3.6 2.7 3.6 Z"
      />
      {CAR_WHEELS.map((wheel) => (
        <circle key={wheel} className={styles.wheel} cx={wheel} cy={STOCK_HEIGHT - 1.6} r="1.6" />
      ))}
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
      y={rail(layout, release.day) - 3}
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

type Box = { x: number; y: number; width: number; height: number };

/** A patch's place on the ledger as shares of the drawing, so it follows the drawing at any width. */
const patch = (layout: Layout, box: Box): CSSProperties => ({
  left: `${(box.x / layout.width) * 100}%`,
  top: `${(box.y / layout.height) * 100}%`,
  width: `${(box.width / layout.width) * 100}%`,
  height: `${(box.height / layout.height) * 100}%`,
});

/** The room one letter of a note takes, near enough for the patch under it. */
const LETTER = 6.1;

/** The patch under a note: its lines' full width and height, with a little room around. */
function noteBox(layout: Layout, note: Note): Box {
  const width = Math.max(...note.lines.map((line) => line.text.length)) * LETTER + 12;
  const top = rail(layout, note.day) - 15;
  return {
    x: (note.anchor === 'end' ? note.x - width + 12 : note.x) - 6,
    y: top,
    width,
    height: rail(layout, note.day + note.lines.length - 1) + 2 - top,
  };
}

/** The patch under a margin tally, from its name down to the labels of its totals. */
function tallyBox(layout: Layout, entry: Tally): Box {
  const middle = (rail(layout, entry.from) - STOCK_HEIGHT * layout.scale + rail(layout, entry.to)) / 2;
  return { x: layout.right + 32, y: middle - 38, width: 200, height: 82 };
}

/** A few words written on the ledger's lines, one line under the other. */
function LedgerNote({ layout, note }: Readonly<{ layout: Layout; note: Note }>) {
  return (
    <text className={styles.note} textAnchor={note.anchor}>
      {note.lines.map((line, index) => (
        <tspan
          key={line.text}
          className={clsx(line.strong && styles.strong)}
          x={note.x}
          y={rail(layout, note.day + index) - 3.5}
        >
          {line.text}
        </tspan>
      ))}
    </text>
  );
}

/** A run of days in the wide ledger's margin: a rule down the days it sums, then its name and its two totals. */
function MarginTally({ layout, entry }: Readonly<{ layout: Layout; entry: Tally }>) {
  const x = layout.right + 22;
  const top = rail(layout, entry.from) - STOCK_HEIGHT * layout.scale;
  const bottom = rail(layout, entry.to);
  const middle = (top + bottom) / 2;
  return (
    <g className={clsx(styles.tally, entry.lit && styles.lit)}>
      <path className={styles.span} d={`M ${x - 5} ${top} H ${x} V ${bottom} H ${x - 5}`} />
      <text className={styles.tallyTitle} x={x + 18} y={middle - 24}>
        {entry.title}
      </text>
      <text className={styles.note} x={x + 18} y={middle - 10}>
        {entry.how}
      </text>
      <Count x={x + 18} y={middle + 24} count={entry.releases.length} label="releases" />
      <Count x={x + 118} y={middle + 24} count={changesIn(entry.releases)} label="changes" />
    </g>
  );
}

/** A total in large numerals over its small label, as the ledger of the faction post sets its tallies. */
function Count({ x, y, count, label }: Readonly<{ x: number; y: number; count: number; label: string }>) {
  return (
    <>
      <text className={styles.count} x={x} y={y}>
        {count}
      </text>
      <text className={styles.countLabel} x={x} y={y + 14}>
        {label}
      </text>
    </>
  );
}

/** What an engine and a car stand for. */
function Legend() {
  return (
    <ul className={styles.legend}>
      <li className={styles.key}>
        <svg className={styles.glyph} viewBox="0 0 22 12" aria-hidden>
          <Engine />
        </svg>
        an engine is one release of the site
      </li>
      <li className={styles.key}>
        <svg className={styles.glyph} viewBox="0 0 14 12" aria-hidden>
          <Car x={0} />
        </svg>
        a car is one change it carried
      </li>
      <li className={styles.key}>all times UTC</li>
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
