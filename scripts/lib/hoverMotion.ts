/**
 * Finds the declarations that move or resize something while the pointer is over it.
 *
 * A control that lifts, grows or shifts under the pointer makes its neighbours look as if they moved too, and the click target is no longer where the eye left it.
 * Hover may change colour, edge, shadow, opacity and what is shown;
 * it may not change where anything is or how large it is.
 *
 * Two ways of moving are read.
 * One is a geometry property set in a rule whose selector carries `:hover`.
 * The other is an animation started by such a rule whose keyframes set geometry.
 * Neither counts when the value only takes the movement away again (`transform: none`).
 */

export type HoverMotion = Readonly<{ line: number; selector: string; property: string; value: string }>;

/* Properties that place or size a box, or the text inside it. */
const GEOMETRY = new Set([
  'transform',
  'translate',
  'scale',
  'rotate',
  'zoom',
  'offset',
  'offset-distance',
  'top',
  'right',
  'bottom',
  'left',
  'inset',
  'inset-block',
  'inset-inline',
  'inset-block-start',
  'inset-block-end',
  'inset-inline-start',
  'inset-inline-end',
  'width',
  'height',
  'min-width',
  'min-height',
  'max-width',
  'max-height',
  'inline-size',
  'block-size',
  'min-inline-size',
  'min-block-size',
  'max-inline-size',
  'max-block-size',
  'aspect-ratio',
  'gap',
  'row-gap',
  'column-gap',
  'flex',
  'flex-basis',
  'flex-grow',
  'flex-shrink',
  'font',
  'font-size',
  'font-weight',
  'font-stretch',
  'line-height',
  'letter-spacing',
  'word-spacing',
  'border-width',
  'position',
]);

const GEOMETRY_PREFIXES = ['margin', 'padding'];

/* A border side's width (`border-top-width`, `border-inline-width`), which the plain set above cannot list one by one. */
const BORDER_WIDTH = /^border-[a-z-]+-width$/;

function movesBox(property: string): boolean {
  const name = property.toLowerCase();
  return (
    GEOMETRY.has(name) ||
    BORDER_WIDTH.test(name) ||
    GEOMETRY_PREFIXES.some((prefix) => name === prefix || name.startsWith(`${prefix}-`))
  );
}

/* Values that put a box back where it rests, which is how a narrower rule takes a hover's movement away. */
const AT_REST = new Set(['none', 'initial', 'unset', 'revert', 'revert-layer', '0', '0 0', '1']);

function atRest(value: string): boolean {
  return AT_REST.has(value.trim().toLowerCase());
}

type Declaration = Readonly<{ property: string; value: string; line: number }>;
type Block = Readonly<{ prelude: string; line: number; declarations: Declaration[]; keyframes: string | null }>;

/* Blanks every match to spaces of the same length, newlines kept, so every offset still names its line. */
function blank(text: string, pattern: RegExp): string {
  return text.replaceAll(pattern, (match) => match.replaceAll(/[^\n]/g, ' '));
}

/*
 * Every style block of a stylesheet with its own declarations, read by walking the braces.
 * A block inside `@keyframes` remembers the animation's name; a nested rule's selector is joined to its parent's, so `&:hover` inside a rule is still seen as a hover.
 * The project's stylesheets are plain CSS, which this reads whole; it is not a general parser.
 */
function blocks(css: string): Block[] {
  /* Comments go from what is reported; strings go only from what is read as structure, so a brace or a semicolon inside one is never taken for the end of a block. */
  const clean = blank(css, /\/\*[\s\S]*?\*\//g);
  const text = blank(clean, /"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g);
  const found: Block[] = [];
  type Open = { prelude: string; line: number; declarations: Declaration[]; keyframes: string | null; rule: boolean };
  const stack: Open[] = [];
  let start = 0;
  let line = 1;
  let startLine = 1;
  const declare = (raw: string, at: number) => {
    const colon = raw.indexOf(':');
    const top = stack.at(-1);
    if (colon < 0 || !top) {
      return;
    }
    const lead = raw.length - raw.trimStart().length;
    const lines = raw.slice(0, lead).split('\n').length - 1;
    top.declarations.push({
      property: raw.slice(0, colon).trim().toLowerCase(),
      value: raw
        .slice(colon + 1)
        .trim()
        .replaceAll(/\s+/g, ' '),
      line: at + lines,
    });
  };
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === '\n') {
      line += 1;
    }
    if (character === '{') {
      const raw = clean.slice(start, index);
      const prelude = raw.trim().replaceAll(/\s+/g, ' ');
      const parent = stack.at(-1);
      const named = /^@(?:-\w+-)?keyframes\s+(\S+)/.exec(prelude);
      const atRule = prelude.startsWith('@');
      const selector =
        !atRule && parent?.rule && !parent.keyframes ? `${parent.prelude} ${prelude}`.replaceAll(' &', '') : prelude;
      stack.push({
        prelude: selector,
        line: startLine + raw.slice(0, raw.length - raw.trimStart().length).split('\n').length - 1,
        declarations: [],
        keyframes: named ? named[1] : (parent?.keyframes ?? null),
        rule: !atRule,
      });
      start = index + 1;
      startLine = line;
    } else if (character === ';') {
      declare(clean.slice(start, index), startLine);
      start = index + 1;
      startLine = line;
    } else if (character === '}') {
      declare(clean.slice(start, index), startLine);
      const closed = stack.pop();
      if (closed?.rule) {
        found.push(closed);
      }
      start = index + 1;
      startLine = line;
    }
  }
  return found;
}

/* The selectors of a rule, split at the commas that are not inside brackets, so `:is(a, b)` stays whole. */
function selectorsOf(prelude: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const character of prelude) {
    if (character === '(' || character === '[') {
      depth += 1;
    } else if (character === ')' || character === ']') {
      depth -= 1;
    }
    if (character === ',' && depth === 0) {
      parts.push(current.trim());
      current = '';
    } else {
      current += character;
    }
  }
  return [...parts, current.trim()].filter(Boolean);
}

/** Every hover rule in a stylesheet that moves or resizes something, in source order. */
export function hoverMotions(css: string): HoverMotion[] {
  const all = blocks(css);
  /* The animations whose steps set geometry, by name, with what they set. */
  const moving = new Map<string, Set<string>>();
  for (const block of all) {
    if (!block.keyframes) {
      continue;
    }
    for (const { property, value } of block.declarations) {
      if (movesBox(property) && !atRest(value)) {
        moving.set(block.keyframes, (moving.get(block.keyframes) ?? new Set()).add(property));
      }
    }
  }
  const findings: HoverMotion[] = [];
  for (const block of all) {
    if (block.keyframes) {
      continue;
    }
    const hovering = selectorsOf(block.prelude).filter((selector) => /:hover(?![\w-])/.test(selector));
    if (!hovering.length) {
      continue;
    }
    const selector = hovering.join(', ');
    for (const { property, value, line } of block.declarations) {
      if (movesBox(property) && !atRest(value)) {
        findings.push({ line, selector, property, value });
      } else if (property === 'animation' || property === 'animation-name') {
        for (const [name, properties] of moving) {
          if (value.split(/[\s,]+/).includes(name)) {
            findings.push({ line, selector, property, value: `${name} (sets ${[...properties].join(', ')})` });
          }
        }
      }
    }
  }
  return findings.sort((first, second) => first.line - second.line);
}
