import { FactionRender } from '@shared/factions/schema';
import { CanvasScale } from '@ui/layout/CanvasScale';
import clsx from 'clsx';

import { TroopToken } from '@game/assets/faction/troop/Troop';
import { disc } from '@game/data/sizes';

import { HOUSE_ATREIDES } from '../anatomy/houseAtreides';
import styles from './pieces.module.css';

/*
 * The pieces the open source post's two figures share: an Atreides troop, drawn by the site's own troop renderer, and the table it lies on.
 * A troop stands for one change to the code. The one with a red star is the fix of December 23, in both figures.
 */

/** The red star an elite troop carries. */
const STAR = { star: '/vector/troop_modifier/star-left.svg', hue: 'red' } as const;

/** One troop, as wide as the box it is put in. */
export function Troop({ starred = false }: Readonly<{ starred?: boolean }>) {
  /* Parsed when a troop renders, not when the module loads, so the media resolver sees every key a render asks for. */
  const troop = FactionRender.troops.parse(HOUSE_ATREIDES)[0];
  if (!troop) {
    return null;
  }
  return (
    <span className={clsx(styles.piece, styles.round)}>
      <CanvasScale canvasWidth={disc.width} canvasHeight={disc.height}>
        <TroopToken {...troop} {...(starred ? STAR : {})} />
      </CanvasScale>
    </span>
  );
}

export const pieceClass = styles.piece;
export const tableClass = styles.table;
