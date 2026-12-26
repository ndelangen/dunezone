import type { GateState } from './change';
import styles from './Mark.module.css';

/** The mark a check carries: an empty ring while it waits, a turning one while it runs, a filled one with a tick once it passed, and a dashed one with a cross when it stopped. */
export function Mark({ state }: Readonly<{ state: GateState }>) {
  return (
    <span className={styles.mark} data-state={state}>
      <svg className={styles.glyph} viewBox="0 0 12 12" aria-hidden>
        <path className={styles.tick} d="M2.6 6.4 5 8.8l4.4-5.4" />
        <path className={styles.cross} d="m3.6 3.6 4.8 4.8m0-4.8L3.6 8.4" />
      </svg>
    </span>
  );
}
