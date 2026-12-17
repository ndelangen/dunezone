/** @vitest-environment jsdom */

import { MantineProvider } from '@mantine/core';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { stubMatchMedia } from '@ui/jsdom.test.fixture';
import { appContentTheme } from '@ui/theme';
import { Profiler } from 'react';
import { afterEach, expect, test, vi } from 'vite-plus/test';

import { TutorialGuide } from './TutorialGuide';
import type { GuideTask } from './TutorialGuide';

stubMatchMedia();
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

afterEach(cleanup);

const openTheControls: GuideTask = {
  id: 'open-compass',
  task: 'Open the controls',
  detail: 'Press {Space}.',
  anchor: { kind: 'page', element: () => null },
  begin: () => undefined,
  done: () => false,
};

test('Reset lets go of the focus, so the Space the first task asks for reaches the table rather than resetting again', () => {
  const onReset = vi.fn();
  render(
    <MantineProvider theme={appContentTheme}>
      <TutorialGuide
        number={8}
        title="Windows"
        tasks={[openTheControls]}
        learned={[]}
        onReset={onReset}
        chaptersLink={(props) => (
          <a href="/tutorial" {...props}>
            Back to chapters
          </a>
        )}
      >
        <div />
      </TutorialGuide>
    </MantineProvider>
  );
  const reset = screen.getByRole('button', { name: 'Reset' });
  /* A click focuses the button it lands on, as Chrome does. */
  reset.focus();
  fireEvent.click(reset, { detail: 1 });
  expect(onReset).toHaveBeenCalledTimes(1);
  expect(document.activeElement).not.toBe(reset);
  /* Enter or Space on a focused button clicks it with no pointer, and keyboard focus stays where it was. */
  reset.focus();
  fireEvent.click(reset, { detail: 0 });
  expect(onReset).toHaveBeenCalledTimes(2);
  expect(document.activeElement).toBe(reset);
});

test('rereading a completed step preserves the active task and never repeats its actions', () => {
  const completed = { ...openTheControls, begin: vi.fn(), finish: vi.fn() };
  const active = { ...openTheControls, id: 'active', task: 'Active step', begin: vi.fn(), finish: vi.fn() };
  render(
    <MantineProvider theme={appContentTheme}>
      <TutorialGuide
        number={1}
        title="Review a step"
        tasks={[completed, active]}
        firstTask={1}
        learned={[]}
        onReset={vi.fn()}
        chaptersLink={(props) => (
          <a href="/tutorial" {...props}>
            Back to chapters
          </a>
        )}
      >
        <div />
      </TutorialGuide>
    </MantineProvider>
  );
  const reread = screen.getByRole('button', { name: 'Open the controls (done)' });
  expect(reread.getAttribute('aria-expanded')).toBe('false');
  fireEvent.click(reread);
  expect(reread.getAttribute('aria-expanded')).toBe('true');
  expect(document.getElementById(reread.getAttribute('aria-controls')!)?.getAttribute('aria-hidden')).toBe('false');
  expect(document.querySelector('[data-state="current"]')?.textContent).toContain('Active step');
  fireEvent.click(reread);
  expect(reread.getAttribute('aria-expanded')).toBe('false');
  expect(completed.begin).not.toHaveBeenCalled();
  expect(completed.finish).not.toHaveBeenCalled();
  expect(active.begin).toHaveBeenCalledOnce();
  expect(active.finish).not.toHaveBeenCalled();
});

test('opening the written lesson at a running table keeps the current task in progress', () => {
  const active = { ...openTheControls, begin: vi.fn(), finish: vi.fn() };
  render(
    <MantineProvider theme={appContentTheme}>
      <TutorialGuide
        number={8}
        title="Panels"
        tasks={[active]}
        learned={[]}
        notes={<a href="/tutorial/looking-around">Camera controls</a>}
        onReset={vi.fn()}
        chaptersLink={(props) => (
          <a href="/tutorial" {...props}>
            Back to chapters
          </a>
        )}
      >
        <div />
      </TutorialGuide>
    </MantineProvider>
  );
  const summary = screen.getByText('Chapter notes');
  const notes = summary.closest('details')!;
  expect(notes.open).toBe(false);
  summary.focus();
  fireEvent.click(summary, { detail: 0 });
  expect(document.activeElement).toBe(summary);
  expect(notes.open).toBe(true);
  expect(screen.getByRole('link', { name: 'Camera controls' }).getAttribute('href')).toBe('/tutorial/looking-around');
  fireEvent.click(summary, { detail: 1 });
  expect(document.activeElement).not.toBe(summary);
  expect(notes.open).toBe(false);
  expect(active.begin).toHaveBeenCalledOnce();
  expect(active.finish).not.toHaveBeenCalled();
});

test('a camera toggle as soon as the next instruction appears counts toward that task', () => {
  vi.useFakeTimers();
  try {
    let topDown = false;
    const ready = { ...openTheControls, done: () => true };
    const camera: GuideTask = {
      ...openTheControls,
      id: 'camera',
      task: 'Look around the frozen table',
      detail: 'Press {U} to switch the camera angle.',
      begin: () => topDown,
      done: (before) => topDown !== before,
    };
    const current = () => document.querySelector('[data-state="current"]');
    /* Simulate the first possible response to the new instruction, before React runs passive effects. */
    const respond = () => {
      if (current()?.textContent?.includes(camera.task)) {
        topDown = true;
      }
    };
    render(
      <MantineProvider theme={appContentTheme}>
        <Profiler id="guide" onRender={respond}>
          <TutorialGuide
            number={20}
            title="Mentat recall"
            tasks={[ready, camera]}
            learned={[]}
            onReset={vi.fn()}
            chaptersLink={() => null}
          >
            <div />
          </TutorialGuide>
        </Profiler>
      </MantineProvider>
    );
    /* Run through the first task's tick and the next task's first frame. */
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(topDown).toBe(true);
    act(() => {
      vi.advanceTimersToNextFrame();
    });
    expect(current()?.hasAttribute('data-ticked')).toBe(true);
  } finally {
    vi.useRealTimers();
  }
});

test.each(['advance', 'reset'])('the guide closes the game menu with one click on %s', (action) => {
  vi.useFakeTimers();
  try {
    const close = vi.fn();
    const share = {
      ...openTheControls,
      id: 'share',
      task: 'Share the game',
      done: () => true,
      finish: () => screen.getByRole('button', { name: 'Game menu' }).click(),
    };
    const next = { ...openTheControls, id: 'next', task: 'Next task' };
    render(
      <MantineProvider theme={appContentTheme}>
        <TutorialGuide
          number={1}
          title="Welcome"
          tasks={[openTheControls, share, next]}
          firstTask={1}
          learned={[]}
          onReset={vi.fn()}
          chaptersLink={() => null}
        >
          <button type="button" onClick={close}>
            Game menu
          </button>
        </TutorialGuide>
      </MantineProvider>
    );
    if (action === 'reset') {
      fireEvent.click(screen.getByRole('button', { name: 'Reset' }), { detail: 0 });
    } else {
      act(() => {
        vi.advanceTimersByTime(1000);
      });
    }
    const expected = action === 'reset' ? openTheControls : next;
    expect(document.querySelector('[data-state="current"]')?.textContent).toContain(expected.task);
    expect(close).toHaveBeenCalledOnce();
  } finally {
    vi.useRealTimers();
  }
});
