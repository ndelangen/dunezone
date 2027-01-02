import { afterEach, expect, test, vi } from 'vite-plus/test';

import * as prompt from './prompt';

afterEach(() => {
  prompt.clear();
  vi.unstubAllGlobals();
});

test('a reload forgets pending callbacks and leaves unrelated XML alone', () => {
  const setXml = vi.fn<typeof UI.setXml>();
  const xml = '<Panel id="other" data-id="predictionPad" />';
  vi.stubGlobal('UI', { setXml, getXml: () => xml });
  prompt.mount('<Panel id="setupOptions"/>');
  setXml.mockClear();
  prompt.reset();
  expect(prompt.available()).toBe(true);
  expect(setXml).not.toHaveBeenCalled();
});

test.each(['bidPayment', 'bidOptions_Red', 'bidJournal_White'])('a reload clears saved %s controls', (id) => {
  const setXml = vi.fn<typeof UI.setXml>();
  vi.stubGlobal('UI', { setXml, getXml: () => `<Panel id="${id}" />` });
  prompt.reset();
  expect(setXml).toHaveBeenCalledExactlyOnceWith('', []);
});

test('the progress bar and its parent share one XML mount without animating the fill', () => {
  const setXml = vi.fn<typeof UI.setXml>();
  vi.stubGlobal('UI', { setXml, show: vi.fn() });
  const bar = '<Panel id="setupProgress"><Panel id="setupFill" width="17"/></Panel>';
  prompt.mount(bar);
  expect(prompt.owns('setupProgress')).toBe(true);
  expect(prompt.owns('setupFill')).toBe(true);
  expect(setXml.mock.calls[0][0]).toContain(
    '<Panel id="setupFill" hideAnimation="FadeOut" animationDuration="0.11" width="17"/>'
  );
  expect(prompt.available()).toBe(false);
  prompt.clear();
  expect(prompt.available()).toBe(true);
});

test('a prediction refresh preserves the artwork when Lua passes false for both optional arguments', () => {
  const setXml = vi.fn<typeof UI.setXml>();
  vi.stubGlobal('UI', { setXml, show: vi.fn() });
  prompt.mount('<Panel id="predictionPad"/>', false, false);
  expect(setXml).toHaveBeenCalledExactlyOnceWith(
    '<Panel id="predictionPad" hideAnimation="FadeOut" animationDuration="0.11"/>'
  );
});
