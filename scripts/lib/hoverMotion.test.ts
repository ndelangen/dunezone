import { describe, expect, test } from 'vite-plus/test';

import { hoverMotions } from './hoverMotion.ts';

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

  test('a rule that takes the movement away again is not movement', () => {
    expect(found('.a:hover { transform: none; scale: 1; translate: 0 0; margin: 0; }')).toEqual([]);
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
