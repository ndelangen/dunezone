import type { CSSProperties } from 'react';

import { count, LINT } from './change';
import type { SceneProps } from './ChangeScenes';
import styles from './LintScan.module.css';
import { Mark } from './Mark';

/*
 * The scene for the lint job: seven lines of `src/app/widgets/tabletop/canvasSizeLimit.ts`, a file pull request #3168 adds, read the way the linter reads them.
 * They are lines 8 to 14 of the file as it stood at the pull request's last commit, coloured as the site's own code examples colour TypeScript. Every line of the file is new, so each wears the plus of a line added.
 * A line too long for the panel goes on under itself, so every line can be read whole.
 * A bar of gold goes down the file a line at a time. Behind it each line gets a tick, and five of them say in plain words what a rule looked for there.
 * Those five rules stand under the file by the names the repository's lint configuration gives them. Each is switched on there, and each looks at what its line holds: a number, a comment, a function's parameters, a call to `Math.max`, a division.
 * Then comes what the job printed, "Found 0 warnings and 0 errors", with the files and rules it counted, and last the other steps of the same job.
 * No line is flagged, because the job flagged none.
 */

type TokenKind = 'plain' | 'keyword' | 'string' | 'name' | 'number' | 'comment';
type Token = readonly [kind: TokenKind, text: string];

type Line = Readonly<{
  /** The line's number in the file. */
  number: number;
  code: readonly Token[];
  /** What a rule looked for on this line, in plain words, and the rule as the lint configuration names it. */
  finds?: string;
  rule?: string;
}>;

/** Lines 8 to 14, split where the site's code highlighter splits them. */
const LINES: readonly Line[] = [
  {
    number: 8,
    code: [
      ['keyword', 'export'],
      ['plain', ' '],
      ['keyword', 'const'],
      ['plain', ' MAX_CANVAS_PIXELS = '],
      ['number', '8192'],
      ['plain', ';'],
    ],
    finds: 'numbers written one way',
    rule: 'unicorn/numeric-separators-style',
  },
  { number: 9, code: [] },
  {
    number: 10,
    code: [
      ['comment', '/** The highest pixel ratio that keeps a `width` by `height` CSS-pixel canvas within the limit. */'],
    ],
    finds: 'comments laid out one way',
    rule: 'local/prefer-block-comments',
  },
  {
    number: 11,
    code: [
      ['keyword', 'export'],
      ['plain', ' '],
      ['keyword', 'function'],
      ['plain', ' '],
      ['name', 'pixelRatioCeiling'],
      ['plain', '('],
      ['string', 'width'],
      ['plain', ': '],
      ['name', 'number'],
      ['plain', ', '],
      ['string', 'height'],
      ['plain', ': '],
      ['name', 'number'],
      ['plain', '): '],
      ['name', 'number'],
      ['plain', ' {'],
    ],
    finds: 'nothing named and left unused',
    rule: 'no-unused-vars',
  },
  {
    number: 12,
    code: [
      ['plain', '  '],
      ['keyword', 'const'],
      ['plain', ' longest = '],
      ['name', 'Math'],
      ['plain', '.'],
      ['name', 'max'],
      ['plain', '(width, height, '],
      ['number', '1'],
      ['plain', ');'],
    ],
    finds: 'no limit set the wrong way round',
    rule: 'oxc/bad-min-max-func',
  },
  {
    number: 13,
    code: [
      ['plain', '  '],
      ['keyword', 'return'],
      ['plain', ' MAX_CANVAS_PIXELS / longest;'],
    ],
    finds: 'no sum that always comes to nothing',
    rule: 'oxc/erasing-op',
  },
  { number: 14, code: [['plain', '}']] },
];

/** The rules the scene names, each with the row of the line it is named on. */
const NAMED = LINES.flatMap((line, row) => (line.rule ? [{ rule: line.rule, row }] : []));

/** The other steps of the lint job, as the scene names them, with what the job's log counted where it counted. */
const ALSO = [`formatting · ${count(LINT.formatted)} files`, 'types', 'style sheets', 'unused code'];

/** The words for the scene, for a reader who cannot see it. */
export const LINT_SCAN_SUMMARY = `Lines 8 to 14 of canvasSizeLimit.ts, a file the pull request adds, each with a tick. Beside five of them stands what a lint rule looked for: ${LINES.flatMap((line) => (line.finds ? [`${line.finds} (${line.rule})`] : [])).join('; ')}. Under the file stands what the job printed: 0 warnings and 0 errors, in ${count(LINT.files)} files with ${LINT.rules} rules, in ${LINT.seconds} seconds. The same job checked the formatting of ${count(LINT.formatted)} files, the types, the style sheets and unused code.`;

/** A row's place in the file, for the stylesheet to time it by. */
function at(row: number) {
  return { '--row': row } as CSSProperties;
}

export function LintScan({ beat, compact }: SceneProps) {
  const read = beat >= 1;
  return (
    <div
      className={styles.root}
      data-compact={compact || undefined}
      data-read={read || undefined}
      data-found={beat >= 2 || undefined}
      data-passed={beat >= 3 || undefined}
    >
      <div className={styles.tab}>
        <span className={styles.file}>canvasSizeLimit.ts</span>
        <span className={styles.where}>
          {compact ? 'new file, 35 lines' : 'src/app/widgets/tabletop · new file, 35 lines'}
        </span>
        <span className={styles.tool}>{LINT.rules} rules</span>
      </div>
      <ol className={styles.code}>
        {LINES.map((line, row) => (
          <CodeLine key={line.number} line={line} row={row} read={read} />
        ))}
      </ol>
      <ul className={styles.rules}>
        {NAMED.map(({ rule, row }) => (
          <li key={rule} className={styles.rule} style={at(row)}>
            {rule}
          </li>
        ))}
        <li className={styles.more}>+ {LINT.rules - NAMED.length} more</li>
      </ul>
      <p className={styles.result}>
        <Mark state="passed" />
        <strong>0 warnings · 0 errors</strong>
        <span>
          {count(LINT.files)} files · {LINT.rules} rules{compact ? '' : ` · ${LINT.seconds} s`}
        </span>
      </p>
      <ul className={styles.also}>
        {ALSO.map((step, index) => (
          <li key={step} style={at(index)}>
            <Mark state="passed" /> {compact ? step.split(' · ')[0] : step}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One line of the file: its number, the plus of a line added, the code, what a rule looked for there, and the line's tick. */
function CodeLine({ line, row, read }: Readonly<{ line: Line; row: number; read: boolean }>) {
  return (
    <li className={styles.line} style={at(row)}>
      <span className={styles.gutter}>{line.number}</span>
      <span className={styles.added}>+</span>
      <code className={styles.source}>
        {line.code.map(([kind, text], index) => (
          <span key={index} data-kind={kind}>
            {text}
          </span>
        ))}
        {line.finds ? <span className={styles.finds}>{line.finds}</span> : null}
      </code>
      <Mark state={read ? 'passed' : 'waiting'} />
    </li>
  );
}
