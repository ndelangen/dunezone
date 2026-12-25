import { VisuallyHidden } from '@mantine/core';
import { arrakisBoard } from '@shared/boards/geometry';
import { CanvasScale } from '@ui/layout/CanvasScale';
import clsx from 'clsx';
import { useRef } from 'react';
import type { CSSProperties } from 'react';

import { BoardMap } from '@game/assets/board/Board';
import { Token } from '@game/assets/faction/token/Token';
import { disc } from '@game/data/sizes';
import { factionTokenFixtures } from '@game/fixtures/factionTokens';

import { useSeen } from '../realtime/useSeen';
import styles from './ChangeMetro.module.css';

/*
 * The figure for how a change reaches the live site: one real change followed on a metro map.
 * Pull request #3168, the fix for two Play crashes, leaves the main line on its own branch, passes each required check as a signal showing green at the time it finished, merges at 09:47 UTC on December 23, 2026, and takes the express to dune.zone.
 * The dotted line is the daily train it would otherwise have waited for.
 * Times are GitHub's: the pull request, the check runs on its last commit, and the "Deploy production" runs.
 * The map is drawn twice, left to right and top to bottom for a phone, and the figure's own width picks one, so the words on it never shrink past reading.
 * The route draws itself and the signals turn green in order once the reader reaches the figure.
 */

type Check = {
  name: string;
  /** When the check's last run finished, UTC. */
  time: string;
  /** The name over two lines, where a phone has no room for it on one. */
  phone?: readonly string[];
};

/** The required checks, in the order they finished. */
const SIGNALS: readonly Check[] = [
  { name: 'Lint and types', time: '02:15' },
  { name: 'Storybook', time: '02:24' },
  { name: 'Unit tests', time: '02:25' },
  { name: 'Real games in a browser', time: '02:36', phone: ['Real games', 'in a browser'] },
];

const PLAYERS = ['atreides', 'harkonnen', 'fremen', 'emperor', 'guild', 'beneGesserit'] as const;

const board = arrakisBoard();

type Point = { x: number; y: number };

type Stop = Point & {
  /** Where the words start, and which way they run from there. */
  label: Point & { anchor: 'start' | 'middle' | 'end' };
  title: string;
  time?: string;
  note?: readonly string[];
  /** The merge is the map's one interchange, drawn larger. */
  big?: boolean;
  /** The site's stop is the board itself, so it gets no dot. */
  bare?: boolean;
};

/** A signal's parts, each as an offset from the point on the track it guards. */
type SignalShape = {
  mast: string;
  box: Point & { width: number; height: number };
  dark: Point;
  green: Point;
  time: Point & { anchor: 'start' | 'middle' };
  /** The name runs down and away from the track on the wide map, and sits beside the lamps on a phone, where a long one takes two lines. */
  name: Point & { turn: number; wraps: boolean };
};

type Layout = {
  width: number;
  height: number;
  /** The main line up to the merge, the daily train's detour, and the change's own route. */
  main: string;
  train: string;
  route: string;
  mainCaption: Point;
  express: Point & { anchor: 'start' | 'middle' };
  signalCaption: Point & { anchor: 'start' | 'middle'; lines: readonly string[] };
  signals: readonly Point[];
  signal: SignalShape;
  stops: readonly Stop[];
  /** The board at the end of the line: its centre, its radius, and where the first player sits around it. */
  site: Point & { radius: number; token: number; firstSeat: number };
};

const WIDE: Layout = {
  width: 1000,
  height: 424,
  main: 'M 16 92 H 725',
  train: 'M 725 92 L 775 200 H 800 L 890 92',
  route: 'M 40 92 L 150 257 H 590 L 725 92 H 890',
  mainCaption: { x: 20, y: 74 },
  express: { x: 766, y: 74, anchor: 'middle' },
  signalCaption: { x: 440, y: 127, anchor: 'middle', lines: ['Every signal has to show green'] },
  signals: [350, 410, 470, 530].map((x) => ({ x, y: 257 })),
  signal: {
    mast: 'M 0 -6 V -50',
    box: { x: -17, y: -98, width: 34, height: 52 },
    dark: { x: 0, y: -82 },
    green: { x: 0, y: -62 },
    time: { x: 0, y: -108, anchor: 'middle' },
    name: { x: -4, y: 28, turn: 32, wraps: false },
  },
  stops: [
    { x: 150, y: 257, label: { x: 132, y: 297, anchor: 'middle' }, title: 'Own branch', note: ['9 files changed'] },
    { x: 262, y: 257, label: { x: 270, y: 297, anchor: 'middle' }, title: 'Pull request', time: '02:05' },
    { x: 725, y: 92, label: { x: 733, y: 34, anchor: 'end' }, title: 'Merged to main', time: '09:47', big: true },
    {
      x: 775,
      y: 200,
      label: { x: 735, y: 254, anchor: 'middle' },
      title: 'Wait for the train',
      time: 'Dec 24 · 03:40',
      note: ['the Dec 23 train left at 02:52'],
    },
    {
      x: 890,
      y: 92,
      label: { x: 890, y: 190, anchor: 'middle' },
      title: 'dune.zone',
      time: 'live 09:52',
      note: ['18 hours before the train'],
      bare: true,
    },
  ],
  site: { x: 890, y: 92, radius: 50, token: 24, firstSeat: -150 },
};

const NARROW: Layout = {
  width: 360,
  height: 866,
  main: 'M 30 14 V 580',
  train: 'M 30 580 L 150 650 V 690 L 104 772',
  route: 'M 30 40 L 92 100 V 500 L 30 580 V 690 L 104 772',
  mainCaption: { x: 46, y: 24 },
  express: { x: 46, y: 672, anchor: 'start' },
  signalCaption: { x: 112, y: 212, anchor: 'start', lines: ['Every signal', 'has to show green'] },
  signals: [262, 320, 378, 436].map((y) => ({ x: 92, y })),
  signal: {
    mast: 'M 6 0 H 20',
    box: { x: 20, y: -15, width: 48, height: 30 },
    dark: { x: 35, y: 0 },
    green: { x: 53, y: 0 },
    time: { x: 78, y: -7, anchor: 'start' },
    name: { x: 78, y: 10, turn: 0, wraps: true },
  },
  stops: [
    { x: 92, y: 100, label: { x: 114, y: 98, anchor: 'start' }, title: 'Own branch', note: ['9 files changed'] },
    { x: 92, y: 160, label: { x: 114, y: 156, anchor: 'start' }, title: 'Pull request', time: '02:05' },
    { x: 30, y: 580, label: { x: 74, y: 556, anchor: 'start' }, title: 'Merged to main', time: '09:47', big: true },
    {
      x: 150,
      y: 650,
      label: { x: 172, y: 640, anchor: 'start' },
      title: 'Wait for the train',
      time: 'Dec 24 · 03:40',
      note: ['the Dec 23 train', 'left at 02:52'],
    },
    {
      x: 104,
      y: 772,
      label: { x: 194, y: 760, anchor: 'start' },
      title: 'dune.zone',
      time: 'live 09:52',
      note: ['18 hours before', 'the train'],
      bare: true,
    },
  ],
  site: { x: 104, y: 772, radius: 54, token: 24, firstSeat: -156 },
};

const ANCHOR = { start: undefined, middle: styles.middleAnchored, end: styles.endAnchored } as const;

export function ChangeMetro() {
  const rootRef = useRef<HTMLDivElement>(null);
  const { armed, seen } = useSeen(rootRef);

  return (
    <div ref={rootRef} className={clsx(styles.root, armed && !seen && styles.waiting)}>
      <div
        className={styles.picture}
        role="img"
        aria-label={`A metro map following one change, pull request 3168, a fix for two Play crashes, on December 23, 2026, in UTC. It leaves the main line on its own branch and becomes a pull request at 02:05. Every signal on its route has to show green: ${SIGNALS.map(({ name, time }) => `${name} at ${time}`).join(', ')}. It merges to main at 09:47 and takes the express to dune.zone, live at 09:52. A dotted line shows the daily train it would otherwise have waited for, which left on December 24 at 03:40, 18 hours later.`}
      >
        <Ticket />
        <div className={styles.wide}>
          <MetroMap layout={WIDE} />
        </div>
        <div className={styles.narrow}>
          <MetroMap layout={NARROW} />
        </div>
      </div>
      <Timetable />
    </div>
  );
}

/** The change's ticket: its number, what it does, and the day it travelled. */
function Ticket() {
  return (
    <div className={styles.ticket}>
      <div className={styles.ticketStub}>
        <span className={styles.ticketKind}>Change</span>
        <span className={styles.ticketNumber}>#3168</span>
      </div>
      <div className={styles.ticketBody}>
        <span className={styles.ticketTitle}>Fix two Play crashes: older Safari, and canvases over the GPU limit</span>
        <span className={styles.ticketMeta}>December 23, 2026 · all times UTC · a fix for the live site</span>
      </div>
    </div>
  );
}

/** The map at one size: the lines, the signals and stops on them, and the site's board at the end. */
function MetroMap({ layout }: Readonly<{ layout: Layout }>) {
  return (
    <CanvasScale canvasWidth={layout.width} canvasHeight={layout.height}>
      <svg className={styles.map} viewBox={`0 0 ${layout.width} ${layout.height}`} aria-hidden>
        <Tracks layout={layout} />
        <text
          className={clsx(styles.caption, ANCHOR[layout.signalCaption.anchor])}
          x={layout.signalCaption.x}
          y={layout.signalCaption.y}
        >
          <Lines x={layout.signalCaption.x} step={17} lines={layout.signalCaption.lines} />
        </text>
        {SIGNALS.map((check, index) => (
          <Signal key={check.name} check={check} at={layout.signals[index]} shape={layout.signal} index={index} />
        ))}
        {layout.stops.map((stop) => (
          <StopMark key={stop.title} stop={stop} />
        ))}
      </svg>
      <Terminus site={layout.site} />
    </CanvasScale>
  );
}

/** The three lines: main up to the merge, the daily train's dotted detour, and over both the change's own route. */
function Tracks({ layout }: Readonly<{ layout: Layout }>) {
  return (
    <g>
      <path className={styles.main} d={layout.main} />
      <text className={styles.caption} x={layout.mainCaption.x} y={layout.mainCaption.y}>
        Main line
      </text>
      <path className={styles.trainLine} d={layout.train} />
      <path className={styles.route} d={layout.route} pathLength="1" />
      <text
        className={clsx(styles.caption, styles.express, ANCHOR[layout.express.anchor])}
        x={layout.express.x}
        y={layout.express.y}
      >
        Express
      </text>
    </g>
  );
}

/** One check as a signal beside the route: a mast, two lamps with the lower one green, when it turned green, and its name. */
function Signal({ check, at, shape, index }: Readonly<{ check: Check; at: Point; shape: SignalShape; index: number }>) {
  const name = shape.name.wraps && check.phone ? check.phone : [check.name];
  return (
    <g transform={`translate(${at.x} ${at.y})`} style={{ '--step': index } as CSSProperties}>
      <path className={styles.mast} d={shape.mast} />
      <rect className={styles.lampBox} {...shape.box} rx="9" />
      <circle className={styles.lampOff} cx={shape.dark.x} cy={shape.dark.y} r="7.5" />
      <circle className={styles.lampOn} cx={shape.green.x} cy={shape.green.y} r="8.5" />
      <text className={clsx(styles.signalTime, ANCHOR[shape.time.anchor])} x={shape.time.x} y={shape.time.y}>
        {check.time}
      </text>
      <text
        className={styles.signalName}
        transform={`translate(${shape.name.x} ${shape.name.y}) rotate(${shape.name.turn})`}
      >
        <Lines x={0} step={16} lines={name} />
      </text>
      <circle className={styles.passed} r="5" />
    </g>
  );
}

/** Lines of one text, each under the one before. */
function Lines({ x, step, lines }: Readonly<{ x: number; step: number; lines: readonly string[] }>) {
  return lines.map((line, index) => (
    <tspan key={line} x={x} dy={index === 0 ? 0 : step}>
      {line}
    </tspan>
  ));
}

/** A stop's dot on the line and its words: the name, a time in gold, and a note. */
function StopMark({ stop }: Readonly<{ stop: Stop }>) {
  const { x, y } = stop.label;
  return (
    <g>
      {stop.bare ? null : <circle className={styles.stop} cx={stop.x} cy={stop.y} r={stop.big ? 14 : 10.5} />}
      <text className={ANCHOR[stop.label.anchor]} x={x} y={y}>
        <tspan className={styles.stopTitle}>{stop.title}</tspan>
        {stop.time ? (
          <tspan className={styles.stopTime} x={x} dy="21">
            {stop.time}
          </tspan>
        ) : null}
        {(stop.note ?? []).map((line, index) => (
          <tspan key={line} className={styles.stopNote} x={x} dy={index === 0 ? 19 : 16}>
            {line}
          </tspan>
        ))}
      </text>
    </g>
  );
}

/** The end of the line: the site's Arrakis board, with six players seated around it. */
function Terminus({ site }: Readonly<{ site: Layout['site'] }>) {
  const ring = site.radius + site.token / 2 + 2;
  return (
    <>
      <div className={styles.board} style={placed(site, site.radius * 2)}>
        <BoardMap board={board} />
      </div>
      {PLAYERS.map((key, index) => {
        const angle = ((site.firstSeat + index * 60) * Math.PI) / 180;
        const seat = { x: site.x + Math.cos(angle) * ring, y: site.y + Math.sin(angle) * ring };
        return (
          <div key={key} className={styles.player} style={placed(seat, site.token)}>
            <CanvasScale canvasWidth={disc.width} canvasHeight={disc.height}>
              <Token {...factionTokenFixtures[key]} />
            </CanvasScale>
          </div>
        );
      })}
    </>
  );
}

/** A round piece of the given size, centred on a point of the map. */
function placed(centre: Point, size: number): CSSProperties {
  return { left: centre.x - size / 2, top: centre.y - size / 2, width: size, height: size };
}

/** The same journey as a list, for screen readers. */
function Timetable() {
  return (
    <VisuallyHidden>
      <ol>
        <li>Own branch: 9 files changed.</li>
        <li>Pull request opened at 02:05 UTC.</li>
        {SIGNALS.map(({ name, time }) => (
          <li key={name}>
            {name}: passed at {time}.
          </li>
        ))}
        <li>Merged to main at 09:47.</li>
        <li>Sent out early, as a fix for the live site: on dune.zone at 09:52.</li>
        <li>
          The daily train it would otherwise have waited for left on December 24 at 03:40; the December 23 train had
          left at 02:52.
        </li>
      </ol>
    </VisuallyHidden>
  );
}
