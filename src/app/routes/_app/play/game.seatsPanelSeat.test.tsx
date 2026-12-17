/* @vitest-environment jsdom */
import { MantineProvider } from '@mantine/core';
import { cleanup, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, test, vi } from 'vite-plus/test';

vi.hoisted(() => {
  let nextFrame = 0;
  window.requestAnimationFrame = () => ++nextFrame;
  window.cancelAnimationFrame = () => {};
});

window.matchMedia = vi.fn().mockImplementation((media: string) => ({
  matches: false,
  media,
  addEventListener() {},
  removeEventListener() {},
}));
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
);
/* jsdom supplies no animation objects; Mantine's transition status still needs both frame callbacks. */
Element.prototype.getAnimations = () => [];

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/* A stand-in for the table: the Seats button brings up the Panel's own seat as a named region, as the real armchair does. */
function Seat() {
  const [opened, setOpened] = useState(false);
  return (
    <MantineProvider>
      <h1>Dreamrules</h1>
      <button onClick={() => setOpened(true)}>Seats</button>
      {opened && <section aria-label="You are watching">No seat is open right now</section>}
    </MantineProvider>
  );
}

test("the seat story helper presses Seats and reads the Panel's seat while native frames stay withheld", async () => {
  /* The story helper needs no router or fixture transport to find the seat it opens. */
  const { seatsPanelSeat } = await import('./seats.stories.fixture');
  const { resetFrameLag } = await import('@sb/storyWaits');
  resetFrameLag();
  render(<Seat />);
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  let finished = false;
  const outcome = seatsPanelSeat(document.body, 'You are watching')
    .then(
      (read) => read().getByText('No seat is open right now').textContent,
      (error: unknown) => error
    )
    .finally(() => {
      finished = true;
    });
  /* Time runs on until the helper settles, up to its own 30 s bound. */
  for (let elapsed = 0; !finished && elapsed < 30_100; elapsed += 50) {
    await vi.advanceTimersByTimeAsync(50);
  }
  expect(await outcome).toBe('No seat is open right now');
});
