import clsx from 'clsx';
import { useRef } from 'react';
import type { CSSProperties, ReactNode } from 'react';

import { useSeen } from '../realtime/useSeen';
import styles from './ChangePath.module.css';

/*
 * The figure for how a change reaches the live site: five stops on one line, from its own branch to dune.zone, with the checks listed at the pull request.
 * A dashed side track from the main line to the site is the one way past the train, for a fix to something broken on the live site.
 * The stops arrive one after another once the reader reaches the figure.
 */

const CHECKS = ['Lint and types', 'Unit tests', 'Storybook', 'Real games in a browser', 'Visual review'] as const;

type Stop = {
  id: 'branch' | 'pull' | 'main' | 'train' | 'site';
  title: string;
  text: ReactNode;
};

const STOPS: readonly Stop[] = [
  { id: 'branch', title: 'Branch', text: 'Every change starts on its own.' },
  {
    id: 'pull',
    title: 'Pull request',
    text: (
      <>
        Every check has to pass:
        <span className={styles.checks}>
          {CHECKS.map((check) => (
            <span key={check} className={styles.check}>
              {check}
            </span>
          ))}
        </span>
      </>
    ),
  },
  { id: 'main', title: 'Merge to main', text: 'The change joins the main line.' },
  {
    id: 'train',
    title: 'Release train',
    text: 'Looks every hour. Leaves once a day, between 01:00 and 12:00 UTC.',
  },
  { id: 'site', title: 'dune.zone', text: 'Live for players, and listed on the What’s new page.' },
];

export function ChangePath() {
  const rootRef = useRef<HTMLDivElement>(null);
  const { armed, seen } = useSeen(rootRef);

  return (
    <div
      ref={rootRef}
      className={clsx(styles.root, armed && !seen && styles.waiting)}
      role="img"
      aria-label={`How a change reaches dune.zone. It starts on its own branch and becomes a pull request, where every check has to pass: ${CHECKS.join(', ')}. Then it merges to main. The release train looks at main every hour and leaves once a day, between 01:00 and 12:00 UTC, which puts the change on dune.zone and on the What’s new page. A fix for the live site passes the same checks and goes from main to dune.zone early, without waiting for the train.`}
    >
      {STOPS.map((stop, index) => (
        <div key={stop.id} className={clsx(styles.stop, styles[stop.id])} style={{ '--step': index } as CSSProperties}>
          <span className={styles.title}>{stop.title}</span>
          <span className={styles.text}>{stop.text}</span>
          {index < STOPS.length - 1 ? <span className={styles.arrow} /> : null}
        </div>
      ))}
      <div className={styles.bypass}>
        <span className={styles.bypassLabel}>
          Live-site fix leaves early<span className={styles.bypassExtra}>, after the same checks</span>
        </span>
      </div>
    </div>
  );
}
