/* @vitest-environment jsdom */
import { afterEach, expect, test, vi } from 'vite-plus/test';

import { tableChromeInsets, tableChromeObstacles, watchTableChrome } from './seatedHeader';

const observers: { callback: () => void; watched: Element[]; disconnected: boolean }[] = [];

class FakeResizeObserver {
  readonly entry: (typeof observers)[number];
  constructor(callback: () => void) {
    this.entry = { callback, watched: [], disconnected: false };
    observers.push(this.entry);
  }
  observe(element: Element) {
    this.entry.watched.push(element);
  }
  disconnect() {
    this.entry.disconnected = true;
  }
}

afterEach(() => {
  observers.splice(0);
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

test('measures again when the canvas or the chrome over it resizes, until stopped', () => {
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
  document.body.innerHTML = `
    <div class="dune-play-shell">
      <div class="seated-header"><span class="seated-chip"></span></div>
      <canvas></canvas>
      <div data-compass-bar></div>
      <nav data-panel-dock></nav>
    </div>`;
  const canvas = document.querySelector('canvas')!;
  const onChange = vi.fn();
  const stop = watchTableChrome(canvas, onChange);
  const [observer] = observers;
  expect(observer.watched).toEqual([
    canvas,
    document.querySelector('.seated-header'),
    document.querySelector('[data-compass-bar]'),
    document.querySelector('[data-panel-dock]'),
  ]);
  observer.callback();
  expect(onChange).toHaveBeenCalledTimes(1);
  stop();
  expect(observer.disconnected).toBe(true);
});

test('watches only the canvas outside a seated table', () => {
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
  const canvas = document.createElement('canvas');
  watchTableChrome(canvas, () => {});
  expect(observers[0].watched).toEqual([canvas]);
});

function boxed(element: Element, left: number, top: number, width: number, height: number) {
  element.getBoundingClientRect = () => new DOMRect(left, top, width, height);
}

test('the Panel dock covers only its own pill, not the whole right edge', () => {
  document.body.innerHTML = `
    <div class="dune-play-shell">
      <canvas></canvas>
      <nav data-panel-dock></nav>
    </div>`;
  const canvas = document.querySelector('canvas')!;
  boxed(canvas, 0, 0, 1200, 800);
  boxed(document.querySelector('[data-panel-dock]')!, 1152, 200, 48, 400);
  expect(tableChromeInsets(canvas)).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
  expect(tableChromeObstacles(canvas)).toEqual([{ left: 1152, top: 200, right: 1200, bottom: 600 }]);
});

test('a table without a Panel dock has nothing on its right edge', () => {
  document.body.innerHTML = '<div class="dune-play-shell"><canvas></canvas></div>';
  const canvas = document.querySelector('canvas')!;
  boxed(canvas, 0, 0, 1200, 800);
  expect(tableChromeInsets(canvas).right).toBe(0);
  expect(tableChromeObstacles(canvas)).toEqual([]);
});
