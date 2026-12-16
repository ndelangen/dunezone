import { describe, expect, test } from 'vite-plus/test';

import { isVisualStory, parseShard, pickShard, unionById } from './stories';

const story = (id: string) => ({ id, title: id, name: id, importPath: `./src/${id}.stories.tsx` });

describe('visual review story selection', () => {
  test('captures stories outside testing files and nothing that is not a story', () => {
    expect(isVisualStory({ type: 'story', importPath: './src/app/ui/Button.stories.tsx' })).toBe(true);
    expect(isVisualStory({ type: 'story', importPath: './src/app/ui/Button.testing.stories.tsx' })).toBe(false);
    expect(isVisualStory({ type: 'docs', importPath: './src/app/ui/Button.stories.tsx' })).toBe(false);
  });

  test('compares the union of both builds in one order every shard agrees on', () => {
    const union = unionById([story('b'), story('a')], [story('c'), story('a')]);
    expect(union.map(({ id }) => id)).toEqual(['a', 'b', 'c']);
  });

  test('splits stories round robin so every story lands in exactly one shard', () => {
    const items = ['a', 'b', 'c', 'd', 'e'];
    expect(pickShard(items, 1, 2)).toEqual(['a', 'c', 'e']);
    expect(pickShard(items, 2, 2)).toEqual(['b', 'd']);
    expect([1, 2, 3].flatMap((index) => pickShard(items, index, 3)).sort()).toEqual(items);
    expect(() => pickShard(items, 3, 2)).toThrow('not a valid shard');
  });

  test('reads the shard as index/count', () => {
    expect(parseShard('3/8')).toEqual({ index: 3, count: 8 });
    expect(() => parseShard('3')).toThrow('Expected --shard');
  });
});
