/**
 * Fails when a stylesheet moves or resizes something while the pointer is over it, and when the table bar's buttons stop having one owner.
 *
 * Hover says "this is the thing you would press" with colour, edge and shadow, and leaves everything where it is.
 * A button that lifts or grows under the pointer shifts its own click target, and three buttons side by side that each answer differently read as three different kinds of thing (the table's bar did exactly that).
 *
 * The Play table and everything it draws must be clean: nothing there may be excused.
 * The rest of the site carries movement from before this rule, listed in `hover-motion-baseline.json` with the value each rule sets;
 * the list may only shrink, so it has a ceiling here, a rule that changes its value is new movement, and an entry whose rule is gone fails the check until it is deleted from the list.
 * New movement anywhere fails.
 *
 * `HOVER_MOTION_ROOT` points the check at another tree, for its own tests.
 */

import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import { hoverMotions, movingKeyframes } from './lib/hoverMotion.ts';

const root = process.env.HOVER_MOTION_ROOT ?? fileURLToPath(new URL('..', import.meta.url));

/* How many older rules the rest of the site may still carry. Lower it as they go; never raise it. */
const BASELINE_CEILING = 11;

/* Where no exception is allowed: the table's client, its routes, the tutorial, the widgets the table mounts and the radial menu. */
const STRICT = [
  'src/app/play/',
  'src/app/routes/_app/play/',
  'src/app/routes/_app/tutorial/',
  'src/app/widgets/tabletop/',
  'src/app/widgets/treachery-tracker/',
  'src/app/ui/control/RadialMenu.module.css',
];

/*
 * The kit's movement that the table would otherwise inherit, and where the table switches it off.
 * The kit rule must take its distance from the custom property, and the table's stylesheet must set that property to nothing.
 */
const TABLE_CANCELS = [
  {
    kit: 'src/app/ui/surface/Surface.module.css',
    property: '--surface-hover-lift',
    table: 'src/app/play/table/dune-play.css',
  },
];

/*
 * The table bar's buttons have one owner, BarButton.
 * The bar's own stylesheet may place things; it may not say how a button answers the pointer or shows that it is open, and the bar may not draw a button of its own.
 */
const ONE_OWNER = [
  {
    stylesheet: 'src/app/play/compass/ChatBar.module.css',
    component: 'src/app/play/compass/ChatBar.tsx',
    owner: 'BarButton',
  },
];

function stylesheets(directory: string): string[] {
  return readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.css'))
    .map((entry) => relative(root, join(entry.parentPath, entry.name)).replaceAll('\\', '/'))
    .sort();
}

const read = (file: string) => readFileSync(join(root, file), 'utf8');
const baselinePath = join(root, 'scripts/hover-motion-baseline.json');
const baseline = JSON.parse(readFileSync(baselinePath, 'utf8')) as string[];
const print = process.argv.includes('--print-baseline');

const files = stylesheets(join(root, 'src'));
/* An animation's name is global, so the moving ones are gathered from every stylesheet before any hover is read. */
const animations = new Map<string, Set<string>>();
for (const file of files) {
  for (const [name, properties] of movingKeyframes(read(file))) {
    animations.set(name, new Set([...(animations.get(name) ?? []), ...properties]));
  }
}

/* What the list still excuses, counted, so a second rule under a listed selector is not excused by the first. */
const excused = new Map<string, number>();
for (const key of baseline) {
  excused.set(key, (excused.get(key) ?? 0) + 1);
}

const failures: string[] = [];
const all: string[] = [];
for (const file of files) {
  for (const { line, selector, property, value } of hoverMotions(read(file), animations)) {
    const key = `${file} :: ${selector} :: ${property}: ${value}`;
    all.push(key);
    const strict = STRICT.some((prefix) => file.startsWith(prefix));
    const left = excused.get(key) ?? 0;
    if (!strict && left > 0) {
      excused.set(key, left - 1);
    } else {
      failures.push(`${file}:${line}: ${selector} { ${property}: ${value} }`);
    }
  }
}

if (print) {
  console.log(JSON.stringify(all.sort(), null, 2));
  process.exit(0);
}

const problems: string[] = [];
if (failures.length) {
  problems.push(
    `Hover may not move or resize anything. Say it with colour, edge or shadow instead:\n${failures.join('\n')}`
  );
}
const stale = [...excused].filter(([, left]) => left > 0).map(([key]) => key);
if (stale.length) {
  problems.push(
    `These rules no longer move on hover as listed. Delete them from scripts/hover-motion-baseline.json so they cannot come back:\n${stale.join('\n')}`
  );
}
if (baseline.length > BASELINE_CEILING) {
  problems.push(
    `scripts/hover-motion-baseline.json lists ${baseline.length} rules and may list at most ${BASELINE_CEILING}. The list only shrinks: remove the movement instead of listing it.`
  );
}
for (const { kit, property, table } of TABLE_CANCELS) {
  if (!read(kit).includes(`var(${property}`)) {
    problems.push(
      `${kit} no longer takes its hover movement from ${property}, so the table can no longer switch it off.`
    );
  }
  if (!new RegExp(`${property}:\\s*0(?:px)?\\s*;`).test(read(table))) {
    problems.push(`${table} must set ${property}: 0, so the kit's hover movement stays off the table.`);
  }
}
for (const { stylesheet, component, owner } of ONE_OWNER) {
  const css = read(stylesheet).replaceAll(/\/\*[\s\S]*?\*\//g, '');
  const states = [...css.matchAll(/[^{}]*(?::hover|:active|\[aria-pressed)[^{}]*\{/g)].map((match) =>
    match[0].replace('{', '').trim().replaceAll(/\s+/g, ' ')
  );
  if (states.length) {
    problems.push(
      `${stylesheet} may not style hover, active or pressed: ${owner} alone decides how a button on the bar answers. Found:\n${states.join('\n')}`
    );
  }
  if (/<button[\s>]/.test(read(component))) {
    problems.push(`${component} draws a <button> of its own. Every button on the bar is a ${owner}.`);
  }
}
if (problems.length) {
  console.error(problems.join('\n\n'));
  process.exit(1);
}
console.log(`Nothing moves on hover (${baseline.length} older rules outside Play still listed).`);
