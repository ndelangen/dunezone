import type { CSSProperties } from 'react';

import { SpiceReservePanel } from '@app/play/panels/spice/SpiceReservePanel';
import { SpiceTransfersPanel } from '@app/play/panels/transfers/SpiceTransfersPanel';

import { useScriptsRun } from '../playTable/useScriptsRun';
import { SEATS } from '../realtime/palette';
import type { SeatId } from '../realtime/palette';
import type { GateState } from './change';
import type { SceneProps } from './ChangeScenes';
import { Mark } from './Mark';
import styles from './RealGames.module.css';

/*
 * The scene for the checks that play a real game: one step of the `private-spice-reserves` flow, which the `hosted_play` job's protocol shard runs on every pull request (`scripts/verify-hosted-private-spice-reserves.ts`).
 * The flow starts the whole game server, signs three accounts in, seats two of them at a fresh game and lets the third watch. Both factions start with 10 spice.
 * The scene plays the step in beats: the game as it starts, the Harkonnen player taking 7 spice from the Spice Bank to the table, that player collecting it, and then the flow's check that this player's reserve is 17, that the Atreides player's is still 10, and that the spectator's screen has no reserve at all.
 * Each screen holds the table's own panels with those values, not screenshots: the Spice reserve panel, and the Public spice transfers panel with the lines the game wrote.
 * The flow's accounts have no display name, so the game calls them "nameless"; the scene names the seat instead, "Player A", to match its window. The 3D table itself is left out, because it only draws with a graphics card.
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

/** What the flow does at each beat. */
const MOVES = [
  `A fresh game. Both factions start with ${STARTING_SPICE} spice.`,
  `Player A takes ${COLLECTED} spice from the Spice Bank to the table.`,
  `Player A collects the ${COLLECTED} spice.`,
  'The check reads all three screens.',
];

/** The job that plays the game again where the 3D table can draw, by the beat it is at: nothing yet, then its four states. */
const SECOND_JOB: readonly Readonly<{ state: GateState; says: string }>[] = [
  { state: 'checking', says: 'waiting for a machine with a graphics card' },
  { state: 'stopped', says: 'cancelled after 16 min 34 s, no machine came free. ci_ok fails' },
  { state: 'checking', says: 'run again 02:30:44' },
  { state: 'passed', says: 'passed 02:36:06' },
];
const SECOND_JOB_FROM = MOVES.length;

const nothing = () => {};
const refuse = () => false;

export function RealGames({ beat, compact }: SceneProps) {
  /* The step's later beats are about the job that runs after this one, so the game rests as the check left it. */
  const moves = Math.min(Math.max(beat, 0), MOVES.length - 1);
  return (
    <div className={styles.root} data-compact={compact || undefined}>
      <p className={styles.step}>
        <span className={styles.facts}>step</span> <span key={moves}>{MOVES[moves]}</span>
      </p>
      {compact ? <Ledger moves={moves} /> : <Screens moves={moves} />}
      <SecondJob beat={beat} />
    </div>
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
  const read = moves >= 3;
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

/** Under the screens: the second job, once the first has passed. Its line is kept while it is not there, so the screens never move. */
function SecondJob({ beat }: Readonly<{ beat: number }>) {
  const at = Math.min(beat - SECOND_JOB_FROM, SECOND_JOB.length - 1);
  const now = SECOND_JOB[Math.max(at, 0)]!;
  return (
    <p className={styles.second} data-shown={at >= 0 || undefined} data-state={now.state}>
      <Mark state={now.state} /> <span className={styles.facts}>hosted_play_webgpu</span>{' '}
      <span key={now.says}>{now.says}</span>
    </p>
  );
}

/** What the check finds on a screen, in the words under it. */
function finding(balance: number | undefined) {
  return balance === undefined ? 'no reserve · 2 public lines' : `reserve ${balance} · 2 public lines`;
}

/** One browser at the table: its bar, the seat's private reserve, the public record, and the check's verdict on it. */
function ScreenView({ screen, moves }: Readonly<{ screen: Screen; moves: number }>) {
  const { name, color } = SEATS[screen.seat];
  const collected = moves >= 2 && screen.gain !== undefined;
  const balance = balanceOf(screen, moves);
  const read = moves >= 3;
  return (
    <div className={styles.screen} style={{ '--seat': color } as CSSProperties} data-seat={name}>
      <div className={styles.bar}>
        <span className={styles.dots} />
        <span className={styles.who}>{screen.who}</span>
        <span className={styles.role}>{screen.role}</span>
      </div>
      <div className={styles.zone}>
        <span className={styles.label}>
          private <span className={styles.note}>this seat only</span>
          {collected ? <span className={styles.gain}>+{screen.gain}</span> : null}
        </span>
        <Reserve balance={balance} />
      </div>
      <div className={styles.zone}>
        <span className={styles.label}>
          public <span className={styles.note}>same on every screen</span>
        </span>
        <SpiceTransfersPanel
          transfers={TRANSFERS.slice(0, moves).toReversed()}
          hiddenHeading={false}
          more={false}
          latest
          onEarlier={nothing}
          onLatest={nothing}
        />
      </div>
      <span className={styles.verdict} data-read={read || undefined}>
        <Mark state={read ? 'passed' : 'waiting'} /> {read ? finding(balance) : 'not read yet'}
      </span>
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
  return (
    <SpiceReservePanel balance={balance} hiddenHeading={false} enabled onStartPlacement={nothing} onWithdraw={refuse} />
  );
}
