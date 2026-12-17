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

vi.mock('./chapterScripts/scripts', () => ({
  CHAPTER_SCRIPTS: { battle: { slug: 'battle' }, 'find-a-game': { slug: 'find-a-game', page: 'lobby' } },
}));
vi.mock('@db/profiles', () => ({ useCurrentProfile: () => ({ data: null }) }));
const board = { revision: 'arrakis-1' };
const readBoard = vi.fn(() => board);
vi.mock('@db/arrakis', () => ({
  useArrakisBoard: () => readBoard(),
  ArrakisBoardSeedProvider: ({ seed, children }: { seed: unknown; children: ReactNode }) => (
    <div data-testid={seed === board ? 'board-ready' : 'missing-board'}>{children}</div>
  ),
}));

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((complete) => {
    resolve = complete;
  });
  return { promise, resolve };
}
const loading = vi.fn();
const loaded = deferred();
vi.mock('./TutorialTable', async () => {
  loading();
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

test('reading a lesson keeps the table unloaded until Start practice', async () => {
  await visit('/tutorial/battle');
  const link = await screen.findByRole('link', { name: /Battle wheel/ });
  await screen.findByRole('button', { name: 'Start practice' });
  expect(loading).not.toHaveBeenCalled();
  expect(readBoard).not.toHaveBeenCalled();
  act(() => link.focus());
  expect(document.activeElement).toBe(link);
  expect(screen.queryByText('Practice task 1')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Start practice' }));
  expect(screen.getByText('At the table')).toBeTruthy();
  await act(async () => loaded.resolve());
  const task = await screen.findByText('Practice task 1');
  expect(screen.getByTestId('board-ready').contains(task)).toBe(true);
  expect(loading).toHaveBeenCalledOnce();
});

test.each(['?table=only', '?step=1'])('an explicit practice request opens directly with %s', async (search) => {
  await visit('/tutorial/find-a-game' + search);
  expect(await screen.findByText('Lobby task 1')).toBeTruthy();
});

test('the previous page scroll position does not hold a chapter opened from the catalogue', async () => {
  vi.stubGlobal('scrollY', 800);
  await visit('/tutorial/find-a-game', false);
  expect(await screen.findByText('Lobby task 1')).toBeTruthy();
});

test.each([0, 240])('reading at scroll position %i keeps the lesson open until practice starts', async (scrollY) => {
  vi.stubGlobal('scrollY', scrollY);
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
