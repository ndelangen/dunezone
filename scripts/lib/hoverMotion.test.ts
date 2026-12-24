import { describe, expect, test } from 'vite-plus/test';

import { hoverMotions, movingKeyframes } from './hoverMotion.ts';

const found = (css: string) => hoverMotions(css).map(({ selector, property }) => `${selector} { ${property} }`);

describe('hoverMotions', () => {
  test('a hover that lifts and grows is found, with its line', () => {
    const css = '.chat {\n  color: red;\n}\n\n.chat:hover {\n  transform: translateY(-3px) scale(1.08);\n}\n';
    expect(hoverMotions(css)).toEqual([
      { line: 6, selector: '.chat:hover', property: 'transform', value: 'translateY(-3px) scale(1.08)' },
    ]);
  });

  test('the individual transform properties, offsets, sizes, spacing and type all count', () => {
    for (const declaration of [
      'translate: 0 -1px',
      'scale: 1.1',
      'rotate: 2deg',
      'top: -2px',
      'inset-inline-start: 1px',
      'width: 3rem',
      'min-height: 3rem',
      'margin-top: -2px',
      'padding: 1px',
      'gap: 1rem',
      'font-weight: 700',
      'font-size: 1.1em',
      'border-width: 2px',
      'border-top-width: 2px',
      'position: relative',
    ]) {
      expect(found(`.a:hover { ${declaration}; }`), declaration).toHaveLength(1);
    }
  });

  test('colour, edge, shadow and opacity are what hover is for', () => {
    expect(
      found(
        '.a:hover { color: red; border-color: blue; box-shadow: 0 0 0 1px red; opacity: 0.8; filter: brightness(1.1); outline: 1px solid; --ring: 1px; text-decoration: underline; }'
      )
    ).toEqual([]);
  });

  test('a hover on an ancestor that moves a descendant is found', () => {
    expect(found('.card:hover .art { transform: translateY(-2px); }')).toEqual(['.card:hover .art { transform }']);
  });

  test('hover inside :is(), :not() and :where() is found, and only the selectors that hover are named', () => {
    expect(found('.a:is(:hover, :focus-visible) { scale: 1.1; }')).toEqual(['.a:is(:hover, :focus-visible) { scale }']);
    expect(found('.a:focus-visible, .a:hover:not(:disabled) { scale: 1.1; }')).toEqual([
      '.a:hover:not(:disabled) { scale }',
    ]);
  });

  test('a transform taken away again where motion is reduced is not movement, however the nothing is spelled', () => {
    const calm = '.a:hover { transform: none !important; scale: 1.0; translate: 0px 0px; rotate: 0deg; }';
    expect(found(`@media (prefers-reduced-motion: reduce) { ${calm} }`)).toEqual([]);
  });

  test('a control that rests moved and comes home under the pointer moves all the same', () => {
    expect(found('.a { transform: translateY(8px); } .a:hover { transform: none; }')).toEqual([
      '.a:hover { transform }',
    ]);
  });

  test('a custom property that reaches geometry through another custom property counts', () => {
    const css = '.a { --offset: var(--lift); transform: translateY(var(--offset, 0px)); } .a:hover { --lift: -3px; }';
    expect(found(css)).toEqual(['.a:hover { --lift }']);
  });

  test('a size or an offset set to nothing under the pointer is still a change', () => {
    expect(found('.a:hover { width: 0; }')).toEqual(['.a:hover { width }']);
    expect(found('.a:hover { margin: 0; }')).toEqual(['.a:hover { margin }']);
    expect(found('.a:hover { line-height: 1; }')).toEqual(['.a:hover { line-height }']);
  });

  test('a border shorthand counts with or without a width, since a width left out is reset', () => {
    expect(found('.a:hover { border: 3px solid red; }')).toEqual(['.a:hover { border }']);
    expect(found('.a:hover { border-top: thick solid; }')).toEqual(['.a:hover { border-top }']);
    expect(found('.a:hover { border: solid red; }')).toEqual(['.a:hover { border }']);
    expect(found('.a:hover { border-color: red; }')).toEqual([]);
  });

  test("a custom property's name keeps its case", () => {
    expect(found('.a { translate: 0 var(--Lift, 0); } .a:hover { --Lift: -3px; }')).toEqual(['.a:hover { --Lift }']);
    expect(found('.a { translate: 0 var(--Lift, 0); } .a:hover { --lift: -3px; }')).toEqual([]);
  });

  test.each([
    '(prefers-reduced-motion: no-preference)',
    '(prefers-reduced-motion: reduce), (min-width: 1px)',
    '(prefers-reduced-motion: reduce) or (min-width: 1px)',
    'not (prefers-reduced-motion: reduce)',
  ])('a transform taken away under a query that lets motion in is still movement: %s', (query) => {
    expect(found(`@media ${query} { .a:hover { transform: none; } }`)).toEqual(['.a:hover { transform }']);
  });

  test('a transform taken away for less motion on a wide screen is no movement', () => {
    const css = '@media (prefers-reduced-motion: reduce) and (min-width: 1px) { .a:hover { transform: none; } }';
    expect(found(css)).toEqual([]);
  });

  test('an animation that only comes to rest still moves what rested elsewhere', () => {
    const css = '@keyframes home { to { transform: none; } } .a:hover { animation: home 1s; }';
    expect(found(css)).toEqual(['.a:hover { animation }']);
  });

  test("a browser's own spelling of a property, and of the pseudo-class, counts", () => {
    expect(found('.a:HOVER { -webkit-transform: scale(1.1); }')).toEqual(['.a:HOVER { -webkit-transform }']);
  });

  test('layout that reflows under the pointer counts', () => {
    for (const declaration of ['display: flex', 'order: 2', 'justify-content: end', 'grid-template-columns: 1fr 2fr']) {
      expect(found(`.a:hover { ${declaration}; }`), declaration).toHaveLength(1);
    }
  });

  test('a custom property set on hover that a geometry property reads is found', () => {
    expect(found('.a { scale: var(--s, 1); } .a:hover { --s: 1.1; }')).toEqual(['.a:hover { --s }']);
    expect(found('.a { box-shadow: var(--ring); } .a:hover { --ring: 0 0 0 1px red; }')).toEqual([]);
  });

  test('a declaration inside an at-rule nested in a hover rule is found', () => {
    expect(found('.a:hover { @media (min-width: 1px) { scale: 1.1; } }')).toEqual(['.a:hover { scale }']);
  });

  test('a nested hover names every parent it stands for', () => {
    expect(found('.a, .b { &:hover { scale: 2; } }')).toEqual(['.a:hover, .b:hover { scale }']);
    expect(found('.a { @media (min-width: 1px) { &:hover { scale: 2; } } }')).toEqual(['.a:hover { scale }']);
  });

  test('an escaped colon is part of a class name, not a hover', () => {
    expect(found('.a\\:hover { scale: 1.1; }')).toEqual([]);
  });

  test('a hover that resumes a paused animation, or names one out of sight, is found', () => {
    expect(found('.a:hover { animation-play-state: running; }')).toEqual(['.a:hover { animation-play-state }']);
    expect(found('.a:hover { animation: var(--which) 1s; }')).toEqual(['.a:hover { animation }']);
  });

  test('a moving animation defined in another stylesheet is found by its name', () => {
    const elsewhere = movingKeyframes('@keyframes swell { 50% { scale: 1.06; } }');
    expect(hoverMotions('.a:hover { animation: 140ms swell; }', elsewhere).map(({ property }) => property)).toEqual([
      'animation',
    ]);
  });

  test('a rule without hover may move as it likes', () => {
    expect(found('.a:active { scale: 0.92; } .a[data-open] { transform: rotate(90deg); }')).toEqual([]);
  });

  test('hover inside an at-rule is found', () => {
    expect(found('@media (hover: hover) {\n  .a:hover {\n    transform: scale(1.1);\n  }\n}')).toEqual([
      '.a:hover { transform }',
    ]);
  });

  test('a nested hover rule is found', () => {
    expect(found('.a {\n  color: red;\n  &:hover {\n    scale: 1.1;\n  }\n}')).toEqual(['.a:hover { scale }']);
  });

  test('a hover that starts an animation whose keyframes move is found; one that only recolours is not', () => {
    const css = `
      @keyframes swell { 50% { scale: 1.06; } }
      @keyframes glow { 50% { border-color: red; } }
      .a:hover { animation: swell 140ms ease; }
      .b:hover { animation-name: glow; }
    `;
    expect(found(css)).toEqual(['.a:hover { animation }']);
  });

  test('the same animation started by something other than hover is left alone', () => {
    expect(found('@keyframes swell { 50% { scale: 1.06; } } .a[data-closing] { animation: swell 140ms; }')).toEqual([]);
  });

  test('braces, semicolons and the word hover inside comments and strings are not structure', () => {
    const css = `
      /* .gone:hover { transform: scale(2); } */
      .a::after { content: ":hover { scale: 2; }"; }
      .b[data-x="}"]:hover { color: red; }
    `;
    expect(found(css)).toEqual([]);
  });

  test('a class that merely contains the word is not a hover', () => {
    expect(found('.hover { scale: 1.1; } .a:hover-ish { scale: 1.1; }')).toEqual([]);
  });
});
