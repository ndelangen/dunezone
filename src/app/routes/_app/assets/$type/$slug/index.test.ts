import type * as TanStackRouter from '@tanstack/react-router';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  HeadContent,
  Outlet,
  Scripts,
} from '@tanstack/react-router';
import { createRequestHandler, defaultRenderHandler } from '@tanstack/react-router/ssr/server';
import { parseHTML } from 'linkedom';
import { createElement } from 'react';
import { expect, test, vi } from 'vite-plus/test';

vi.mock('@tanstack/react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof TanStackRouter>();
  return { ...actual, createFileRoute: () => (options: unknown) => ({ options }) };
});
vi.mock('@app/db/core', () => ({ convex: {} }));

import { Route } from './index';

type HeadResult = { meta?: { property?: string; content?: string }[] };
const head = (Route as unknown as { options: { head: (context: unknown) => HeadResult } }).options.head;

test('board HTML exposes the circular map in its social metadata', async () => {
  const root = createRootRoute({
    component: () =>
      createElement(
        'html',
        null,
        createElement('head', null, createElement(HeadContent)),
        createElement('body', null, createElement(Outlet), createElement(Scripts))
      ),
  });
  const detail = createRoute({
    getParentRoute: () => root,
    path: '/assets/$type/$slug',
    head: head as never,
    loader: () => ({
      asset: {
        name: 'Arrakis with Palace',
        slug: 'arrakis-with-palace',
        data: {},
        previewHref: '/published/boards/abcdefghijklmnop/board.jpg',
      },
    }),
    component: () => null,
  });
  const response = await createRequestHandler({
    createRouter: () =>
      createRouter({
        isServer: true,
        routeTree: root.addChildren([detail]),
        history: createMemoryHistory({ initialEntries: ['/assets/board/arrakis-with-palace'] }),
      }),
    request: new Request('https://dune.zone/assets/board/arrakis-with-palace'),
  })(defaultRenderHandler);
  expect(response.status).toBe(200);
  const { document } = parseHTML(await response.text());
  const image = document.querySelector('meta[property="og:image"]')?.getAttribute('content');
  expect(image).toBeTruthy();
  const url = new URL(image!);
  expect(url.searchParams.get('shape')).toBe('round');
  expect(url.searchParams.get('art')).toBe('/published/boards/abcdefghijklmnop/board.jpg');
});

test('card metadata distinguishes the deck and preserves the canonical address', () => {
  const result = head({
    params: { type: 'card-treachery', slug: 'lasgun-2' },
    loaderData: {
      asset: { name: 'Lasgun', slug: 'lasgun-2', data: { text: 'Use the weapon slot.' } },
      context: {
        variants: [
          { slug: 'lasgun-2', deck: 'GF9 Second Edition Treachery Deck', text: 'Use the weapon slot.' },
          { slug: 'lasgun', deck: 'Dreamrules Treachery Deck', text: 'Play a weapon.' },
        ],
      },
    },
  });
  expect(result.meta).toContainEqual({ title: 'Lasgun · GF9 Second Edition · Treachery card · Dune Zone' });
  expect(result).toMatchObject({
    links: [{ rel: 'canonical', href: 'https://dune.zone/assets/card-treachery/lasgun-2' }],
  });
});

test('cards with the same deck name carry their own printed labels', () => {
  const variants = [
    { slug: 'nexus', deck: 'Dreamrules Nexus Deck', text: '1' },
    { slug: 'nexus-1', deck: 'Dreamrules Nexus Deck', text: '2' },
  ];
  const cards = variants.map(({ slug }) =>
    head({
      params: { type: 'card-custom', slug },
      loaderData: { asset: { name: 'Nexus', slug, data: {} }, context: { variants } },
    })
  );
  expect(cards[0]?.meta).toContainEqual({ title: 'Nexus · Dreamrules Nexus Deck · 1 · Custom card · Dune Zone' });
  expect(cards[1]?.meta).toContainEqual({ title: 'Nexus · Dreamrules Nexus Deck · 2 · Custom card · Dune Zone' });
});

test('card titles keep deck names in full when shortening would merge two variants', () => {
  const variants = [
    { slug: 'lasgun', deck: 'Classic', text: '' },
    { slug: 'lasgun-1', deck: 'Classic Treachery Deck', text: '' },
  ];
  const cards = variants.map(({ slug }) =>
    head({
      params: { type: 'card-treachery', slug },
      loaderData: { asset: { name: 'Lasgun', slug, data: {} }, context: { variants } },
    })
  );
  expect(cards[0]?.meta).toContainEqual({ title: 'Lasgun · Classic · Treachery card · Dune Zone' });
  expect(cards[1]?.meta).toContainEqual({ title: 'Lasgun · Classic Treachery Deck · Treachery card · Dune Zone' });
});

test('the plain Treachery Deck identifies the rulesets that actually use its card', () => {
  const result = head({
    params: { type: 'card-treachery', slug: 'lasgun-1' },
    loaderData: {
      asset: { name: 'Lasgun', slug: 'lasgun-1', data: {} },
      context: {
        variants: [
          { slug: 'lasgun-1', deck: 'Treachery Deck', text: '' },
          { slug: 'lasgun', deck: 'Dreamrules Treachery Deck', text: '' },
        ],
        rulesets: [
          { slug: 'gf9', name: 'GF9' },
          { slug: 'kiss', name: 'KISS' },
        ],
      },
    },
  });
  expect(result.meta).toContainEqual({ title: 'Lasgun · GF9 and KISS · Treachery card · Dune Zone' });
});
