import { VisuallyHidden } from '@mantine/core';
import { arrakisBoard } from '@shared/boards/geometry';
import { CanvasScale } from '@ui/layout/CanvasScale';
import clsx from 'clsx';
import { useId, useRef } from 'react';
import type { CSSProperties } from 'react';

import { BoardMap } from '@game/assets/board/Board';
import { Token } from '@game/assets/faction/token/Token';
import { disc } from '@game/data/sizes';
import { factionTokenFixtures } from '@game/fixtures/factionTokens';

import { useSeen } from '../realtime/useSeen';
import styles from './ChangeMetro.module.css';
import { ENGINES, InkFilter, PrintedSheet } from './PrintedSheet';

/*
 * The figure for how a change reaches the live site: one real change followed on a railway map, drawn in ink on the parchment of the post's cover.
 * Pull request #3168, the fix for two Play crashes, leaves the main line on its own branch, passes each required check as a semaphore signal with the time it cleared, merges at 09:47 UTC on December 23, 2026, and goes straight on to dune.zone.
 * The dashed line is the daily train it would otherwise have waited for.
 * Times are GitHub's: the pull request, the check runs on its last commit, and the "Deploy production" runs.
 * The map is drawn twice, left to right and top to bottom for a phone, and the figure's own width picks one, so the words on it never shrink past reading.
 * The red line of the change inks itself in and the signals rise in order once the reader reaches the figure.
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
type Anchor = 'start' | 'middle' | 'end';

type Stop = Point & {
  /** Where the words start, and which way they run from there. */
  label: Point & { anchor: Anchor };
  title: string;
  time?: string;
  note?: readonly string[];
  /** The merge is the map's one junction, drawn as a double ring. */
  big?: boolean;
  /** The site's stop is the board itself, so it gets no ring. */
  bare?: boolean;
};

/** A signal's parts, each as an offset from the point on the track it guards. */
type SignalShape = {
  /** Where the post stands, and how tall it is. */
  foot: Point;
  height: number;
  time: Point & { anchor: Anchor };
  /** The name runs down and away from the track on the wide map, and sits beside the post on a phone, where a long one takes two lines. */
  name: Point & { turn: number; wraps: boolean };
};

type Layout = {
  width: number;
  height: number;
  /** How far the ruled lines drift from straight. */
  drift: number;
  /** The main line up to the merge, the daily train's detour, and the change's own route. */
  main: string;
  train: string;
  route: string;
  mainCaption: Point;
  signalCaption: Point & { anchor: Anchor; lines: readonly string[] };
  signals: readonly Point[];
  signal: SignalShape;
  stops: readonly Stop[];
  /** The engine taking the change from the merge to the site, where the line runs level. */
  engine?: Point;
  /** The board at the end of the line: its centre, its radius, and where the first player sits around it. */
  site: Point & { radius: number; token: number; firstSeat: number };
};

const WIDE: Layout = {
  width: 1000,
  height: 388,
  drift: 2.4,
  main: 'M 16 92 H 725',
  train: 'M 725 92 L 775 200 H 800 L 853 136',
  route: 'M 40 92 L 150 257 H 590 L 725 92 H 836',
  mainCaption: { x: 64, y: 76 },
  signalCaption: { x: 440, y: 150, anchor: 'middle', lines: ['Every check has to pass before the merge'] },
  signals: [350, 410, 470, 530].map((x) => ({ x, y: 257 })),
  signal: {
    foot: { x: 6, y: -9 },
    height: 44,
    time: { x: 2, y: -74, anchor: 'middle' },
    name: { x: -2, y: 27, turn: 32, wraps: false },
  },
  stops: [
    { x: 150, y: 257, label: { x: 136, y: 296, anchor: 'middle' }, title: 'Own branch', note: ['9 files changed'] },
    { x: 262, y: 257, label: { x: 262, y: 296, anchor: 'middle' }, title: 'Pull request', time: '02:05' },
    { x: 725, y: 92, label: { x: 737, y: 40, anchor: 'end' }, title: 'Merged to main', time: '09:47', big: true },
    {
      x: 775,
      y: 200,
      label: { x: 698, y: 264, anchor: 'middle' },
      title: 'Wait for the train',
      time: 'Dec 24, 03:40',
      note: ['the Dec 23 train left at 02:52'],
    },
    {
      x: 890,
      y: 92,
      label: { x: 890, y: 194, anchor: 'middle' },
      title: 'dune.zone',
      time: 'live 09:52',
      note: ['sent out at once,', '18 hours before the train'],
      bare: true,
    },
  ],
  engine: { x: 782, y: 92 },
  site: { x: 890, y: 92, radius: 50, token: 24, firstSeat: -150 },
};

const NARROW: Layout = {
  width: 360,
  height: 866,
  drift: 2,
  main: 'M 30 8 V 580',
  train: 'M 30 580 L 150 650 V 690 L 132 723',
  route: 'M 30 40 L 92 100 V 500 L 30 580 V 690 L 66 730',
  mainCaption: { x: 44, y: 22 },
  signalCaption: { x: 122, y: 214, anchor: 'start', lines: ['Every check has to pass', 'before the merge'] },
  signals: [272, 330, 388, 446].map((y) => ({ x: 92, y })),
  signal: {
    foot: { x: 36, y: 16 },
    height: 36,
    time: { x: 56, y: -6, anchor: 'start' },
    name: { x: 56, y: 11, turn: 0, wraps: true },
  },
  stops: [
    { x: 92, y: 100, label: { x: 112, y: 98, anchor: 'start' }, title: 'Own branch', note: ['9 files changed'] },
    { x: 92, y: 160, label: { x: 112, y: 157, anchor: 'start' }, title: 'Pull request', time: '02:05' },
    { x: 30, y: 580, label: { x: 72, y: 556, anchor: 'start' }, title: 'Merged to main', time: '09:47', big: true },
    {
      x: 150,
      y: 650,
      label: { x: 170, y: 640, anchor: 'start' },
      title: 'Wait for the train',
      time: 'Dec 24, 03:40',
      note: ['the Dec 23 train', 'left at 02:52'],
    },
    {
      x: 104,
      y: 772,
      label: { x: 194, y: 760, anchor: 'start' },
      title: 'dune.zone',
      time: 'live 09:52',
      note: ['sent out at once,', '18 hours before', 'the train'],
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
        role="img"
        aria-label={`A railway map following one change, pull request 3168, a fix for two Play crashes, on December 23, 2026, in UTC. It leaves the main line on its own branch and becomes a pull request at 02:05. Every signal on its route has to clear: ${SIGNALS.map(({ name, time }) => `${name} at ${time}`).join(', ')}. It merges to main at 09:47 and goes straight on to dune.zone, live at 09:52. A dashed line shows the daily train it would otherwise have waited for, which left on December 24 at 03:40, 18 hours later.`}
      >
        <PrintedSheet
          title="The fix of December 23"
          corner="All times UTC"
          lead="Pull request 3168 mends two crashes of the Play table: one on older Safari, one on canvases over the GPU limit."
        >
          <div className={styles.wide}>
            <RailMap layout={WIDE} />
          </div>
          <div className={styles.narrow}>
            <RailMap layout={NARROW} />
          </div>
        </PrintedSheet>
      </div>
      <Timetable />
    </div>
  );
}

/** The map at one size: the lines, the signals and stops on them, and the site's board at the end. */
function RailMap({ layout }: Readonly<{ layout: Layout }>) {
  const ink = useId().replaceAll(':', '');
  return (
    <CanvasScale canvasWidth={layout.width} canvasHeight={layout.height}>
      <svg className={styles.map} viewBox={`0 0 ${layout.width} ${layout.height}`} aria-hidden>
        <defs>
          <InkFilter id={ink} width={layout.width} height={layout.height} drift={layout.drift} />
        </defs>
        <g filter={`url(#${ink})`}>
          <Tracks layout={layout} />
          {SIGNALS.map((check, index) => (
            <SignalPost key={check.name} at={layout.signals[index]} shape={layout.signal} index={index} />
          ))}
          {layout.stops.map((stop) => (
            <StopRing key={stop.title} stop={stop} />
          ))}
          <circle className={styles.rim} cx={layout.site.x} cy={layout.site.y} r={layout.site.radius + 2.5} />
        </g>
        <text className={styles.aside} x={layout.mainCaption.x} y={layout.mainCaption.y}>
          the main line
        </text>
        <text
          className={clsx(styles.aside, ANCHOR[layout.signalCaption.anchor])}
          x={layout.signalCaption.x}
          y={layout.signalCaption.y}
        >
          <Lines x={layout.signalCaption.x} step={17} lines={layout.signalCaption.lines} />
        </text>
        {SIGNALS.map((check, index) => (
          <SignalWords key={check.name} check={check} at={layout.signals[index]} shape={layout.signal} index={index} />
        ))}
        {layout.stops.map((stop) => (
          <StopWords key={stop.title} stop={stop} />
        ))}
      </svg>
      <Terminus site={layout.site} />
    </CanvasScale>
  );
}

/** The three lines: main up to the merge, the daily train's dashed detour, and over both the change's own route in red, each rail on its sleepers. */
function Tracks({ layout }: Readonly<{ layout: Layout }>) {
  const { engine } = layout;
  return (
    <g>
      <path className={styles.sleepers} d={`${layout.main} ${layout.route}`} />
      <path className={styles.main} d={layout.main} />
      <path className={styles.trainLine} d={layout.train} />
      <path className={styles.route} d={layout.route} pathLength="1" />
      {engine ? (
        <path
          className={styles.engine}
          transform={`translate(${engine.x + 17} ${engine.y - 19.5}) scale(-1.15 1.15)`}
          d={ENGINES[0]}
        />
      ) : null}
    </g>
  );
}

/** One check as a semaphore beside the route: a post on its foot, and an arm that rises when the check clears. */
function SignalPost({ at, shape, index }: Readonly<{ at: Point; shape: SignalShape; index: number }>) {
  const { foot, height } = shape;
  return (
    <g transform={`translate(${at.x + foot.x} ${at.y + foot.y})`} style={{ '--step': index } as CSSProperties}>
      <path className={styles.post} d={`M -5.5 0 H 5 M 0 0 V ${-height} M -2.4 ${-height - 0.5} H 2.4`} />
      <g transform={`translate(0 ${4.5 - height})`}>
        <path className={styles.arm} d="M 1 -3.5 H -22.5 L -19.5 0 L -22.5 3.6 H 1 Z" />
        <circle className={styles.pivot} r="2.2" />
      </g>
    </g>
  );
}

/** When a check cleared, and its name. */
function SignalWords({
  check,
  at,
  shape,
  index,
}: Readonly<{ check: Check; at: Point; shape: SignalShape; index: number }>) {
  const name = shape.name.wraps && check.phone ? check.phone : [check.name];
  return (
    <g transform={`translate(${at.x} ${at.y})`} style={{ '--step': index } as CSSProperties}>
      <text className={clsx(styles.signalTime, ANCHOR[shape.time.anchor])} x={shape.time.x} y={shape.time.y}>
        {check.time}
      </text>
      <text
        className={styles.signalName}
        transform={`translate(${shape.name.x} ${shape.name.y}) rotate(${shape.name.turn})`}
      >
        <Lines x={0} step={16} lines={name} />
      </text>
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

/** A stop's ring on the line; the merge, where two lines meet, gets a second ring inside. */
function StopRing({ stop }: Readonly<{ stop: Stop }>) {
  if (stop.bare) {
    return null;
  }
  return (
    <g>
      <circle className={styles.stop} cx={stop.x} cy={stop.y} r={stop.big ? 11.5 : 8} />
      {stop.big ? <circle className={styles.stopCore} cx={stop.x} cy={stop.y} r="5" /> : null}
    </g>
  );
}

/** A stop's words: the name in the board's title face, a time, and a note. */
function StopWords({ stop }: Readonly<{ stop: Stop }>) {
  const { x, y } = stop.label;
  return (
    <text className={ANCHOR[stop.label.anchor]} x={x} y={y}>
      <tspan className={styles.stopTitle}>{stop.title}</tspan>
      {stop.time ? (
        <tspan className={styles.stopTime} x={x} dy="20">
          {stop.time}
        </tspan>
      ) : null}
      {(stop.note ?? []).map((line, index) => (
        <tspan key={line} className={styles.stopNote} x={x} dy={index === 0 ? 18 : 16}>
          {line}
        </tspan>
      ))}
    </text>
  );
}

/** The end of the line: the site's Arrakis board, printed in ink, with six players seated around it. */
function Terminus({ site }: Readonly<{ site: Layout['site'] }>) {
  const ring = site.radius + site.token / 2 + 5;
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
