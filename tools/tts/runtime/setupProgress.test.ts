import { afterEach, expect, test, vi } from 'vite-plus/test';

import { createSetupProgress } from './setupProgress';

afterEach(() => {
  vi.unstubAllGlobals();
});

function setup() {
  const ui = { setValue: vi.fn<typeof UI.setValue>(), setAttribute: vi.fn<typeof UI.setAttribute>() };
  const time = { delta_time: 0.125 };
  vi.stubGlobal('Time', time);
  vi.stubGlobal('UI', ui);
  let mounted = false;
  const prompt = {
    available: () => !mounted,
    owns: (id: string) => mounted && id === 'setupProgress',
    mount: vi.fn((_xml: string) => {
      mounted = true;
    }),
    clear: vi.fn(() => {
      mounted = false;
    }),
  };
  return { progress: createSetupProgress(prompt), time, ui, prompt };
}

test('a late response from a cancelled connection cannot dismiss the new approval hint', () => {
  const { progress, prompt, ui } = setup();
  const old = vi.fn();
  const late = progress.connect(old);
  progress.clear();
  const started = vi.fn();
  const observe = progress.connect(started);
  late(undefined, 200);
  progress.tick();
  expect(prompt.mount).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('HOST APPROVAL'));
  expect(old).not.toHaveBeenCalled();
  expect(started).not.toHaveBeenCalled();

  observe(undefined, 503);
  observe({ download_progress: 0.5 });
  progress.tick();
  expect(ui.setValue).not.toHaveBeenCalled();
  progress.tick();
  expect(ui.setAttribute).toHaveBeenCalledExactlyOnceWith('setupFill', 'width', '162');
  expect(ui.setValue).toHaveBeenCalledWith('setupCount', '50%');
  progress.tick();
  progress.tick();
  expect(started).toHaveBeenCalledTimes(1);
  expect(ui.setAttribute).toHaveBeenCalledTimes(1);
});

test('the first stage after approval replaces the download count without waiting for the next update', () => {
  const { progress, prompt, ui, time } = setup();
  progress.connect(vi.fn())({ download_progress: 1 });
  time.delta_time = 59.875;
  progress.tick();
  expect(prompt.mount).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('0:59'));
  progress.stage('Setting out rulesets', 0, 3);
  time.delta_time = 0.125;
  progress.tick();
  expect(ui.setValue).toHaveBeenCalledWith('setupClock', '1:00');
  expect(ui.setValue).toHaveBeenCalledWith('setupCount', '0 / 3');
  expect(ui.setAttribute).toHaveBeenCalledExactlyOnceWith('setupFill', 'width', '0');
  expect(prompt.mount).toHaveBeenCalledTimes(1);
});

test('completion clears the panel between updates, even when the last piece has no count', () => {
  const { progress, prompt, time } = setup();
  let landed = false;
  progress.stage('Laying out factions', undefined, undefined, () => [landed] as LuaMultiReturn<[boolean]>);
  time.delta_time = 0.3;
  progress.tick();
  expect(prompt.mount).toHaveBeenCalledTimes(1);
  time.delta_time = 0.01;
  landed = true;
  progress.tick();
  progress.tick();
  expect(prompt.clear).toHaveBeenCalledTimes(1);
});
