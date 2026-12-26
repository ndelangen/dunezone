import { createElement } from 'react';
import { prerender } from 'react-dom/static';
import { expect, test, vi } from 'vite-plus/test';

import { BLOG_POST_BODIES, blogPostBody, preloadBlogPostBody } from './postBodies';
import { findBlogPost } from './posts';

/* The page's byline reaches the Convex client, which needs an address and is never called here. */
vi.hoisted(() => vi.stubEnv('VITE_CONVEX_URL', 'https://test.convex.cloud'));

test('a preloaded post draws its own body', async () => {
  await preloadBlogPostBody('why-dune');
  const { default: body } = await BLOG_POST_BODIES['why-dune']();
  expect(blogPostBody('why-dune')).toBe(body);
});

test('a post that was not preloaded stays one lazy body', () => {
  const lazyBody = blogPostBody('tabletop-simulator');
  expect(lazyBody).not.toBe(BLOG_POST_BODIES['tabletop-simulator']);
  expect(blogPostBody('tabletop-simulator')).toBe(lazyBody);
});

test('a post whose chunk failed to load tries again on the next visit', async () => {
  const slug = 'all-in-one-dune-board-game-webapp';
  const load = BLOG_POST_BODIES[slug];
  BLOG_POST_BODIES[slug] = () => Promise.reject(new Error('offline'));
  try {
    const failed = blogPostBody(slug);
    await expect(prerender(createElement(failed), { onError: () => {} })).rejects.toThrow('offline');
    expect(blogPostBody(slug)).not.toBe(failed);
  } finally {
    BLOG_POST_BODIES[slug] = load;
  }
});

test('the page head loads the body, so a printed article hydrates without suspending', async () => {
  const slug = 'building-a-dune-sandbox';
  const { Route } = await import('./$postSlug/index');
  const loaderData = { meta: findBlogPost(slug)!, image: null, author: { name: 'Author' }, unlisted: false };
  await Route.options.head!({ loaderData, match: { status: 'success' } } as never);
  const { default: body } = await BLOG_POST_BODIES[slug]();
  expect(blogPostBody(slug)).toBe(body);
});
