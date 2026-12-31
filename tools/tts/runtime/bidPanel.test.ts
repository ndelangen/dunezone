import { expect, test } from 'vite-plus/test';

import { finish, frame, heading, xmlLabel } from './bidPanel';

test('a centered payment panel catches clicks and shows the winning faction to its helper', () => {
  const panel = frame('bidPayment', 'Red', 500, 218);
  heading(panel, 500, 67, xmlLabel('[A]&B pays 3 spice'), 25);
  const xml = finish(panel);
  expect(xml).toContain(
    'visibility="Red" rectAlignment="MiddleCenter" width="100%" height="100%" color="#00000000" raycastTarget="true"'
  );
  expect(xml).toContain('position="-166 67 0" width="104"');
  expect(xml).toContain('position="166 67 0" width="104"');
  expect(xml).toContain('>A&amp;B pays 3 spice</Text>');
  expect(xml.endsWith('</Panel></Panel>')).toBe(true);
});

test('the history frame leaves the middle free and draws its gold marks at whole pixels', () => {
  const xml = finish(frame('bidJournal_White', 'White', 459, 485, true));
  expect(xml).toContain('rectAlignment="MiddleRight" offsetXY="-18 0" width="459" height="485"');
  expect(xml).toContain('position="-221 -234 0" width="6" height="6"');
  expect(xml).toContain('position="221 234 0" width="6" height="6"');
});
