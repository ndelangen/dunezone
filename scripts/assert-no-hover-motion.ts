/**
 * Fails when a stylesheet moves or resizes something while the pointer is over it.
 *
 * Hover says "this is the thing you would press" with colour, edge and shadow, and leaves everything where it is.
 * A button that lifts or grows under the pointer shifts its own click target, and three buttons side by side that each answer differently read as three different kinds of thing (the table's bar did exactly that).
 *
 * The Play table and everything it draws must be clean: nothing there may be excused.
 * The rest of the site carries movement from before this rule, listed in `hover-motion-baseline.json`;
 * the list may only shrink, so an entry whose rule is gone fails the check until it is deleted from the list.
 * New movement anywhere fails.
 */

import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import { hoverMotions } from './lib/hoverMotion.ts';

const root = fileURLToPath(new URL('..', import.meta.url));

/* Where no exception is allowed: the table's client, its routes, the tabletop widgets and the kit pieces the table mounts. */
const STRICT = [
  'src/app/play/',
  'src/app/routes/_app/play/',
  'src/app/routes/_app/tutorial/',
  'src/app/widgets/tabletop/',
  'src/app/widgets/treachery-tracker/',
  'src/app/ui/control/RadialMenu.module.css',
];

function stylesheets(directory: string): string[] {
  return readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.css'))
    .map((entry) => relative(root, join(entry.parentPath, entry.name)).replaceAll('\\', '/'))
    .sort();
}

const baselinePath = join(root, 'scripts/hover-motion-baseline.json');
const baseline = new Set<string>(JSON.parse(readFileSync(baselinePath, 'utf8')) as string[]);
const print = process.argv.includes('--print-baseline');

const seen = new Set<string>();
const failures: string[] = [];
const all: string[] = [];
for (const file of stylesheets(join(root, 'src'))) {
  for (const { line, selector, property, value } of hoverMotions(readFileSync(join(root, file), 'utf8'))) {
    const key = `${file} :: ${selector} :: ${property}`;
    all.push(key);
    seen.add(key);
    const strict = STRICT.some((prefix) => file.startsWith(prefix));
    if (strict || !baseline.has(key)) {
      failures.push(`${file}:${line}: ${selector} { ${property}: ${value} }`);
    }
  }
}

if (print) {
  console.log(JSON.stringify([...new Set(all)].sort(), null, 2));
  process.exit(0);
}

const stale = [...baseline].filter((key) => !seen.has(key));
const problems: string[] = [];
if (failures.length) {
  problems.push(
    `Hover may not move or resize anything. Say it with colour, edge or shadow instead:\n${failures.join('\n')}`
  );
}
if (stale.length) {
  problems.push(
    `These rules no longer move on hover. Delete them from scripts/hover-motion-baseline.json so they cannot come back:\n${stale.join('\n')}`
  );
}
if (problems.length) {
  throw new Error(problems.join('\n\n'));
}
console.log(`Nothing moves on hover (${baseline.size} older rules outside Play still listed).`);
