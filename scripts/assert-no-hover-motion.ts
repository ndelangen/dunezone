/**
 * Fails when a stylesheet moves or resizes a control while the pointer is over it, and when Play draws a button that is not one of the shared ones.
 *
 * Hover says "this is the thing you would press" with colour, edge and shadow, and leaves everything where it is.
 * A button that lifts or grows under the pointer shifts its own click target, and three buttons side by side that each answer differently read as three different kinds of thing (the table's bar did exactly that).
 *
 * One kind of thing may move: the art of a game asset, a token or a card lifting off the table as a piece does in the hand.
 * Each such rule is named in `hover-game-assets.json` with the value it sets and the asset it lifts;
 * a rule that changes its value is new movement, and an entry whose rule is gone fails the check until it is deleted.
 *
 * In Play, a button comes from a shared component, so that like buttons answer alike.
 * The files that still draw a `<button>` of their own are listed below, each with the reason it is not a shared button and how many it draws.
 *
 * `HOVER_MOTION_ROOT` points the check at another tree, for its own tests.
 */

import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import { hoverMotions, movingKeyframes } from './lib/hoverMotion.ts';

const root = process.env.HOVER_MOTION_ROOT ?? fileURLToPath(new URL('..', import.meta.url));

/* Where a button comes from a shared component: the table's client, its routes, the tutorial and the widgets the table mounts. */
const PLAY = [
  'src/app/play/',
  'src/app/routes/_app/play/',
  'src/app/routes/_app/tutorial/',
  'src/app/widgets/tabletop/',
  'src/app/widgets/treachery-tracker/',
];

/*
 * The files in Play that draw a button element themselves, with how many and why.
 * The first two are the shared buttons; the kit's `IconAction` and Mantine's `Button` are the others, and need no entry.
 * Anything else is here because it is not a button in the chrome's sense: a game piece, a handle, a key on a drawn keyboard, a segment of a chart.
 * A new entry, or a higher count, is a decision to hand-style one more button: reach for a shared one first.
 */
const OWN_BUTTONS: Record<string, readonly [count: number, why: string]> = {
  'src/app/play/chrome/ChromeButton.tsx': [1, "the shared button of Play's chrome"],
  'src/app/widgets/treachery-tracker/TrackerButton.tsx': [1, 'the shared button of the treachery tracker'],
  'src/app/play/battle/BattleBeacon.tsx': [1, 'the drag handle of the battle marker, drawn in the 3D scene'],
  'src/app/play/bidding/BidderFace.tsx': [1, 'the bid disc: the clock face a player presses to raise'],
  'src/app/play/compass/Compass.tsx': [1, 'a tile of the compass, chosen by pointer travel as much as by a press'],
  'src/app/play/compass/FactionTokens.tsx': [1, "a faction in the picker: its token over its player's name"],
  'src/app/play/compass/PanelFrame.tsx': [1, 'the resize edge of a Panel, a drag handle'],
  'src/app/play/drafting/Drafting.tsx': [
    2,
    'a gate step and the header alert: words that take focus so the keyboard reaches their tooltip',
  ],
  'src/app/play/notices/SoftNotices.tsx': [1, 'the root of a kit Surface that takes a press'],
  'src/app/play/seats/OwnFaction.tsx': [1, 'the root of a kit Surface that takes a press'],
  'src/app/play/panels/battlePlan/LedgerPlan.tsx': [1, 'the "All" shortcut beside the spice dial'],
  'src/app/play/panels/battlePlan/PlanHead.tsx': [1, 'a game piece on the battle wheel'],
  'src/app/play/panels/battlePlan/parts.tsx': [
    3,
    'a game piece tile, its show-to-everyone badge and the strength adjustment readout',
  ],
  'src/app/play/panels/hand/HandPanel.tsx': [1, 'a game piece in the hand, dragged onto the table'],
  'src/app/play/panels/inventory/InventoryParts.tsx': [1, 'a game piece in the inventory, dragged onto the table'],
  'src/app/play/panels/shortcuts/KeyMap.tsx': [1, 'a key on the drawn keyboard'],
  'src/app/play/panels/spice/SpiceReservePanel.tsx': [1, 'the spice token, dragged onto the table'],
  'src/app/routes/_app/tutorial/lobby/tutorialLobbyPages.tsx': [
    1,
    'the root a kit component renders through, tagged for the tutorial',
  ],
  'src/app/widgets/treachery-tracker/AuctionTracker.tsx': [
    1,
    'the card up for bid, a game asset that opens its own sheet',
  ],
  'src/app/widgets/treachery-tracker/TrackerParts.tsx': [1, 'a slice of the deck chart, an SVG segment'],
  'src/app/play/panels/chat/ConversationPanel.tsx': [1, 'a seat name in a chat line, which opens its card on focus'],
  'src/app/play/panels/chat/MentionText.tsx': [1, 'a mention in a chat line, which opens its card on focus'],
  'src/app/play/panels/sideTable/PrivateSideTablePanel.tsx': [1, 'a game piece on the private side-table'],
  'src/app/play/review/TableReview.tsx': [1, "a link in a sentence, Mantine's Anchor as a button"],
  'src/app/play/seats/Alliances.tsx': [1, "a link in a sentence, Mantine's Anchor as a button"],
  'src/app/play/table/SpiceBlowCards.tsx': [1, "a link in a sentence, Mantine's Anchor as a button"],
  'src/app/widgets/tabletop/PeekView.tsx': [1, 'a peeked card, dragged along its row'],
  'src/app/widgets/tabletop/TintControls.tsx': [2, "a colour swatch, Mantine's ColorSwatch as a button"],
};

/*
 * A shared button has one owner for how it answers the pointer and shows that it is open or pressed.
 * So the stylesheet of a Play file that draws a shared button may place and size it, and may not style these states for anything.
 * The rules listed are for something in the same stylesheet that is not a shared button.
 */
/* A button element however it is spelled: the tag, Mantine's unstyled one, a polymorphic `component="button"`, or another element given the button role. */
const OWN_BUTTON =
  /<(?:button|UnstyledButton)\b|\bUnstyledButton as\b|component=(?:"button"|\{'button'\})|(?<=\s)role="button"|createElement\(\s*['"]button['"]/g;
const SHARED_BUTTONS = /<(?:ChromeButton|TrackerButton)\b/;
const STATES = /:hover|:active|\[aria-pressed|\[aria-expanded|\[data-open|\[data-hovered/;
const OWN_STATES: Record<string, string> = {
  'src/app/play/compass/Panels.module.css :: .resizeEdge:hover::after, .resizeEdge:active::after, .resizeEdge:focus-visible::after':
    'the resize edge of a Panel, a drag handle',
  'src/app/widgets/treachery-tracker/TrackerParts.module.css :: .kindSlice:hover, .kindSlice:focus-visible':
    'a slice of the deck chart, an SVG segment',
};

function sources(directory: string, extension: string, skip = /$^/): string[] {
  return readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(extension) && !skip.test(entry.name))
    .map((entry) => relative(root, join(entry.parentPath, entry.name)).replaceAll('\\', '/'))
    .toSorted((first, second) => first.localeCompare(second));
}

/* The text before every `{` of a stylesheet, back to the mark before it: a rule's selector or an at-rule's condition. */
function preludes(css: string): string[] {
  const found: string[] = [];
  let start = 0;
  for (const { 0: mark, index } of css.matchAll(/[{};]/g)) {
    if (mark === '{') {
      found.push(css.slice(start, index));
    }
    start = index + 1;
  }
  return found;
}

const read = (file: string) => readFileSync(join(root, file), 'utf8');
/* A source file without its comments, so a button that is only written about is not counted. */
const code = (file: string) =>
  read(file)
    .replaceAll(/\/\*[\s\S]*?\*\//g, '')
    .replaceAll(/^[ \t]*\/\/.*$/gm, '');
const assetsPath = 'scripts/hover-game-assets.json';
const assets = JSON.parse(read(assetsPath)) as { rule: string; asset: string }[];
const print = process.argv.includes('--print-rules');

const files = sources(join(root, 'src'), '.css');
/* An animation's name is global, so the moving ones are gathered from every stylesheet before any hover is read. */
const animations = new Map<string, Set<string>>();
for (const file of files) {
  for (const [name, properties] of movingKeyframes(read(file))) {
    animations.set(name, new Set([...(animations.get(name) ?? []), ...properties]));
  }
}

/* What the list still excuses, counted, so a second rule under a listed selector is not excused by the first. */
const excused = new Map<string, number>();
for (const { rule } of assets) {
  excused.set(rule, (excused.get(rule) ?? 0) + 1);
}

const failures: string[] = [];
const all: string[] = [];
for (const file of files) {
  for (const { line, selector, property, value } of hoverMotions(read(file), animations)) {
    const key = `${file} :: ${selector} :: ${property}: ${value}`;
    all.push(key);
    const left = excused.get(key) ?? 0;
    if (left > 0) {
      excused.set(key, left - 1);
    } else {
      failures.push(`${file}:${line}: ${selector} { ${property}: ${value} }`);
    }
  }
}

if (print) {
  console.log(
    JSON.stringify(
      all.toSorted((first, second) => first.localeCompare(second)),
      null,
      2
    )
  );
  process.exit(0);
}

const problems: string[] = [];
if (failures.length) {
  problems.push(
    `Hover may not move or resize a control. Say it with colour, edge or shadow instead; only the art of a game asset may lift, named in ${assetsPath}:\n${failures.join('\n')}`
  );
}
const stale = [...excused].filter(([, left]) => left > 0).map(([key]) => key);
if (stale.length) {
  problems.push(
    `These rules no longer move on hover as listed. Delete them from ${assetsPath} so they cannot come back:\n${stale.join('\n')}`
  );
}
const unnamed = assets.filter(({ asset }) => !asset?.trim()).map(({ rule }) => rule);
if (unnamed.length) {
  problems.push(`Every rule in ${assetsPath} names the game asset it lifts. Missing for:\n${unnamed.join('\n')}`);
}
const ownStates: string[] = [];
const seenStates = new Set<string>();
for (const directory of PLAY) {
  for (const file of sources(join(root, directory), '.tsx', /\.(stories|test)\./)) {
    const source = code(file);
    if (!SHARED_BUTTONS.test(source)) {
      continue;
    }
    for (const [, sheet] of source.matchAll(/from '(\.[^']*\.module\.css)'/g)) {
      const stylesheet = relative(root, join(root, file, '..', sheet!)).replaceAll('\\', '/');
      if (/\/(?:ChromeButton|TrackerButton)\.module\.css$/.test(stylesheet)) {
        continue;
      }
      const css = read(stylesheet).replaceAll(/\/\*[\s\S]*?\*\//g, '');
      for (const prelude of preludes(css)) {
        const selector = prelude.trim().replaceAll(/\s+/g, ' ');
        const key = `${stylesheet} :: ${selector}`;
        if (STATES.test(selector) && !seenStates.has(key)) {
          seenStates.add(key);
          if (!(key in OWN_STATES)) {
            ownStates.push(key);
          }
        }
      }
    }
  }
}
if (ownStates.length) {
  problems.push(
    `These stylesheets belong to a file that draws a shared button, so they may place it and may not style hover, active, pressed or open: the shared button alone decides how it answers. Found:\n${ownStates.join('\n')}`
  );
}
const staleStates = Object.keys(OWN_STATES).filter((key) => !seenStates.has(key));
if (staleStates.length) {
  problems.push(`These listed state rules are gone. Delete them from OWN_STATES:\n${staleStates.join('\n')}`);
}
const drawn = new Map<string, number>();
for (const directory of PLAY) {
  for (const file of sources(join(root, directory), '.tsx', /\.(stories|test)\./)) {
    const count = [...code(file).matchAll(OWN_BUTTON)].length;
    if (count) {
      drawn.set(file, count);
    }
  }
}
const strays = [...drawn]
  .filter(([file, count]) => count > (OWN_BUTTONS[file]?.[0] ?? 0))
  .map(([file, count]) => `${file}: draws ${count}, may draw ${OWN_BUTTONS[file]?.[0] ?? 0}`);
if (strays.length) {
  problems.push(
    `A button in Play comes from a shared component (ChromeButton for the chrome, the kit's IconAction or Mantine's Button inside a Panel, TrackerButton in the tracker), so like buttons answer alike. These draw a button of their own (a <button>, an UnstyledButton, component="button" or role="button"):\n${strays.join('\n')}`
  );
}
const gone = Object.entries(OWN_BUTTONS)
  .filter(([file, [count]]) => (drawn.get(file) ?? 0) < count)
  .map(([file, [count]]) => `${file}: listed for ${count}, draws ${drawn.get(file) ?? 0}`);
if (gone.length) {
  problems.push(
    `These draw fewer buttons of their own than listed. Lower or delete their entry in OWN_BUTTONS:\n${gone.join('\n')}`
  );
}
if (problems.length) {
  console.error(problems.join('\n\n'));
  process.exit(1);
}
console.log(`No control moves on hover (${assets.length} game asset rules may lift), and Play draws no stray button.`);
