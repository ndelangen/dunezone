import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

import { expect, test } from 'vite-plus/test';
import { z } from 'zod';

import { TABLE_PHASES } from '../../src/shared/play/phases';
import { smokeCatalogue } from '../../tools/tts/scenarios/catalogue';
import { seatColors } from '../../tools/tts/seatColors';

test('the offline catalogue follows Play’s phase order and uses its symbols', () => {
  expect(smokeCatalogue(2).catalogue.phases).toEqual(TABLE_PHASES.map(({ id, symbol }) => ({ id, label: id, symbol })));
});

test('the TTS declarations match the starter seats and observed player action codes', () => {
  const checker = createRequire(import.meta.url).resolve('tts-types/scripts/check-api.cjs');
  const output = execFileSync(process.execPath, [checker, '--types'], { encoding: 'utf8' });
  const api = z
    .object({
      seats: z.array(z.string()),
      addressable: z.array(z.string()),
      colors: z.array(z.string()),
      actions: z.record(z.string(), z.number()),
    })
    .parse(JSON.parse(output));
  expect([...seatColors].sort()).toEqual(api.seats.toSorted());
  expect(api.addressable.toSorted()).toEqual([...api.seats, 'Black'].sort());
  expect(api.colors.toSorted()).toEqual([...api.addressable, 'Grey'].sort());
  expect(api.actions).toMatchObject({ FlipOver: 5, PickUp: 8, RevealHand: 15, ConcealHand: 16 });
});
