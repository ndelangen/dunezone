import { MantineProvider } from '@mantine/core';
import { TABLETOP_SIMULATOR_GUIDE, TUTORIAL_PAGES } from '@shared/recordlessPublicPages';
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  HeadContent,
  Outlet,
  Scripts,
} from '@tanstack/react-router';
import { createRequestHandler, defaultRenderHandler } from '@tanstack/react-router/ssr/server';
import { parseHTML } from 'linkedom';
import type { ReactNode } from 'react';
import { expect, test, vi } from 'vite-plus/test';

import { Route } from './$chapter.route';
import { CHAPTER_SCRIPTS } from './chapterScripts/scripts';

/* No player, board or client is available when a visitor asks for the lesson alone. */
vi.mock('@db/profiles', () => ({ useCurrentProfile: () => ({ data: undefined }) }));
vi.mock('@db/arrakis', () => ({
  ArrakisBoardSeedProvider: ({ children }: { children: ReactNode }) => children,
  loadArrakisBoard: () => undefined,
  useArrakisBoard: () => undefined,
}));

const root = createRootRoute({
  component: () => (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <MantineProvider>
          <Outlet />
        </MantineProvider>
        <Scripts />
      </body>
    </html>
  ),
});
const routeTree = root.addChildren([Route.update({ path: '/tutorial/$chapter', getParentRoute: () => root } as never)]);
const chapters = TUTORIAL_PAGES.filter((page) => page.startsWith('/tutorial/') && page !== TABLETOP_SIMULATOR_GUIDE);

test.each(chapters)('%s serves instructions, an example and chapter links without JavaScript', async (path) => {
  const response = await createRequestHandler({
    createRouter: () =>
      createRouter({ routeTree, isServer: true, history: createMemoryHistory({ initialEntries: [path] }) }),
    request: new Request('https://dune.zone' + path),
  })(defaultRenderHandler);
  expect(response.status).toBe(200);
  const { document } = parseHTML(await response.text());
  const main = document.querySelector('main')!;
  const script = CHAPTER_SCRIPTS[path.slice('/tutorial/'.length)]!;
  expect(main.querySelectorAll('ol li').length).toBeGreaterThan(1);
  expect(main.textContent).toContain(script.example.replaceAll(/[{}]/g, ''));
  expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://dune.zone' + path);
  const links = [...main.querySelectorAll('a[href]')].map((link) => link.getAttribute('href')!);
  expect(links).toContain('/tutorial');
  const i = chapters.indexOf(path);
  for (const adjacent of [chapters[i - 1], chapters[i + 1]]) {
    if (adjacent) {
      expect(links).toContain(adjacent);
    }
  }
  expect(links.some((link) => link.includes('$'))).toBe(false);
  if (path === '/tutorial/battle') {
    expect(main.textContent).toContain('7 to 5');
    expect(main.textContent).toContain('Left won');
  }
  if (path === '/tutorial/battle' || path === '/tutorial/bidding') {
    expect(links).toContain('/rulesets/gf9/rulebooks/dune-core-rules');
    expect(links).toContain(path === '/tutorial/battle' ? '/tools/battle-wheel' : '/tools/bidding');
  }
});
