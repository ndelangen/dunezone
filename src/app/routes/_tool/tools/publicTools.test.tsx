import { MantineProvider } from '@mantine/core';
import { TOOL_PAGES, TUTORIAL_PAGES } from '@shared/recordlessPublicPages';
import { createMemoryHistory, createRootRoute, createRouter, Outlet, Scripts } from '@tanstack/react-router';
import { createRequestHandler, defaultRenderHandler } from '@tanstack/react-router/ssr/server';
import { parseHTML } from 'linkedom';
import { expect, test, vi } from 'vite-plus/test';

import { Route as tracker } from './atreides-treachery-tracker';
import { Route as wheel } from './battle-wheel/route';
import { Route as bidding } from './bidding/route';
import { Route as locket } from './prediction-locket/route';
import { Route as spice } from './spice-deck/route';

vi.mock('@app/db/core', () => ({ convex: {} }));

/* Mount the tool routes without the app's account checks or any stored game. */
const root = createRootRoute({
  component: () => (
    <html lang="en">
      <head />
      <body>
        <MantineProvider>
          <Outlet />
        </MantineProvider>
        <Scripts />
      </body>
    </html>
  ),
});

const pages = {
  '/tools/atreides-treachery-tracker': { route: tracker, lesson: 'bidding', example: 'Shield' },
  '/tools/battle-wheel': { route: wheel, lesson: 'battle', example: 'total to 8' },
  '/tools/bidding': { route: bidding, lesson: 'bidding', example: '3 spice' },
  '/tools/prediction-locket': { route: locket, lesson: 'setup', example: 'turn 6' },
  '/tools/spice-deck': { route: spice, lesson: 'what-goes-where', example: 'Broken Land' },
};
const routeTree = root.addChildren(
  Object.entries(pages).map(([path, { route }]) => route.update({ path, getParentRoute: () => root } as never))
);

test('the public tools all have a page to check before JavaScript runs', () => {
  expect(Object.keys(pages).sort()).toEqual(TOOL_PAGES.toSorted());
});

test.each(Object.entries(pages))(
  '%s offers an example, a lesson and the rules before JavaScript runs',
  async (path, { lesson, example }) => {
    const response = await createRequestHandler({
      createRouter: () =>
        createRouter({ routeTree, isServer: true, history: createMemoryHistory({ initialEntries: [path] }) }),
      request: new Request('https://dune.zone' + path),
    })(defaultRenderHandler);
    expect(response.status).toBe(200);
    const { document } = parseHTML(await response.text());
    const main = document.querySelector('main')!;
    expect(main.textContent).toContain(example);
    const links = [...main.querySelectorAll('a[href]')].map((link) => link.getAttribute('href')!);
    expect(links).toContain('/tutorial/' + lesson);
    expect(TUTORIAL_PAGES).toContain('/tutorial/' + lesson);
    expect(links).toContain('/rulesets/gf9/rulebooks/dune-core-rules');
    expect(links.filter((href) => href.includes('$'))).toEqual([]);
  }
);
