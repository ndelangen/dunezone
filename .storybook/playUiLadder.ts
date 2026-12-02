/*
 * The large-screen ladders under review in "Pages/Play/Large screens", for stories only.
 * The product ships ladder B in src/app/play/table/play-ui-scale.css; A, C and D, and `today` (no steps), are written here so they can be looked at beside it.
 * When the review is over this file, its global in preview.tsx and the comparison stories go.
 */
import '../src/app/play/table/play-ui-scale.css';

/** A step: the scale, then the window's width and height in CSS pixels from which it applies. */
type Step = readonly [scale: number, width: number, height: number];

const VARIANTS: Record<string, readonly Step[]> = {
  /* No steps at all: the interface as it is today, for comparing against. */
  today: [],
  a: [
    [1.125, 1920, 1080],
    [1.25, 2560, 1400],
    [1.5, 3200, 1800],
    [1.75, 3800, 2100],
  ],
  c: [
    [1.25, 2300, 1300],
    [1.75, 3400, 1900],
  ],
  d: [
    [1.1, 1800, 1000],
    [1.2, 2100, 1150],
    [1.3, 2400, 1350],
    [1.4, 2800, 1550],
    [1.6, 3200, 1800],
    [1.8, 3800, 2100],
  ],
};

/** The toolbar's choices: the product as it is, the product's ladder (B) on a story that mounts no table, and the variants. */
export const PLAY_UI_LADDER_ITEMS = [
  { value: 'off', title: 'Large screens: as the product' },
  { value: 'today', title: 'Large screens: Today (no steps)' },
  { value: 'a', title: 'Large screens: A Gentle' },
  { value: 'b', title: 'Large screens: B Keep proportion' },
  { value: 'c', title: 'Large screens: C Two big steps' },
  { value: 'd', title: 'Large screens: D Fine steps' },
];

/* Written in rem as the product ladder is, so a variant and the product step at the same window. */
function variantRules() {
  return Object.entries(VARIANTS)
    .map(([ladder, steps]) => {
      const root = `html[data-play-ui][data-play-ui-ladder="${ladder}"]`;
      const rules = steps.map(
        ([scale, width, height]) =>
          `@media (width >= ${width / 16}rem) and (height >= ${height / 16}rem) { ${root} { --play-ui-step: ${scale}; } }`
      );
      return [`${root} { --play-ui-step: 1; }`, ...rules].join('\n');
    })
    .join('\n');
}

/* The ladder play-ui-scale.css ships, which needs no rules written here. */
const PRODUCT = 'b';

const STYLE_ID = 'play-ui-ladder-variants';
/* Whether this file put the table's mark on <html>, so it takes off only its own and never a mounted table's. */
let marked = false;
let applied: string | null = null;

/**
 * Applies the `playUiLadder` global before a story renders.
 * Any ladder marks <html> as a mounted table does, so a Panel shown on its own steps too;
 * every ladder but B, the product's, also swaps the product's steps for its own.
 */
export function applyPlayUiLadder(ladder: unknown) {
  const root = document.documentElement;
  const chosen = typeof ladder === 'string' && (ladder === PRODUCT || ladder in VARIANTS) ? ladder : null;
  if (chosen) {
    root.dataset.playUi = '';
    marked = true;
  } else if (marked) {
    delete root.dataset.playUi;
    marked = false;
  }
  if (chosen && chosen !== PRODUCT) {
    if (!document.getElementById(STYLE_ID)) {
      const style = document.createElement('style');
      style.id = STYLE_ID;
      style.textContent = variantRules();
      document.head.append(style);
    }
    root.dataset.playUiLadder = chosen;
  } else {
    delete root.dataset.playUiLadder;
  }
  /* `playUiScale()` reads the stylesheet again on a resize, and a change of ladder is one to it; an unchanged ladder sends none, since menus close on the event. */
  if (chosen !== applied) {
    applied = chosen;
    window.dispatchEvent(new Event('resize'));
  }
}
