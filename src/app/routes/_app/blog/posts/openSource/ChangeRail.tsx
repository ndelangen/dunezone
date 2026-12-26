import { Fragment } from 'react';
import type { CSSProperties } from 'react';

import { CHECKS, checksPassed, gateAt, gateLabel, GATES, PULL_REQUEST, standsAt } from './change';
import type { Gate } from './change';
import styles from './ChangeStory.module.css';
import { Mark } from './Mark';

/*
 * The rail of the change's story: every gate between the pull request and the site, on one line.
 * The checks come first, each with its mark and, once it has passed, the time. Under them stand the merge and the release, which wait for every check, and the site itself.
 * The change stands at the first gate it has not passed, under its own number, and moves on as each one passes. The line behind it is whole; the line ahead is faint.
 * Over the text the rail is a row of marks: the tally stands under the checks, and the merge, the release and the site are named under theirs.
 */

/**
 * Where the change stands, as two counts the stylesheet multiplies by its two sizes of slot: a check's, and the wider one the merge, the release and the site have where their names stand under them.
 * A check is that many check slots along.
 * What follows the checks lies past all of them and the divider, and the counts put the change on the middle of its wider slot.
 */
function standing(index: number) {
  const beyond = index - CHECKS.length;
  return beyond < 0 ? { '--checks': index, '--then': 0 } : { '--checks': CHECKS.length + 0.5, '--then': beyond + 0.5 };
}

export function Rail({ at }: Readonly<{ at: number }>) {
  const passed = checksPassed(at);
  return (
    <div className={styles.rail} style={standing(standsAt(at)) as CSSProperties}>
      <div className={styles.railHead}>
        <span className={styles.railTitle}>checks</span>
        <span className={styles.tally}>
          {passed} of {CHECKS.length} passed
        </span>
      </div>
      <ol className={styles.gates} data-open={passed === CHECKS.length || undefined}>
        {GATES.map((gate, index) => (
          <Fragment key={gate.name}>
            {index === CHECKS.length ? (
              <li className={styles.then}>
                <span>once all pass</span>
              </li>
            ) : null}
            <GateRow gate={gate} at={at} />
          </Fragment>
        ))}
        <li className={styles.cursor}>
          <span className={styles.tag}>#{PULL_REQUEST.number}</span>
        </li>
      </ol>
      <span className={styles.railFoot}>December 23, 2026 · UTC</span>
    </div>
  );
}

function GateRow({ gate, at }: Readonly<{ gate: Gate; at: number }>) {
  const { state, says } = gateAt(gate, at);
  return (
    <li className={styles.gate} data-state={state} data-kind={gate.kind}>
      <span className={styles.node}>
        <Mark state={state} />
      </span>
      <span className={styles.gateName}>{gateLabel(gate)}</span>
      <span key={says} className={styles.gateSays}>
        {says}
      </span>
    </li>
  );
}
