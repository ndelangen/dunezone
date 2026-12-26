import { VisuallyHidden } from '@mantine/core';
import { useSyncExternalStore } from 'react';
import type { CSSProperties } from 'react';

import { SpiceReservePanel } from '@app/play/panels/spice/SpiceReservePanel';
import { SpiceTransfersPanel } from '@app/play/panels/transfers/SpiceTransfersPanel';

import { SEATS } from '../realtime/palette';
import type { SeatId } from '../realtime/palette';
import styles from './RealGames.module.css';

/*
 * The figure for the checks that play a real game: one step of the `private-spice-reserves` flow, which the `hosted_play` job's protocol shard runs on every pull request (`scripts/verify-hosted-private-spice-reserves.ts`).
 * The flow starts the whole game server, signs three accounts in, seats two of them at a fresh game and lets the third watch. Both factions start with 10 spice.
 * In the step drawn here the Harkonnen player has taken 7 spice from the Spice Bank to the table and collected it. The flow then checks that this player's reserve is 17, that the Atreides player's is still 10, and that the spectator's screen has no reserve at all.
 * Each screen holds the table's own panels with those values, not screenshots: the Spice reserve panel, and the Public spice transfers panel with the two lines the game wrote.
 * The flow's accounts have no display name, so the game calls them "nameless"; the figure names the seat instead, "Player A", to match its window. The 3D table itself is left out, because it only draws with a graphics card.
 */

/** What both factions start with in the flow's game. */
const STARTING_SPICE = 10;
/** What the Harkonnen player takes from the Spice Bank and collects. */
const COLLECTED = 7;

/** The game's public record after the step, newest first, as the Spice transfers panel words it. */
const TRANSFERS = [
  { key: 2, text: `Player A collected ${COLLECTED} spice from the table to the Harkonnen spice reserve.` },
  { key: 1, text: `Player A took ${COLLECTED} spice from the Spice Bank to the table.` },
];

type Screen = { seat: SeatId; who: string; role: string; balance?: number };

const SCREENS: readonly Screen[] = [
  { seat: 'harkonnen', who: 'Player A', role: 'Harkonnen', balance: STARTING_SPICE + COLLECTED },
  { seat: 'atreides', who: 'Player B', role: 'Atreides', balance: STARTING_SPICE },
  { seat: 'spectator', who: 'Observer', role: 'watching' },
];

const nothing = () => {};
const refuse = () => false;

export function RealGames() {
  return (
    <div className={styles.root} data-figure="real-games">
      {/* The panels are pictures here: `inert` keeps their controls out of the tab order. */}
      <div aria-hidden inert>
        <div className={styles.head}>
          <span className={styles.title}>private-spice-reserves</span>
          <span className={styles.facts}>hosted_play (protocol) · one game, three browsers</span>
        </div>
        <p className={styles.step}>
          <span className={styles.facts}>step</span> Player A takes {COLLECTED} spice from the Spice Bank and collects
          it. Both factions started with {STARTING_SPICE}.
        </p>
        <div className={styles.screens}>
          {SCREENS.map((screen) => (
            <ScreenView key={screen.seat} screen={screen} />
          ))}
        </div>
        <p className={styles.legend}>
          The check reads all three screens after the move. The reserve is private: 17 on Player A&rsquo;s screen, 10 on
          Player B&rsquo;s, none for the observer. The public record is the same on all three.
        </p>
      </div>
      <VisuallyHidden>
        One step of the private-spice-reserves check, which plays a real game in three browsers. Player A, Harkonnen,
        takes 7 spice from the Spice Bank and collects it. Player A&rsquo;s screen shows a spice reserve of 17. Player
        B, Atreides, sees their own reserve of 10. The observer&rsquo;s screen has no spice reserve. All three screens
        show the same two public spice transfers: Player A took 7 spice from the Spice Bank to the table, and Player A
        collected 7 spice from the table to the Harkonnen spice reserve.
      </VisuallyHidden>
    </div>
  );
}

/** One browser at the table: its bar, the seat's private reserve, and the public record. */
function ScreenView({ screen }: Readonly<{ screen: Screen }>) {
  const { name, color } = SEATS[screen.seat];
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
        </span>
        <Reserve balance={screen.balance} />
      </div>
      <div className={styles.zone}>
        <span className={styles.label}>
          public <span className={styles.note}>same on every screen</span>
        </span>
        <SpiceTransfersPanel
          transfers={TRANSFERS}
          hiddenHeading={false}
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
  const inBrowser = useInBrowser();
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

const noSubscription = () => () => {};

/** The reserve panel's sortable row opens a portal, which the server renderer can't draw, so the prerendered page shows the plain number until scripts run. */
function useInBrowser() {
  return useSyncExternalStore(
    noSubscription,
    () => true,
    () => false
  );
}
