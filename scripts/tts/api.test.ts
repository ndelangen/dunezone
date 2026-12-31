import { expect, test } from 'vite-plus/test';

import { seatColors } from '../../tools/tts/seatColors';
import { declaredApi, inspectScript } from './api';

test('the starter uses each regular TTS seat once', () => {
  const api = declaredApi();
  expect([...seatColors].sort()).toEqual(api.seats);
  expect(api.addressable).toEqual([...api.seats, 'Black'].sort());
  expect(api.colors).toEqual([...api.addressable, 'Grey'].sort());
});

test('the probe gets its candidate methods and device codes from the pinned declarations', () => {
  const api = declaredApi();
  expect(api.devices).toEqual({ Desktop: 0, VR: 1 });
  expect(api.methods.manager).toContain('getSpectators');
  expect(api.methods.player).toContain('getHandObjects');
  expect(api.methods.visualUI).toContain('getDocument');
  const lua = inspectScript(api);
  expect(lua).toContain('getHandObjects');
  expect(lua).toContain('getDocument');
});
