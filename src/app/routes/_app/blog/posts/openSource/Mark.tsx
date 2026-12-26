import type { GateState } from './change';
import styles from './Mark.module.css';

/**
 * The mark a check carries: an empty ring while it waits, a turning one while it runs, and a filled one with a tick once it passed.
 * On a ground of the mark's own colour, the stamp of a verdict, it is drawn in the page's dark instead.
 */
export function Mark({ state, stamped = false }: Readonly<{ state: GateState; stamped?: boolean }>) {
  return (
    <span className={styles.mark} data-state={state} data-stamped={stamped || undefined}>
      <svg className={styles.glyph} viewBox="0 0 12 12" aria-hidden>
        <path className={styles.tick} d="M2.6 6.4 5 8.8l4.4-5.4" />
      </svg>
    </span>
  );
}
