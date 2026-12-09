import { describe, expect, it } from 'vite-plus/test';

import { HOVER_TAG_GAP, hoverTagOffset } from './hoverTagPlacement';

const piece = { left: -20, top: -30, right: 20, bottom: 10 };
const tag = { width: 100, height: 24 };
const view = { width: 800, height: 600 };
const middle = { x: 400, y: 300 };

/* The tag's own rectangle, from the anchor. */
function tagRect(offset: { x: number; y: number }) {
  return {
    left: offset.x - tag.width / 2,
    right: offset.x + tag.width / 2,
    top: offset.y - tag.height / 2,
    bottom: offset.y + tag.height / 2,
  };
}

function overlaps(a: typeof piece, b: typeof piece) {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

describe('hoverTagOffset', () => {
  it('never covers the piece, on any side, anywhere in the view', () => {
    for (const side of ['above', 'below', 'right', 'aboveRight'] as const) {
      for (const anchor of [middle, { x: 5, y: 5 }, { x: 795, y: 595 }, { x: 795, y: 5 }, { x: 5, y: 595 }]) {
        expect(
          overlaps(tagRect(hoverTagOffset(side, piece, anchor, tag, view)), piece),
          `${side} at ${anchor.x},${anchor.y}`
        ).toBe(false);
      }
    }
  });

  it('sits above the piece, centred on it, with a gap', () => {
    const rect = tagRect(hoverTagOffset('above', piece, middle, tag, view));
    expect(rect.bottom).toBe(piece.top - HOVER_TAG_GAP);
    expect((rect.left + rect.right) / 2).toBe(0);
  });

  it('turns below the piece when there is no room above it', () => {
    const rect = tagRect(hoverTagOffset('above', piece, { x: 400, y: 40 }, tag, view));
    expect(rect.top).toBe(piece.bottom + HOVER_TAG_GAP);
  });

  it('slides along its side to stay in view', () => {
    const rect = tagRect(hoverTagOffset('above', piece, { x: 10, y: 300 }, tag, view));
    expect(rect.left + 10).toBeGreaterThanOrEqual(0);
  });

  it('turns left when there is no room on the right', () => {
    const rect = tagRect(hoverTagOffset('right', piece, { x: 760, y: 300 }, tag, view));
    expect(rect.right).toBe(piece.left - HOVER_TAG_GAP);
  });
});
