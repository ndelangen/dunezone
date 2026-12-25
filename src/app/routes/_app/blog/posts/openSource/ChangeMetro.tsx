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
 * The figure for how a change reaches the live site: one real change followed along a line map, drawn in the sand ink the earlier posts' figures use.
 * Pull request #3168, the fix for two Play crashes, leaves the main line on its own branch, passes each required check with the time it passed, merges at 09:47 UTC on December 23, 2026, and goes straight on to dune.zone.
 * The dashed line is the daily train it would otherwise have waited for.
 * Times are GitHub's: the pull request, the check runs on its last commit, and the "Deploy production" runs.
 * The map is drawn twice, left to right and top to bottom for a phone, and the figure's own width picks one, so the words on it never shrink past reading.
 * The line of the change draws itself and the checks tick off in order once the reader reaches the figure.
 */

type Check = {
  name: string;
  /** When the check's last run finished, UTC. */
  time: string;
  /** The name over two lines, where the wide map has no room for it on one. */
  wide?: readonly string[];
};

/** The required checks, in the order they finished. */
const CHECKS: readonly Check[] = [
  { name: 'Lint and types', time: '02:15', wide: ['Lint and', 'types'] },
  { name: 'Storybook', time: '02:24' },
  { name: 'Unit tests', time: '02:25' },
  { name: 'Real games in a browser', time: '02:36', wide: ['Real games', 'in a browser'] },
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
  /** How the stop is drawn: the merge, the map's one junction, is filled, and the stop the change never called at is faint. */
  kind?: 'merge' | 'skipped';
};

/** Where a check's words sit, each as an offset from its mark on the line. */
type CheckWords = {
  anchor: Anchor;
  time: Point;
  name: Point;
  /** The wide map breaks a long name over two lines under its mark; a phone has room beside the mark for one. */
  wraps: boolean;
};

/** The browser the live site shows in: its top-left corner, with the board in the middle of its page. */
const BROWSER = { width: 128, height: 112, bar: 14, board: 60, token: 13 };

type Layout = {
  width: number;
  height: number;
  /** The main line up to the merge, the daily train's detour, and the change's own route. */
  main: string;
  train: string;
  route: string;
  mainCaption: Point;
  checkCaption: Point & { anchor: Anchor; lines: readonly string[] };
  checks: readonly Point[];
  checkWords: CheckWords;
  stops: readonly Stop[];
  site: Point & { label: Point & { anchor: Anchor } };
};

const SITE_WORDS = { title: 'dune.zone', time: 'live 09:52' };

const WIDE: Layout = {
  width: 880,
  height: 262,
  main: 'M 14 70 H 650',
  train: 'M 650 70 L 676 178 L 736 118',
  route: 'M 44 70 L 124 210 H 572 L 650 70 H 736',
  mainCaption: { x: 70, y: 58 },
  checkCaption: { x: 428, y: 160, anchor: 'middle', lines: ['Every check has to pass before the merge'] },
  checks: [308, 388, 468, 548].map((x) => ({ x, y: 210 })),
  checkWords: { anchor: 'middle', time: { x: 0, y: -17 }, name: { x: 0, y: 25 }, wraps: true },
  stops: [
    { x: 124, y: 210, label: { x: 106, y: 235, anchor: 'middle' }, title: 'Own branch', note: ['9 files changed'] },
    { x: 216, y: 210, label: { x: 216, y: 235, anchor: 'middle' }, title: 'Pull request', time: '02:05' },
    {
      x: 650,
      y: 70,
      label: { x: 650, y: 30, anchor: 'middle' },
      title: 'Merged to main',
      time: '09:47',
      kind: 'merge',
    },
    {
      x: 676,
      y: 178,
      label: { x: 676, y: 206, anchor: 'middle' },
      title: 'Wait for the train',
      time: 'Dec 24, 03:40',
      note: ['the Dec 23 train', 'left at 02:52'],
      kind: 'skipped',
    },
  ],
  site: { x: 736, y: 14, label: { x: 800, y: 146, anchor: 'middle' } },
};

const NARROW: Layout = {
  width: 360,
  height: 740,
  main: 'M 24 8 V 510',
  train: 'M 24 510 L 112 570 V 618',
  route: 'M 24 36 L 84 96 V 446 L 24 510 V 618',
  mainCaption: { x: 36, y: 20 },
  checkCaption: { x: 104, y: 212, anchor: 'start', lines: ['Every check has to pass', 'before the merge'] },
  checks: [262, 316, 370, 424].map((y) => ({ x: 84, y })),
  checkWords: { anchor: 'start', time: { x: 20, y: -3 }, name: { x: 20, y: 12 }, wraps: false },
  stops: [
    { x: 84, y: 96, label: { x: 104, y: 94, anchor: 'start' }, title: 'Own branch', note: ['9 files changed'] },
    { x: 84, y: 156, label: { x: 104, y: 153, anchor: 'start' }, title: 'Pull request', time: '02:05' },
    { x: 24, y: 510, label: { x: 50, y: 498, anchor: 'start' }, title: 'Merged to main', time: '09:47', kind: 'merge' },
    {
      x: 112,
      y: 570,
      label: { x: 132, y: 561, anchor: 'start' },
      title: 'Wait for the train',
      time: 'Dec 24, 03:40',
      note: ['the Dec 23 train', 'left at 02:52'],
      kind: 'skipped',
    },
  ],
  site: { x: 10, y: 618, label: { x: 154, y: 656, anchor: 'start' } },
};

/** The site's stop: its words under the name, the same on both maps. */
const siteStop = (site: Layout['site']): Stop => ({
  x: site.x,
  y: site.y,
  label: site.label,
  ...SITE_WORDS,
  note: ['sent out at once,', '18 hours before', 'the train'],
});

export function ChangeMetro() {
  const rootRef = useRef<HTMLDivElement>(null);
  const { armed, seen } = useSeen(rootRef);

  return (
    <div ref={rootRef} className={clsx(styles.root, armed && !seen && styles.waiting)}>
      <div
        role="img"
        aria-label={`A line map following one change, pull request 3168, a fix for two Play crashes, on December 23, 2026, in UTC. It leaves the main line on its own branch and becomes a pull request at 02:05. Every check on its route has to pass: ${CHECKS.map(({ name, time }) => `${name} at ${time}`).join(', ')}. It merges to main at 09:47 and goes straight on to dune.zone, live at 09:52. A dashed line shows the daily train it would otherwise have waited for, which left on December 24 at 03:40, 18 hours later.`}
      >
        <div className={styles.wide}>
          <LineMap layout={WIDE} />
        </div>
        <div className={styles.narrow}>
          <LineMap layout={NARROW} />
        </div>
      </div>
      <Legend />
      <Timetable />
    </div>
  );
}

/** The map at one size: the lines, the checks and stops on them, and the site in its browser at the end. */
function LineMap({ layout }: Readonly<{ layout: Layout }>) {
  return (
    <CanvasScale canvasWidth={layout.width} canvasHeight={layout.height}>
      <svg className={styles.map} viewBox={`0 0 ${layout.width} ${layout.height}`} aria-hidden>
        <path className={styles.main} d={layout.main} />
        <path className={styles.trainLine} d={layout.train} />
        <path className={styles.route} d={layout.route} pathLength="1" />
        <text className={styles.caption} x={layout.mainCaption.x} y={layout.mainCaption.y}>
          Main line
        </text>
        <text className={styles.note} textAnchor={layout.checkCaption.anchor} y={layout.checkCaption.y}>
          <Lines x={layout.checkCaption.x} step={13} lines={layout.checkCaption.lines} />
        </text>
        {CHECKS.map((check, index) => (
          <CheckMark key={check.name} check={check} at={layout.checks[index]} words={layout.checkWords} index={index} />
        ))}
        {layout.stops.map((stop) => (
          <g key={stop.title}>
            <StopRing stop={stop} />
            <StopWords stop={stop} />
          </g>
        ))}
        <Browser site={layout.site} />
        <StopWords stop={siteStop(layout.site)} />
      </svg>
      <Table site={layout.site} />
    </CanvasScale>
  );
}

/** One check on the route: a ring that gets its tick when the check passes, the time it passed, and its name. */
function CheckMark({
  check,
  at,
  words,
  index,
}: Readonly<{ check: Check; at: Point; words: CheckWords; index: number }>) {
  const name = words.wraps && check.wide ? check.wide : [check.name];
  return (
    <g transform={`translate(${at.x} ${at.y})`} style={{ '--step': index } as CSSProperties}>
      <circle className={styles.check} r="7.5" />
      <path className={styles.tick} d="M -3.3 0.3 L -0.9 2.8 L 3.5 -2.6" />
      <text className={clsx(styles.time, styles.checkTime)} textAnchor={words.anchor} x={words.time.x} y={words.time.y}>
        {check.time}
      </text>
      <text className={styles.note} textAnchor={words.anchor} y={words.name.y}>
        <Lines x={words.name.x} step={12} lines={name} />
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

/** A stop's ring on the line; the merge, where the change joins the main line, is filled and haloed, and the stop on the dashed line is as faint as that line. */
function StopRing({ stop }: Readonly<{ stop: Stop }>) {
  if (stop.kind !== 'merge') {
    return <circle className={clsx(styles.stop, stop.kind && styles.skipped)} cx={stop.x} cy={stop.y} r="5.5" />;
  }
  return (
    <g>
      <circle className={styles.mergeHalo} cx={stop.x} cy={stop.y} r="13" />
      <circle className={styles.merge} cx={stop.x} cy={stop.y} r="7.5" />
    </g>
  );
}

/** A stop's words: its name, a time, and a note. */
function StopWords({ stop }: Readonly<{ stop: Stop }>) {
  const { x, y, anchor } = stop.label;
  return (
    <text textAnchor={anchor} x={x} y={y}>
      <tspan className={styles.title}>{stop.title}</tspan>
      {stop.time ? (
        <tspan className={styles.time} x={x} dy="16">
          {stop.time}
        </tspan>
      ) : null}
      {(stop.note ?? []).map((line, index) => (
        <tspan key={line} className={styles.note} x={x} dy={index === 0 ? 14 : 12}>
          {line}
        </tspan>
      ))}
    </text>
  );
}

/** The browser dune.zone shows in at the end of the line, as the figures of the real-time post draw one. */
function Browser({ site }: Readonly<{ site: Point }>) {
  return (
    <g transform={`translate(${site.x} ${site.y})`}>
      <rect className={styles.frame} width={BROWSER.width} height={BROWSER.height} rx="6" />
      <path
        className={styles.bar}
        d={`M 0 ${BROWSER.bar} V 6 Q 0 0 6 0 H ${BROWSER.width - 6} q 6 0 6 6 V ${BROWSER.bar} Z`}
      />
      {[8, 15, 22].map((x) => (
        <circle key={x} className={styles.dot} cx={x} cy="7" r="2.2" />
      ))}
      <rect className={styles.frameEdge} width={BROWSER.width} height={BROWSER.height} rx="6" />
    </g>
  );
}

/** What the browser shows: the site's own Arrakis board, with six players' tokens around it. */
function Table({ site }: Readonly<{ site: Point }>) {
  const centre = { x: site.x + BROWSER.width / 2, y: site.y + (BROWSER.height + BROWSER.bar) / 2 };
  const ring = (BROWSER.board + BROWSER.token) / 2 + 3;
  return (
    <>
      <div className={styles.piece} style={placed(centre, BROWSER.board)}>
        <BoardMap board={board} />
      </div>
      {PLAYERS.map((key, index) => {
        const angle = ((index * 60 - 150) * Math.PI) / 180;
        const seat = { x: centre.x + Math.cos(angle) * ring, y: centre.y + Math.sin(angle) * ring };
        return (
          <div key={key} className={styles.piece} style={placed(seat, BROWSER.token)}>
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

/** What each kind of line stands for. */
function Legend() {
  return (
    <ul className={styles.legend}>
      <li className={styles.key}>
        <span className={styles.swatch} aria-hidden="true" />
        pull request 3168, the fix for two crashes of the Play table
      </li>
      <li className={styles.key}>
        <span className={clsx(styles.swatch, styles.trainSwatch)} aria-hidden="true" />
        the daily train it did not wait for
      </li>
      <li className={styles.key}>all times UTC, December 23</li>
    </ul>
  );
}

/** The same journey as a list, for screen readers. */
function Timetable() {
  return (
    <VisuallyHidden>
      <ol>
        <li>Own branch: 9 files changed.</li>
        <li>Pull request opened at 02:05 UTC.</li>
        {CHECKS.map(({ name, time }) => (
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
