import { expect, test } from 'vite-plus/test';

import { CHAPTER_NOTES } from './notes';
import { CHAPTER_SCRIPTS } from './scripts';

test('every practice chapter has the same steps and example as its written lesson', () => {
  const chapters = Object.values(CHAPTER_SCRIPTS).map(({ slug, learned, example }) => [
    slug,
    { slug, learned, example },
  ]);
  expect(CHAPTER_NOTES).toEqual(Object.fromEntries(chapters));
});
