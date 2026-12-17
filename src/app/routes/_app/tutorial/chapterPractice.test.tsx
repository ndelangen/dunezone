/** @vitest-environment jsdom */

import { MantineProvider } from '@mantine/core';
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from '@tanstack/react-router';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { stubMatchMedia } from '@ui/jsdom.test.fixture';
import { appContentTheme } from '@ui/theme';
import type { ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, expect, test, vi } from 'vite-plus/test';

import { Route } from './$chapter.route';

stubMatchMedia();
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

vi.mock('@db/profiles', () => ({ useCurrentProfile: () => ({ data: null }) }));
vi.mock('@db/arrakis', () => ({
  ArrakisBoardSeedProvider: ({ children }: { children: ReactNode }) => children,
  loadArrakisBoard: () => null,
  useArrakisBoard: () => null,
}));

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((complete) => {
    resolve = complete;
  });
  return { promise, resolve };
}
const loading = deferred();
const loaded = deferred();
vi.mock('./TutorialTable', async () => {
  loading.resolve();
  await loaded.promise;
  return { default: ({ firstTask }: { firstTask: number }) => <p>Practice task {firstTask + 1}</p> };
});

vi.mock('./LobbyChapter', () => ({
  default: ({ firstTask }: { firstTask: number }) => <p>Lobby task {firstTask + 1}</p>,
}));

const root = createRootRoute();
const routeTree = root.addChildren([Route.update({ path: '/tutorial/$chapter', getParentRoute: () => root } as never)]);

async function visit(path: string, hydrate = true) {
  vi.stubGlobal('scrollTo', vi.fn());
  const router = createRouter({ routeTree, history: createMemoryHistory({ initialEntries: [path] }) });
  await router.load();
  const page = (
    <MantineProvider theme={appContentTheme}>
      <RouterProvider router={router} />
    </MantineProvider>
  );
  const container = document.body.appendChild(document.createElement('div'));
  if (hydrate) {
    container.innerHTML = renderToString(page);
  }
  render(page, { container, hydrate });
}

test('the table finishing its download preserves the link a reader focused until they start practice', async () => {
  await visit('/tutorial/battle');
  const link = await screen.findByRole('link', { name: /Battle wheel/ });
  await loading.promise;
  act(() => link.focus());
  await act(async () => loaded.resolve());
  expect(document.activeElement).toBe(link);
  expect(screen.queryByText('Practice task 1')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Start practice' }));
  expect(await screen.findByText('Practice task 1')).toBeTruthy();
});

test('the lobby opens directly when the visitor has not interacted with the lesson', async () => {
  await visit('/tutorial/find-a-game');
  expect(await screen.findByText('Lobby task 1')).toBeTruthy();
});

test('the previous page scroll position does not hold a chapter opened from the catalogue', async () => {
  vi.stubGlobal('scrollY', 800);
  await visit('/tutorial/find-a-game', false);
  expect(await screen.findByText('Lobby task 1')).toBeTruthy();
});

test('a reader who scrolled before hydration can finish the lesson before starting practice', async () => {
  vi.stubGlobal('scrollY', 240);
  await visit('/tutorial/find-a-game');
  const start = await screen.findByRole('button', { name: 'Start practice' });
  expect(screen.queryByText('Lobby task 1')).toBeNull();
  fireEvent.click(start);
  expect(await screen.findByText('Lobby task 1')).toBeTruthy();
});

test('a link to a particular task opens practice even if the page has scrolled', async () => {
  vi.stubGlobal('scrollY', 240);
  await visit('/tutorial/find-a-game?step=2');
  expect(await screen.findByText('Lobby task 2')).toBeTruthy();
});
