import main from '@sb/main';
import { storySort } from '@sb/storySort';
import { describe, expect, test } from 'vite-plus/test';

import { TUTORIAL_CHAPTERS } from './chapters';

/* Storybook reads its sidebar order from the main config's `storySorts`, which takes this one. */
type Order = readonly (string | Order)[];
const under = (order: Order, name: string): Order => {
  const at = order.indexOf(name);
  const list = order[at + 1];
  expect(at, `${name} in the sidebar order`).toBeGreaterThanOrEqual(0);
  expect(Array.isArray(list), `${name} has an order of its own`).toBe(true);
  return list as Order;
};

describe('the tutorial in the Storybook sidebar', () => {
  test('is ordered by the sort the main config hands Storybook', () => {
    expect(main.storySorts).toContain(storySort);
  });

  test('lists the chapters in the order a player meets them', () => {
    const tutorial = under(under(storySort.order, 'Pages'), 'Tutorial');
    expect(tutorial).toEqual(['Landing', ...TUTORIAL_CHAPTERS.map((chapter) => chapter.title), 'Chapter complete']);
  });
});
