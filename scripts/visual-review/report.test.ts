import { describe, expect, test } from 'vite-plus/test';

import { renderReport } from './report';
import type { ShardSummary, StoryResult } from './types';

const result = (id: string, changedPixels: number, title = 'Pages/Thing'): StoryResult => ({
  id,
  title,
  name: id,
  importPath: `./src/${id}.stories.tsx`,
  status: 'changed',
  changedPixels,
  images: { before: `${id}/before.jpg`, after: `${id}/after.jpg` },
});

const shard = (index: number, results: StoryResult[]): ShardSummary => ({
  index,
  count: 3,
  compared: 10,
  unchanged: 10 - results.length,
  skipped: 0,
  results,
});

const images = new Map([
  ['small/before.jpg', 'data:image/jpeg;base64,AAAA'],
  ['small/after.jpg', 'data:image/jpeg;base64,BBBB'],
  ['large/before.jpg', 'data:image/jpeg;base64,CCCC'],
  ['large/after.jpg', 'data:image/jpeg;base64,DDDD'],
]);

describe('visual review report', () => {
  test('embeds each image once, largest change first, and names missing shards', () => {
    const { html, markdown } = renderReport({
      shards: [shard(1, [result('small', 50)]), shard(2, [result('large', 5000)])],
      images,
      imageBudget: 1_000_000,
    });
    expect(html.split('data:image/jpeg;base64,DDDD')).toHaveLength(2);
    expect(html.indexOf('large/')).toBe(-1);
    expect(html.indexOf('DDDD')).toBeLessThan(html.indexOf('BBBB'));
    expect(html).toContain('Capture shard 3 of 3 did not finish');
    expect(markdown).toContain('2 changed; 18 of 20 stories unchanged.');
  });

  test('lists stories past the image budget without their images', () => {
    const { html } = renderReport({
      shards: [shard(1, [result('small', 50), result('large', 5000)])],
      images,
      imageBudget: 60,
    });
    expect(html).toContain('DDDD');
    expect(html).not.toContain('BBBB');
    expect(html).toContain('1 story is listed without images');
  });

  test('escapes story titles', () => {
    const { html } = renderReport({
      shards: [shard(1, [result('x', 50, '<img src=x onerror=alert(1)>')])],
      images: new Map(),
      imageBudget: 0,
    });
    expect(html).not.toContain('<img src=x');
  });
});
