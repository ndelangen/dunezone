import { expect } from 'vite-plus/test';

import { parseXml } from './auction';
import { clickControl } from './controls';
import type { TestSession } from './session';

type Choice =
  | 'scope'
  | 'sheets'
  | 'fewer'
  | 'more'
  | 'skinPrev'
  | 'skinNext'
  | 'load'
  | 'zoom'
  | 'sourcePrev'
  | 'sourceNext'
  | 'retry'
  | 'rulesets'
  | 'confirm'
  | 'cancel';

export function setupPanel(s: TestSession) {
  const panels = parseXml(s.ui.xml).querySelectorAll('Panel[id="setupOptions"]');
  expect(panels).toHaveLength(1);
  expect(panels[0].hasAttribute('visibility')).toBe(false);
  return panels[0];
}

export function openSetupOptions(s: TestSession, stage: 'welcome' | 'draft', color = 'White') {
  clickControl(s, `dz:${stage}:options`, color);
  return setupPanel(s);
}

export function setupOptionId(s: TestSession, choice: Choice) {
  const prefix = 'setupOption_' + choice + '_';
  const buttons = setupPanel(s).querySelectorAll(`Button[id^="${prefix}"]`);
  expect(buttons, choice).toHaveLength(1);
  const button = buttons[0];
  expect(button.getAttribute('onClick')).toBe('setupOption');
  expect(button.getAttribute('interactable')).not.toBe('false');
  const id = button.getAttribute('id')!;
  expect(id.slice(prefix.length)).toMatch(/^\d+$/);
  return id;
}

/* TTS sends the button's id and the player who clicked, even if another player opened the panel. */
export function chooseSetupOption(s: TestSession, choice: Choice, color = 'White') {
  const id = setupOptionId(s, choice);
  s.game.setupOption(s.game.Player[color], '-1', id);
  s.flush();
  return id;
}
