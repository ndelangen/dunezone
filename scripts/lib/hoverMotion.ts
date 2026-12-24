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
 * A custom property such a rule sets, which a geometry property in the same stylesheet reads, directly or through other custom properties.
 * A declaration inside an at-rule nested in such a rule.
 * A transform that is only taken away again (`transform: none`) is not movement where the visitor asked for less motion, which is where a stylesheet cancels a lift;
 * anywhere else it is, since a control that rests moved and comes home under the pointer moves all the same.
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

/* Margin and padding, with every side and logical spelling of them. */
const SPACING = /^(?:margin|padding)(?:-|$)/;

/* A border side's width (`border-top-width`, `border-inline-width`), which the plain set above cannot list one by one. */
const BORDER_WIDTH = /^border-[a-z-]+-width$/;

/* The border shorthands, which set the width whether or not they name one: a width left out goes back to `medium`. */
const BORDER_SHORTHAND =
  /^border(?:-(?:top|right|bottom|left|block|inline|block-start|block-end|inline-start|inline-end))?$/;

type Declaration = Readonly<{ property: string; value: string; line: number }>;
type Block = Readonly<{
  selectors: readonly string[];
  declarations: Declaration[];
  keyframes: string | null;
  /* Inside `@media (prefers-reduced-motion …)`, where a rule takes motion away rather than adding it. */
  calm: boolean;
}>;

/* A property's name as CSS compares it: a custom property keeps its case, any other is written small. */
const cased = (property: string) => (property.startsWith('--') ? property : property.toLowerCase());

/* The property a declaration sets: a browser's own spelling of one (`-webkit-transform`) is that property. */
const nameOf = ({ property }: Declaration) => cased(property).replace(/^-(?:webkit|moz|ms|o)-/, '');

function movesBox(declared: Declaration): boolean {
  const name = nameOf(declared);
  return GEOMETRY.has(name) || BORDER_WIDTH.test(name) || BORDER_SHORTHAND.test(name) || SPACING.test(name);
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

function atRest(declared: Declaration): boolean {
  const normal = declared.value
    .toLowerCase()
    .trim()
    .replace(/!important$/, '')
    .trim()
    .replaceAll(/(?<![\w.])0(?:\.0+)?(?:px|rem|em|%)(?![\w.])/g, '0')
    .replaceAll(/(?<![\w.])1\.0+(?![\w.])/g, '1');
  return AT_REST[nameOf(declared)]?.includes(normal) ?? false;
}

/* Blanks every match to spaces of the same length, newlines kept, so every offset still names its line. */
function blank(text: string, pattern: RegExp): string {
  return text.replaceAll(pattern, (match) => match.replaceAll(/[^\n]/g, ' '));
}

const DEPTH: Readonly<Record<string, number>> = { '(': 1, '[': 1, ')': -1, ']': -1 };

/* The parts of a list split at the commas that are not inside brackets, so `:is(a, b)` stays whole. */
function listOf(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const character of text) {
    depth += DEPTH[character] ?? 0;
    const splits = character === ',' && depth === 0;
    if (splits) {
      parts.push(current.trim());
    }
    current = splits ? '' : current + character;
  }
  return [...parts, current.trim()].filter(Boolean);
}

/* A nested rule's selectors written out in full: `&` stands for each of the parent's, and a selector without one descends from them. */
function nested(parents: readonly string[], prelude: string): string[] {
  return listOf(prelude).flatMap((selector) =>
    parents.map((parent) => (selector.includes('&') ? selector.replaceAll('&', parent) : `${parent} ${selector}`))
  );
}

/* A block still being read, and whether it is a style rule (or an at-rule standing in one) rather than a bare at-rule. */
type Open = Block & { rule: boolean };

/* One declaration from its source text, or nothing where the text between two marks is not one. */
function declaration({ raw, line }: Readonly<{ raw: string; line: number }>): Declaration | null {
  const colon = raw.indexOf(':');
  if (colon < 0) {
    return null;
  }
  const lead = raw.length - raw.trimStart().length;
  return {
    property: cased(raw.slice(0, colon).trim()),
    value: raw
      .slice(colon + 1)
      .trim()
      .replaceAll(/\s+/g, ' '),
    line: line + raw.slice(0, lead).split('\n').length - 1,
  };
}

const KEYFRAMES = /^@(?:-\w+-)?keyframes\s+(\S+)/;
/*
 * Only a query that holds for nobody but a visitor who asked for less motion:
 * `no-preference` names the same feature and means the opposite, and a list, an `or` or a `not` lets other visitors in.
 */
const REDUCED_MOTION = /^@media[^{]*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/i;
const WIDENS = /,|\bor\b|\bnot\b/i;
const calms = (prelude: string) => REDUCED_MOTION.test(prelude) && !WIDENS.test(prelude);

/* What the top of a stylesheet stands in: no rule, no animation, motion as asked for. */
const ROOT: Open = { selectors: [], declarations: [], keyframes: null, calm: false, rule: false };

/* The block a `{` opens, from the text before it and the block it stands in. */
function opened(prelude: string, parent: Open): Open {
  const keyframes = KEYFRAMES.exec(prelude)?.[1] ?? parent.keyframes;
  const inRule = parent.rule && !keyframes;
  const fresh = { declarations: [], keyframes, calm: parent.calm || calms(prelude) };
  if (prelude.startsWith('@')) {
    /* An at-rule inside a rule holds that rule's declarations under a condition. */
    return { ...fresh, selectors: inRule ? parent.selectors : [], rule: inRule };
  }
  return { ...fresh, selectors: inRule ? nested(parent.selectors, prelude) : listOf(prelude), rule: true };
}

/* The marks that give a stylesheet its structure, each with the line it is on. */
function* marks(text: string): Generator<{ mark: string; index: number; line: number }> {
  let line = 1;
  for (let index = 0; index < text.length; index += 1) {
    const mark = text[index]!;
    if (mark === '\n') {
      line += 1;
    } else if ('{};'.includes(mark)) {
      yield { mark, index, line };
    }
  }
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
  const stack: Open[] = [];
  let start = 0;
  let startLine = 1;
  for (const { mark, index, line } of marks(text)) {
    const before = clean.slice(start, index);
    if (mark === '{') {
      stack.push(opened(before.trim().replaceAll(/\s+/g, ' '), stack.at(-1) ?? ROOT));
    } else {
      const declared = declaration({ raw: before, line: startLine });
      if (declared) {
        stack.at(-1)?.declarations.push(declared);
      }
    }
    const closed = mark === '}' ? stack.pop() : undefined;
    if (closed?.rule) {
      found.push(closed);
    }
    start = index + 1;
    startLine = line;
  }
  return found;
}

/** The animations a stylesheet defines whose steps set geometry, by name, with what they set. */
export function movingKeyframes(css: string): Map<string, Set<string>> {
  const moving = new Map<string, Set<string>>();
  for (const { keyframes, declarations } of blocks(css)) {
    /* A step that comes to rest still moves whatever rested elsewhere, so every geometry step counts. */
    const moves = keyframes ? declarations.filter(movesBox) : [];
    for (const { property } of moves) {
      moving.set(keyframes!, (moving.get(keyframes!) ?? new Set()).add(property));
    }
  }
  return moving;
}

/* `:hover` as a pseudo-class, in any case, and never the tail of an escaped class name (`.a\:hover`). */
const HOVERS = /(?<!\\):hover(?![\w-])/i;

const reads = ({ value }: Declaration) => [...value.matchAll(/var\(\s*(--[\w-]+)/g)].map((read) => read[1]!);

/*
 * The custom properties a geometry property reads anywhere in a stylesheet, directly or through another custom property:
 * `--offset: var(--lift)` read by a transform makes `--lift` one of them.
 */
function geometryFeeds(all: readonly Block[]): Set<string> {
  const declarations = all.flatMap((block) => block.declarations);
  const feeds = new Set(declarations.filter(movesBox).flatMap(reads));
  for (let grown = true; grown;) {
    const before = feeds.size;
    for (const declared of declarations.filter(({ property }) => feeds.has(property))) {
      reads(declared).forEach((name) => feeds.add(name));
    }
    grown = feeds.size > before;
  }
  return feeds;
}

/* What a stylesheet's hover rules are judged against. */
type Context = Readonly<{ feeds: ReadonlySet<string>; moving: ReadonlyMap<string, ReadonlySet<string>> }>;

/* The moving animations a hover's `animation` names, and an animation named through a custom property, which cannot be followed. */
function animationMotions({ value }: Declaration, { moving }: Context): string[] {
  const names = new Set(value.split(/[\s,]+/));
  const started = [...moving]
    .filter(([animation]) => names.has(animation))
    .map(([animation, properties]) => `${animation} (sets ${[...properties].join(', ')})`);
  return /var\(/.test(value) ? [...started, `${value} (an animation named out of sight)`] : started;
}

/* A custom property set under the pointer moves something when a geometry property reads it. */
function customMotions(declared: Declaration, { feeds }: Context): string[] {
  return feeds.has(nameOf(declared)) ? [`${declared.value} (read by a geometry property)`] : [];
}

/* Coming to rest is no movement only where motion is being taken away; elsewhere the resting place is the one that moved. */
function boxMotions(declared: Declaration, block: Block): string[] {
  return block.calm && atRest(declared) ? [] : [declared.value];
}

/* A paused animation set running again under the pointer. */
function resumeMotions(declared: Declaration): string[] {
  return /running/.test(declared.value) ? [declared.value] : [];
}

/* The properties that start or resume an animation, each with how it is read. */
const ANIMATES = new Map<string, (declared: Declaration, context: Context) => string[]>([
  ['animation', animationMotions],
  ['animation-name', animationMotions],
  ['animation-play-state', resumeMotions],
]);

/* How one declaration in a hover rule moves something, as the values to report; none where it does not. */
function motionsOf(declared: Declaration, block: Block, context: Context): string[] {
  const name = nameOf(declared);
  if (name.startsWith('--')) {
    return customMotions(declared, context);
  }
  if (movesBox(declared)) {
    return boxMotions(declared, block);
  }
  return ANIMATES.get(name)?.(declared, context) ?? [];
}

/* The hover rules of one block that move or resize something. */
function blockMotions(block: Block, context: Context): HoverMotion[] {
  const hovering = block.keyframes ? [] : block.selectors.filter((selector) => HOVERS.test(selector));
  if (!hovering.length) {
    return [];
  }
  const selector = hovering.join(', ');
  return block.declarations.flatMap((declared) =>
    motionsOf(declared, block, context).map((value) => ({
      line: declared.line,
      selector,
      property: declared.property,
      value,
    }))
  );
}

/**
 * Every hover rule in a stylesheet that moves or resizes something, in source order.
 * `elsewhere` names the moving animations other stylesheets define, since an animation's name is global.
 */
export function hoverMotions(
  css: string,
  elsewhere: ReadonlyMap<string, ReadonlySet<string>> = new Map()
): HoverMotion[] {
  const all = blocks(css);
  const context: Context = {
    feeds: geometryFeeds(all),
    moving: new Map<string, ReadonlySet<string>>([...elsewhere, ...movingKeyframes(css)]),
  };
  return all.flatMap((block) => blockMotions(block, context)).sort((first, second) => first.line - second.line);
}
