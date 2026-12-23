/**
 * Finds the declarations that move or resize something while the pointer is over it.
 *
 * A control that lifts, grows or shifts under the pointer makes its neighbours look as if they moved too, and the click target is no longer where the eye left it.
 * Hover may change colour, edge, shadow, opacity and what is shown;
 * it may not change where anything is or how large it is.
 *
 * Four ways of moving are read.
 * A geometry property set in a rule whose selector carries `:hover`.
 * An animation such a rule starts or resumes, whose keyframes set geometry, in this stylesheet or another.
 * A custom property such a rule sets, which a geometry property in the same stylesheet reads.
 * A declaration inside an at-rule nested in such a rule.
 * A transform that is only taken away again (`transform: none`) is not movement.
 *
 * What it cannot see: a hover a script drives (a pointer handler that sets state), and a custom property read in another stylesheet.
 * The stories that put the real pointer on a control cover those where it matters.
 */

export type HoverMotion = Readonly<{ line: number; selector: string; property: string; value: string }>;

/* Properties that place, size or lay out a box, or the text inside it. */
const GEOMETRY = new Set([
  'all',
  'transform',
  'transform-origin',
  'translate',
  'scale',
  'rotate',
  'zoom',
  'perspective',
  'offset',
  'offset-distance',
  'offset-path',
  'clip-path',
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
  'box-sizing',
  'display',
  'position',
  'float',
  'order',
  'gap',
  'grid-gap',
  'row-gap',
  'column-gap',
  'columns',
  'flex',
  'flex-basis',
  'flex-grow',
  'flex-shrink',
  'flex-direction',
  'flex-wrap',
  'flex-flow',
  'justify-content',
  'justify-self',
  'align-content',
  'align-items',
  'align-self',
  'place-content',
  'place-items',
  'place-self',
  'grid-template',
  'grid-template-columns',
  'grid-template-rows',
  'grid-template-areas',
  'grid-area',
  'grid-column',
  'grid-row',
  'font',
  'font-size',
  'font-weight',
  'font-stretch',
  'font-variation-settings',
  'line-height',
  'letter-spacing',
  'word-spacing',
  'text-indent',
  'text-transform',
  'vertical-align',
  'white-space',
  'content',
  'border-width',
  'background-size',
  'background-position',
  'object-position',
]);

const GEOMETRY_PREFIXES = ['margin', 'padding'];

/* A border side's width (`border-top-width`, `border-inline-width`), which the plain set above cannot list one by one. */
const BORDER_WIDTH = /^border-[a-z-]+-width$/;

/* The border shorthands, which resize the box only when their value carries a width. */
const BORDER_SHORTHAND =
  /^border(?:-(?:top|right|bottom|left|block|inline|block-start|block-end|inline-start|inline-end))?$/;
const CARRIES_WIDTH = /(?:^|\s)(?:\d*\.?\d+[a-z%]*|thin|medium|thick|calc\(|var\()/;

/* A browser's own spelling of a property (`-webkit-transform`) is the property. */
const plain = (property: string) => property.toLowerCase().replace(/^-(?:webkit|moz|ms|o)-/, '');

function movesBox(property: string, value: string): boolean {
  const name = plain(property);
  if (BORDER_SHORTHAND.test(name)) {
    return CARRIES_WIDTH.test(value);
  }
  return (
    GEOMETRY.has(name) ||
    BORDER_WIDTH.test(name) ||
    GEOMETRY_PREFIXES.some((prefix) => name === prefix || name.startsWith(`${prefix}-`))
  );
}

/*
 * The values that take a transform away again, which is how a narrower rule cancels a hover's movement.
 * Only the transform family has such a value: a size or an offset set to zero under the pointer is still a change.
 */
const AT_REST: Readonly<Record<string, readonly string[]>> = {
  transform: ['none'],
  translate: ['none', '0', '0 0', '0 0 0'],
  scale: ['none', '1', '1 1'],
  rotate: ['none', '0', '0deg'],
};

function atRest(property: string, value: string): boolean {
  const normal = value
    .toLowerCase()
    .replace(/\s*!important\s*$/, '')
    .trim()
    .replaceAll(/(?<![\w.])0(?:\.0+)?(?:px|rem|em|%)(?![\w.])/g, '0')
    .replaceAll(/(?<![\w.])1\.0+(?![\w.])/g, '1');
  return AT_REST[plain(property)]?.includes(normal) ?? false;
}

type Declaration = Readonly<{ property: string; value: string; line: number }>;
type Block = Readonly<{ selectors: readonly string[]; declarations: Declaration[]; keyframes: string | null }>;

/* Blanks every match to spaces of the same length, newlines kept, so every offset still names its line. */
function blank(text: string, pattern: RegExp): string {
  return text.replaceAll(pattern, (match) => match.replaceAll(/[^\n]/g, ' '));
}

/* The parts of a list split at the commas that are not inside brackets, so `:is(a, b)` stays whole. */
function listOf(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const character of text) {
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

/* A nested rule's selectors written out in full: `&` stands for each of the parent's, and a selector without one descends from them. */
function nested(parents: readonly string[], prelude: string): string[] {
  return listOf(prelude).flatMap((selector) =>
    parents.map((parent) => (selector.includes('&') ? selector.replaceAll('&', parent) : `${parent} ${selector}`))
  );
}

/*
 * Every style block of a stylesheet with its own declarations, read by walking the braces.
 * A block inside `@keyframes` remembers the animation's name.
 * A nested rule carries its parent's selectors, and an at-rule nested in a rule passes its declarations on under that rule's selectors,
 * so a hover is seen however deep it is written.
 * The project's stylesheets are plain CSS, which this reads whole; it is not a general parser.
 */
function blocks(css: string): Block[] {
  /* Comments go from what is reported; strings go only from what is read as structure, so a brace or a semicolon inside one is never taken for the end of a block. */
  const clean = blank(css, /\/\*[\s\S]*?\*\//g);
  const text = blank(clean, /"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g);
  const found: Block[] = [];
  type Open = { selectors: readonly string[]; declarations: Declaration[]; keyframes: string | null; rule: boolean };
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
    top.declarations.push({
      property: raw.slice(0, colon).trim().toLowerCase(),
      value: raw
        .slice(colon + 1)
        .trim()
        .replaceAll(/\s+/g, ' '),
      line: at + raw.slice(0, lead).split('\n').length - 1,
    });
  };
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (character === '\n') {
      line += 1;
    }
    if (character === '{') {
      const prelude = clean.slice(start, index).trim().replaceAll(/\s+/g, ' ');
      const parent = stack.at(-1);
      const named = /^@(?:-\w+-)?keyframes\s+(\S+)/.exec(prelude);
      const keyframes = named ? named[1]! : (parent?.keyframes ?? null);
      const inRule = Boolean(parent?.rule) && !keyframes;
      if (prelude.startsWith('@')) {
        /* An at-rule inside a rule holds that rule's declarations under a condition. */
        stack.push({ selectors: inRule ? parent!.selectors : [], declarations: [], keyframes, rule: inRule });
      } else {
        stack.push({
          selectors: inRule ? nested(parent!.selectors, prelude) : listOf(prelude),
          declarations: [],
          keyframes,
          rule: true,
        });
      }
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

/** The animations a stylesheet defines whose steps set geometry, by name, with what they set. */
export function movingKeyframes(css: string): Map<string, Set<string>> {
  const moving = new Map<string, Set<string>>();
  for (const block of blocks(css)) {
    if (!block.keyframes) {
      continue;
    }
    for (const { property, value } of block.declarations) {
      if (movesBox(property, value) && !atRest(property, value)) {
        moving.set(block.keyframes, (moving.get(block.keyframes) ?? new Set()).add(property));
      }
    }
  }
  return moving;
}

/* `:hover` as a pseudo-class, in any case, and never the tail of an escaped class name (`.a\:hover`). */
const HOVERS = /(?<!\\):hover(?![\w-])/i;

/**
 * Every hover rule in a stylesheet that moves or resizes something, in source order.
 * `elsewhere` names the moving animations other stylesheets define, since an animation's name is global.
 */
export function hoverMotions(
  css: string,
  elsewhere: ReadonlyMap<string, ReadonlySet<string>> = new Map()
): HoverMotion[] {
  const all = blocks(css);
  const moving = new Map<string, ReadonlySet<string>>([...elsewhere, ...movingKeyframes(css)]);
  /* The custom properties a geometry property reads anywhere in this stylesheet. */
  const feedsGeometry = new Set<string>();
  for (const block of all) {
    for (const { property, value } of block.declarations) {
      if (movesBox(property, value)) {
        for (const read of value.matchAll(/var\(\s*(--[\w-]+)/g)) {
          feedsGeometry.add(read[1]!);
        }
      }
    }
  }
  const findings: HoverMotion[] = [];
  for (const block of all) {
    if (block.keyframes) {
      continue;
    }
    const hovering = block.selectors.filter((selector) => HOVERS.test(selector));
    if (!hovering.length) {
      continue;
    }
    const selector = hovering.join(', ');
    for (const { property, value, line } of block.declarations) {
      const name = plain(property);
      if (name.startsWith('--')) {
        if (feedsGeometry.has(name)) {
          findings.push({ line, selector, property, value: `${value} (read by a geometry property)` });
        }
      } else if (movesBox(property, value)) {
        if (!atRest(property, value)) {
          findings.push({ line, selector, property, value });
        }
      } else if (name === 'animation' || name === 'animation-name') {
        for (const [animation, properties] of moving) {
          if (value.split(/[\s,]+/).includes(animation)) {
            findings.push({ line, selector, property, value: `${animation} (sets ${[...properties].join(', ')})` });
          }
        }
        if (/var\(/.test(value)) {
          findings.push({ line, selector, property, value: `${value} (an animation named out of sight)` });
        }
      } else if (name === 'animation-play-state' && /running/.test(value)) {
        findings.push({ line, selector, property, value });
      }
    }
  }
  return findings.sort((first, second) => first.line - second.line);
}
