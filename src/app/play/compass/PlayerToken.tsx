import { NameDisc } from '@ui/content/NameDisc';
import type { ReactNode } from 'react';

import type { CompassPlayer } from './compassTable';
import styles from './PlayerToken.module.css';

/** A player's faction token, or their initial where the table has no token for them yet. */
export function PlayerToken({ player, size = 30 }: Readonly<{ player: CompassPlayer; size?: number }>) {
  return <NameDisc className={styles.token} name={player.name} src={player.token} size={size} />;
}

/** A glyph on a token's disc, for a chat that belongs to the table and not to one player; it stands among player tokens as one of them. */
export function GlyphToken({ children }: Readonly<{ children: ReactNode }>) {
  return <span className={`${styles.token} ${styles.planet}`}>{children}</span>;
}
