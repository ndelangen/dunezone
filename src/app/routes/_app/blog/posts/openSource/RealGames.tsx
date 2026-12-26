import type { CSSProperties } from 'react';

import { SpiceReservePanel } from '@app/play/panels/spice/SpiceReservePanel';
import { SpiceTransfersPanel } from '@app/play/panels/transfers/SpiceTransfersPanel';

import { useScriptsRun } from '../playTable/useScriptsRun';
import { SEATS } from '../realtime/palette';
import type { SeatId } from '../realtime/palette';
import { COUNTS } from './change';
import type { GateState } from './change';
import type { SceneProps } from './ChangeScenes';
import { Mark } from './Mark';
import styles from './RealGames.module.css';

/*
 * The scene for the checks that play a real game: one step of the `private-spice-reserves` flow, which the `hosted_play` job's protocol shard runs on every pull request (`scripts/verify-hosted-private-spice-reserves.ts`).
 * The flow starts the whole game server, signs three accounts in, seats two of them at a fresh game and lets the third watch. Both factions start with 10 spice.
 * The scene plays the step in beats: the game as it starts, the Harkonnen player taking 7 spice from the Spice Bank to the table, that player collecting it, and then the flow's check that this player's reserve is 17, that the Atreides player's is still 10, and that the spectator's screen has no reserve at all.
 * Each screen holds the table's own panels with those values, not screenshots: the Spice reserve panel, and the Public spice transfers panel with the lines the game wrote. Their headings are hidden, as they are inside a game's panel, and the scene's own labels say which is private and which public.
 * The flow's accounts have no display name, so the game calls them "nameless"; the scene names the seat instead, "Player A", to match its window. The 3D table itself is left out, because it only draws with a graphics card.
 * The step ends on two more checks. While the first of them is at work, the game it plays, `render`, lies over this one as a card: what that game draws, each with the check's mark.
 */

/** What both factions start with in the flow's game. */
const STARTING_SPICE = 10;
/** What the Harkonnen player takes from the Spice Bank and collects. */
const COLLECTED = 7;

/** The game's public record, oldest first, as the Spice transfers panel words it: one line for each of the two moves. */
const TRANSFERS = [
  { key: 1, text: `Player A took ${COLLECTED} spice from the Spice Bank to the table.` },
  { key: 2, text: `Player A collected ${COLLECTED} spice from the table to the Harkonnen spice reserve.` },
];

/** The words for the three screens, for a reader who cannot see the scene. */
export const REAL_GAMES_SUMMARY =
  'One step of the private-spice-reserves check, which plays a real game in three browsers. Player A, Harkonnen, takes 7 spice from the Spice Bank and collects it. Player A\u2019s screen shows a spice reserve of 17. Player B, Atreides, sees their own reserve of 10. The observer\u2019s screen has no spice reserve. All three screens show the same two public spice transfers, and each screen gets a tick.';

type Screen = { seat: SeatId; who: string; role: string; start?: number; gain?: number };

const SCREENS: readonly Screen[] = [
  { seat: 'harkonnen', who: 'Player A', role: 'Harkonnen', start: STARTING_SPICE, gain: COLLECTED },
  { seat: 'atreides', who: 'Player B', role: 'Atreides', start: STARTING_SPICE },
  { seat: 'spectator', who: 'Observer', role: 'watching' },
];

/** How many beats the flow's step takes: the game as it starts, the two moves, and the reading of the screens. */
const LAST_MOVE = 3;

/**
 * The checks this step ends on, each with what it finds, the beat it starts at, the beat it passes at, and when it passed.
 * The first is the game above, in its three browsers.
 * The second seats two players at a table drawn with WebGPU on a machine with a graphics card, and checks that the table, a held token and a spice stack draw.
 * The third passes once every job of the run has, and a merge waits for it.
 */
const VERDICTS = [
  {
    name: 'hosted_play ×3',
    finds: `${COUNTS.games} games played · public agrees everywhere, private stays private`,
    starts: 0,
    passes: LAST_MOVE,
    time: '02:23:04',
  },
  {
    name: 'hosted_play_webgpu',
    finds: '1 game, drawn with WebGPU: the table, a held token, a spice stack',
    starts: 4,
    passes: 5,
    time: '02:36:06',
  },
  { name: 'ci_ok', finds: 'every job of the run has passed', starts: 5, passes: 6, time: '02:36:14' },
];

/**
 * The beats at which the graphics card's game is the check at work: it starts at the first and has passed at the second.
 * The same two beats are the `starts` and `passes` of its row in `VERDICTS`.
 */
const GRAPHICS = { starts: 4, passes: 5 };

/** What the `render` flow draws with WebGPU and looks at, as `scripts/verify-hosted-flows.ts` lists it. */
const DRAWN = ['the table', 'a held token', 'a spice stack'];

const nothing = () => {};
const refuse = () => false;

export function RealGames({ beat, compact }: SceneProps) {
  /* The step's later beats are about the checks that follow this one, so the game rests as the check left it. */
  const moves = Math.min(Math.max(beat, 0), LAST_MOVE);
  const aside = beat === GRAPHICS.starts || beat === GRAPHICS.passes;
  return (
    <div className={styles.root} data-compact={compact || undefined} data-aside={aside || undefined}>
      <div className={styles.head}>
        <span className={styles.title}>private-spice-reserves</span>
        <span className={styles.facts}>
          {compact
            ? `1 of ${COUNTS.games} games played`
            : `one of the ${COUNTS.games} games hosted_play plays · one server, three browsers`}
        </span>
      </div>
      {compact ? <Ledger moves={moves} /> : <Screens moves={moves} />}
      <Verdicts beat={beat} />
      <GraphicsGame beat={beat} shown={aside} compact={compact} />
    </div>
  );
}

/**
 * The seventh game, on a card over the first while it is the check at work.
 * It is played by two players at a table drawn with WebGPU, on a runner with a graphics card.
 * A reader's machine may have none, so the card does not draw that table: it names what the game drew, and each gets the check's mark.
 */
function GraphicsGame({ beat, shown, compact }: Readonly<{ beat: number; shown: boolean; compact: boolean }>) {
  const state = verdictState(beat, GRAPHICS.starts, GRAPHICS.passes);
  return (
    <div className={styles.graphics} data-shown={shown || undefined} data-state={state}>
      <div className={styles.head}>
        <span className={styles.title}>render</span>
        <span className={styles.facts}>
          {compact
            ? 'the game hosted_play_webgpu plays'
            : 'the game hosted_play_webgpu plays · two players, one graphics card'}
        </span>
      </div>
      <span className={styles.label}>drawn with WebGPU</span>
      <ul className={styles.drawn}>
        {DRAWN.map((thing) => (
          <li key={thing}>
            <Mark state={state} /> {thing}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The state of a check that starts at one beat and passes at another. */
function verdictState(beat: number, starts: number, passes: number): GateState {
  if (beat >= passes) {
    return 'passed';
  }
  return beat >= starts ? 'checking' : 'waiting';
}

/** Under the screens: the three checks this step ends on, each with its mark, what it finds and, once it has passed, the time. */
function Verdicts({ beat }: Readonly<{ beat: number }>) {
  return (
    <ul className={styles.verdicts}>
      {VERDICTS.map((verdict) => {
        const state = verdictState(beat, verdict.starts, verdict.passes);
        return (
          <li key={verdict.name} className={styles.job} data-state={state}>
            <span className={styles.jobName}>
              <Mark state={state} /> {verdict.name}
            </span>
            <span className={styles.finds}>{verdict.finds}</span>
            <span className={styles.time}>{verdict.time}</span>
          </li>
        );
      })}
    </ul>
  );
}

function Screens({ moves }: Readonly<{ moves: number }>) {
  return (
    <div className={styles.screens}>
      {SCREENS.map((screen) => (
        <ScreenView key={screen.seat} screen={screen} moves={moves} />
      ))}
    </div>
  );
}

/** What a screen's reserve stands at after so many moves, or nothing for a screen without one. */
function balanceOf(screen: Screen, moves: number) {
  if (screen.start === undefined) {
    return undefined;
  }
  return screen.start + (moves >= 2 ? (screen.gain ?? 0) : 0);
}

/**
 * The same game where three windows do not fit, on a phone's stage: a line for each screen with what it shows of the reserve, and under them the public record all three share.
 * The table's panels need more room than a third of a phone, so here the values stand as plain numbers.
 */
function Ledger({ moves }: Readonly<{ moves: number }>) {
  const read = moves >= LAST_MOVE;
  return (
    <div className={styles.ledger}>
      {SCREENS.map((screen) => {
        const balance = balanceOf(screen, moves);
        return (
          <div
            key={screen.seat}
            className={styles.line}
            style={{ '--seat': SEATS[screen.seat].color } as CSSProperties}
          >
            <span className={styles.who}>{screen.who}</span>
            <span className={styles.role}>{screen.role}</span>
            <span key={balance} className={styles.sees}>
              {balance === undefined ? 'no reserve' : `${balance} spice`}
            </span>
            <Mark state={read ? 'passed' : 'waiting'} />
          </div>
        );
      })}
      <span className={styles.label}>
        public <span className={styles.note}>same on every screen</span>
      </span>
      <ol className={styles.record}>
        {TRANSFERS.slice(0, moves).map((transfer) => (
          <li key={transfer.key}>{transfer.text}</li>
        ))}
      </ol>
    </div>
  );
}

/** One browser at the table: its bar, with a tick once the check has read the screen, the seat's private reserve, and the public record. */
function ScreenView({ screen, moves }: Readonly<{ screen: Screen; moves: number }>) {
  const { name, color } = SEATS[screen.seat];
  const collected = moves >= 2 && screen.gain !== undefined;
  const balance = balanceOf(screen, moves);
  const read = moves >= LAST_MOVE;
  return (
    <div className={styles.screen} style={{ '--seat': color } as CSSProperties} data-seat={name}>
      <div className={styles.bar}>
        <span className={styles.dots} />
        <span className={styles.who}>{screen.who}</span>
        <span className={styles.role}>{screen.role}</span>
        <Mark state={read ? 'passed' : 'waiting'} />
      </div>
      <div className={styles.zone}>
        <span className={styles.label}>
          private <span className={styles.note}>this seat</span>
          {collected ? <span className={styles.gain}>+{screen.gain}</span> : null}
        </span>
        <Reserve balance={balance} />
      </div>
      <div className={styles.zone}>
        <span className={styles.label}>
          public <span className={styles.note}>every screen</span>
        </span>
        <SpiceTransfersPanel
          transfers={TRANSFERS.slice(0, moves).toReversed()}
          hiddenHeading
          more={false}
          latest
          onEarlier={nothing}
          onLatest={nothing}
        />
      </div>
    </div>
  );
}

/** The seat's Spice reserve panel, or the gap a spectator's screen has in its place. */
function Reserve({ balance }: Readonly<{ balance?: number }>) {
  /* The reserve panel's sortable row opens a portal, which the server renderer can't draw, so the prerendered page shows the plain number until scripts run. */
  const inBrowser = useScriptsRun();
  if (balance === undefined) {
    return <p className={styles.none}>No spice reserve on this screen.</p>;
  }
  if (!inBrowser) {
    return <p className={styles.none}>{balance} spice</p>;
  }
  return <SpiceReservePanel balance={balance} hiddenHeading enabled onStartPlacement={nothing} onWithdraw={refuse} />;
}
