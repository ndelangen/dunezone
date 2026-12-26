import { VisuallyHidden } from '@mantine/core';
import { CENTER, RADIUS, arrakisBoard } from '@shared/boards/geometry';
import { boardTerritories } from '@shared/boards/territories';
import { FactionRender } from '@shared/factions/schema';
import { SPICE_TOKEN_HREF } from '@shared/play/spiceToken';
import { CanvasScale } from '@ui/layout/CanvasScale';
import clsx from 'clsx';
import { useId, useRef } from 'react';
import type { CSSProperties, ReactNode } from 'react';

import { BOARD_ARTWORK } from '@game/assets/board/artwork';
import { BoardArtwork } from '@game/assets/board/Board';
import { Shield } from '@game/assets/faction/shield/Shield';
import { shield } from '@game/data/sizes';

import { HOUSE_ATREIDES } from '../anatomy/houseAtreides';
import { ShieldCutout } from '../anatomy/Scaled';
import { HAND_PATH } from '../realtime/palette';
import { useSeen } from '../realtime/useSeen';
import { Troop, pieceClass, tableClass } from './pieces';
import styles from './ShipmentJourney.module.css';

/*
 * The figure for how a change reaches the live site: one real change, shown as a shipment in a game of Dune.
 * Pull request #3168, the fix of December 23, 2026, is the troop with the red star. It leaves the reserves at the Atreides shield (its own branch), pays one spice for each required check, and lands in Arrakeen on the board (dune.zone).
 * The plain troops beside the board are changes that merged without being a fix: they wait for the next daily release.
 * Times are GitHub's, in UTC: the pull request, the check runs on its last commit, the merge and the "Deploy production" run.
 * Every piece is the site's own renderer. The table is laid out twice, across and down for a phone, and each piece carries its place in both, so the figure's own width picks one and no words shrink past reading.
 * The pieces are put down in order once the reader reaches the figure; a list for screen readers carries the same facts.
 */

type Check = { name: string; time: string };

/** The required checks, in the order they finished. */
const CHECKS: readonly Check[] = [
  { name: 'Lint and types', time: '02:15' },
  { name: 'Storybook', time: '02:24' },
  { name: 'Unit tests', time: '02:25' },
  { name: 'Real games in a browser', time: '02:36' },
];

type Point = readonly [number, number];
type Cubic = readonly [Point, Point, Point, Point];

/** A place on the table: a piece's middle or the corner its words start from, with the width it takes. */
type Spot = { x: number; y: number; w?: number; tilt?: number };

type Layout = {
  width: number;
  height: number;
  shield: Spot;
  reserves: readonly Spot[];
  branchWords: Spot;
  pullWords: Spot;
  /** The way the troop takes, as curves; the checks are paid along the first. */
  trail: readonly Cubic[];
  /** How far along the first curve each spice lies, and where its words start from it. */
  checkAt: readonly number[];
  checkWords: { dx: number; dy: number; w: number };
  spice: number;
  /** The board's top left corner and width. */
  board: Spot;
  troop: number;
  waiting: readonly Spot[];
  waitingWords: Spot;
};

const WIDE: Layout = {
  width: 896,
  height: 400,
  shield: { x: 158, y: 100, w: 264, tilt: -2 },
  reserves: [
    { x: 62, y: 196, tilt: -8 },
    { x: 96, y: 203, tilt: 5 },
    { x: 128, y: 194, tilt: -3 },
    { x: 163, y: 201, tilt: 9 },
    { x: 80, y: 228, tilt: 4 },
    { x: 114, y: 232, tilt: -6 },
    { x: 149, y: 229, tilt: 2 },
  ],
  branchWords: { x: 46, y: 264 },
  pullWords: { x: 196, y: 264 },
  trail: [
    [
      [196, 222],
      [250, 150],
      [400, 96],
      [562, 88],
    ],
    [
      [562, 88],
      [630, 60],
      [700, 52],
      [743, 70],
    ],
  ],
  checkAt: [0.279, 0.511, 0.702, 0.874],
  checkWords: { dx: 0, dy: 27, w: 84 },
  spice: 40,
  board: { x: 556, y: 36, w: 328 },
  troop: 38,
  waiting: [
    { x: 520, y: 318, tilt: -7 },
    { x: 548, y: 338, tilt: 6 },
  ],
  waitingWords: { x: 496, y: 306, w: 190 },
};

const NARROW: Layout = {
  width: 360,
  height: 786,
  shield: { x: 180, y: 78, w: 250, tilt: -2 },
  reserves: [
    { x: 70, y: 164, tilt: -8 },
    { x: 104, y: 170, tilt: 5 },
    { x: 137, y: 163, tilt: -3 },
    { x: 172, y: 169, tilt: 9 },
    { x: 206, y: 164, tilt: 4 },
    { x: 240, y: 171, tilt: -6 },
    { x: 274, y: 165, tilt: 2 },
  ],
  branchWords: { x: 54, y: 192 },
  pullWords: { x: 76, y: 244 },
  trail: [
    [
      [56, 258],
      [30, 330],
      [44, 410],
      [110, 446],
    ],
    [
      [110, 446],
      [146, 462],
      [172, 458],
      [198, 472],
    ],
  ],
  checkAt: [0.21, 0.381, 0.563, 0.771],
  checkWords: { dx: 28, dy: -9, w: 240 },
  spice: 32,
  board: { x: 36, y: 440, w: 288 },
  troop: 34,
  waiting: [
    { x: 50, y: 750, tilt: -7 },
    { x: 76, y: 762, tilt: 6 },
  ],
  waitingWords: { x: 102, y: 740, w: 236 },
};

/** The room around the board's map for its dark rim, in board units. */
const RIM = 9;
const BOARD_SPAN = 2 * (RADIUS + RIM);
const BOARD_ORIGIN = [CENTER[0] - RADIUS - RIM, CENTER[1] - RADIUS - RIM] as const;

/** Arrakeen, in board units. */
const ARRAKEEN: Point = [318, 60];

/** Where the troop lands: Arrakeen on the board as a layout places it. */
function landing(layout: Layout): Spot {
  const scale = (layout.board.w ?? 0) / BOARD_SPAN;
  return {
    x: layout.board.x + (ARRAKEEN[0] - BOARD_ORIGIN[0]) * scale,
    y: layout.board.y + (ARRAKEEN[1] - BOARD_ORIGIN[1]) * scale,
  };
}

/** The point a share `t` of the way along a curve. */
function along([a, b, c, d]: Cubic, t: number): Point {
  const u = 1 - t;
  const mix = (index: 0 | 1) =>
    u * u * u * a[index] + 3 * u * u * t * b[index] + 3 * u * t * t * c[index] + t * t * t * d[index];
  return [mix(0), mix(1)];
}

function checkSpot(layout: Layout, index: number): Spot {
  const [x, y] = along(layout.trail[0]!, layout.checkAt[index]!);
  return { x, y, w: layout.spice };
}

function checkWordsSpot(layout: Layout, index: number): Spot {
  const spot = checkSpot(layout, index);
  return { x: spot.x + layout.checkWords.dx, y: spot.y + layout.checkWords.dy, w: layout.checkWords.w };
}

const trailPath = (layout: Layout) =>
  layout.trail
    .map(
      ([a, b, c, d], index) => `${index === 0 ? `M ${a.join(' ')} ` : ''}C ${b.join(' ')} ${c.join(' ')} ${d.join(' ')}`
    )
    .join(' ');

/** A spot as the custom properties one layout reads. */
function placeVars(name: 'wide' | 'narrow', layout: Layout, spot: Spot) {
  return {
    [`--${name}-left`]: `${(spot.x / layout.width) * 100}%`,
    [`--${name}-top`]: `${(spot.y / layout.height) * 100}%`,
    [`--${name}-size`]: spot.w === undefined ? 'auto' : `${(spot.w / layout.width) * 100}cqw`,
  };
}

type Pick = (layout: Layout) => Spot;

/** Something on the table at its place in both layouts. `order` is its turn to be put down. */
function Placed({
  pick,
  order,
  className,
  children,
}: Readonly<{ pick: Pick; order: number; className?: string; children: ReactNode }>) {
  const wide = pick(WIDE);
  return (
    <span
      className={clsx(styles.placed, className)}
      style={
        {
          ...placeVars('wide', WIDE, wide),
          ...placeVars('narrow', NARROW, pick(NARROW)),
          '--tilt': `${wide.tilt ?? 0}deg`,
          '--order': order,
        } as CSSProperties
      }
    >
      {children}
    </span>
  );
}

export function ShipmentJourney() {
  const rootRef = useRef<HTMLDivElement>(null);
  const { armed, seen } = useSeen(rootRef);

  return (
    <div ref={rootRef} className={clsx(styles.root, armed && !seen && styles.waiting)}>
      <div
        role="img"
        className={clsx(styles.stage, tableClass)}
        aria-label={`One change shown as a shipment in a game of Dune, on December 23, 2026, in UTC. A troop with a red star, pull request 3168, leaves the reserves at the Atreides shield, its own branch with 9 files changed, and becomes a pull request at 02:05. It pays one spice for each check: ${CHECKS.map(({ name, time }) => `${name} at ${time}`).join(', ')}. It lands in Arrakeen on the board: merged at 09:47 and live on dune.zone at 09:52, on its own. Two plain troops wait beside the board for the next daily release, which left on December 24 at 03:40.`}
      >
        <Reserves />
        <Board />
        <Trail />
        <Checks />
        <Arrival />
        <Waiting />
      </div>
      <Facts />
    </div>
  );
}

/** The Atreides shield with the troops in reserve at its foot: the branch the change is made on. */
function Reserves() {
  return (
    <>
      <Placed pick={(layout) => layout.shield} order={0} className={styles.centred}>
        <span className={clsx(pieceClass, styles.shield)}>
          <CanvasScale canvasWidth={shield.width} canvasHeight={shield.height}>
            <ShieldCutout>
              <Shield {...FactionRender.shield.parse(HOUSE_ATREIDES)} />
            </ShieldCutout>
          </CanvasScale>
        </span>
      </Placed>
      {WIDE.reserves.map((spot, index) => (
        <Placed
          key={`${spot.x}-${spot.y}`}
          pick={(layout) => ({ ...layout.reserves[index]!, w: 34 })}
          order={0}
          className={styles.centred}
        >
          <Troop />
        </Placed>
      ))}
      <Placed pick={(layout) => layout.branchWords} order={1} className={styles.words}>
        <span className={styles.name}>Own branch</span>
        <span className={styles.note}>9 files changed</span>
      </Placed>
      <Placed pick={(layout) => layout.pullWords} order={2} className={styles.words}>
        <span className={styles.name}>Pull request</span>
        <span className={styles.time}>02:05</span>
      </Placed>
    </>
  );
}

/** The way from the reserves to Arrakeen, drawn once for each layout. */
function Trail() {
  const id = useId().replaceAll(':', '');
  return (
    <>
      {[
        { layout: WIDE, className: styles.trailWide },
        { layout: NARROW, className: styles.trailNarrow },
      ].map(({ layout, className }) => (
        <svg
          key={layout.width}
          className={clsx(styles.trail, className)}
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          preserveAspectRatio="none"
          aria-hidden
        >
          <defs>
            <marker
              id={`${id}-${layout.width}`}
              viewBox="0 0 10 10"
              refX="5"
              refY="5"
              markerWidth="5"
              markerHeight="5"
              orient="auto"
            >
              <path className={styles.arrow} d="M 1 1 L 8 5 L 1 9" />
            </marker>
          </defs>
          <path className={styles.wayEdge} d={trailPath(layout)} />
          <path className={styles.way} d={trailPath(layout)} markerEnd={`url(#${id}-${layout.width})`} />
        </svg>
      ))}
    </>
  );
}

/** One spice paid for each check, lying on the way in the order the checks finished. */
function Checks() {
  return (
    <>
      {CHECKS.map((check, index) => (
        <Placed
          key={check.name}
          pick={(layout) => ({ ...checkSpot(layout, index), tilt: index * 37 })}
          order={3 + index}
          className={styles.centred}
        >
          <img className={clsx(pieceClass, styles.spice)} src={SPICE_TOKEN_HREF} alt="" />
        </Placed>
      ))}
      {CHECKS.map((check, index) => (
        <Placed
          key={check.name}
          pick={(layout) => checkWordsSpot(layout, index)}
          order={3 + index}
          className={clsx(styles.words, styles.checkWords)}
        >
          <span className={styles.check}>{check.name}</span> <span className={styles.time}>{check.time}</span>
        </Placed>
      ))}
    </>
  );
}

/** The troop put down in Arrakeen by an Atreides hand: the change is live. */
function Arrival() {
  return (
    <>
      <Placed pick={(layout) => ({ ...landing(layout), w: layout.troop })} order={8} className={styles.centred}>
        <Troop starred />
      </Placed>
      <Placed pick={landing} order={9} className={styles.hand}>
        <svg viewBox="0 0 26 32" className={styles.glyph} aria-hidden>
          <path d={HAND_PATH} fill="#4f5b1a" stroke="#f0e8da" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
        <span className={styles.tag}>
          <span>Merged 09:47</span>
          <span>Live on dune.zone 09:52</span>
        </span>
      </Placed>
    </>
  );
}

/** The board the game is played on, which stands for the live site: the site's own map, with the table's sector lines and a dark rim. */
function Board() {
  const board = arrakisBoard();
  return (
    <Placed pick={(layout) => layout.board} order={0} className={styles.board}>
      <svg
        className={styles.boardArt}
        viewBox={`${BOARD_ORIGIN[0]} ${BOARD_ORIGIN[1]} ${BOARD_SPAN} ${BOARD_SPAN}`}
        aria-hidden
      >
        <circle cx={CENTER[0]} cy={CENTER[1]} r={RADIUS + RIM} fill="#15120d" />
        <BoardArtwork board={board} faces={boardTerritories(board)} artwork={BOARD_ARTWORK} sectorLines />
      </svg>
    </Placed>
  );
}

/** Changes that merged without being a fix: they stay off the board until the daily release. */
function Waiting() {
  return (
    <>
      {WIDE.waiting.map((spot, index) => (
        <Placed
          key={`${spot.x}-${spot.y}`}
          pick={(layout) => ({ ...layout.waiting[index]!, w: 30 })}
          order={10}
          className={styles.centred}
        >
          <Troop />
        </Placed>
      ))}
      <Placed pick={(layout) => layout.waitingWords} order={10} className={clsx(styles.words, styles.waitingWords)}>
        <span className={styles.note}>
          Other changes wait for the daily release. The next one left on Dec 24 at 03:40.
        </span>
      </Placed>
    </>
  );
}

/** The same facts as a list, for screen readers. */
function Facts() {
  return (
    <VisuallyHidden>
      <ol>
        <li>Own branch: 9 files changed.</li>
        <li>Pull request #3168 opened at 02:05.</li>
        {CHECKS.map(({ name, time }) => (
          <li key={name}>
            Check passed: {name}, at {time}.
          </li>
        ))}
        <li>Merged to main at 09:47.</li>
        <li>Sent out on its own, as a fix for the live site: on dune.zone at 09:52.</li>
        <li>Other changes wait for the daily release; the next one left on December 24 at 03:40.</li>
      </ol>
    </VisuallyHidden>
  );
}
