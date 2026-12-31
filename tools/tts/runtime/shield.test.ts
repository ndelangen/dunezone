import { expect, test, vi } from 'vite-plus/test';

import { createShield, textureId } from './shield';

const id = 'b1'.repeat(16);
const revision = '0f'.repeat(32);
const api = 'https://dune.zone/api/tts/v1/';

function fixture() {
  return createShield({
    api,
    seats: () => ['White', 'Red'],
    table: {
      scale: () => 0.5,
      station: (_count, _seat, x, z) => ({ x, z }),
      notify: vi.fn(),
      participating: () => true,
    },
    sheets: { close: () => false, show: vi.fn() },
    resolve: (url) => url,
  });
}

test('the shield texture uses the complete revision of the selected variant', () => {
  const shield = fixture();
  const kit = {
    seat: 2,
    variant: { id, name: 'Amber' },
    definition: {
      token: 'token.jpg',
      shieldRevision: revision,
      data: { hero: { name: 'Leader' }, rules: { startText: 'Start here.' } },
    },
  };
  const place = vi.fn<Parameters<typeof shield.plan>[2]>();
  shield.plan([], kit, place);
  const [, piece, x, z, seat] = place.mock.calls[0];
  expect([x, z, seat]).toEqual([0, 6.05, 1]);
  expect(piece.GMNotes).toBe('dz:shield:2');
  expect(piece.Nickname).toBe('Amber / Original');
  expect(piece.Description).toMatch(/\nLeader\nStart here\.$/);
  expect(piece.CustomMesh.DiffuseURL).toBe(api + 'shields/' + id + '.png?v=' + revision);
  for (const bad of [revision.toUpperCase(), revision.slice(1), 'g'.repeat(64)]) {
    shield.plan([], { ...kit, definition: { ...kit.definition, shieldRevision: bad } }, place);
  }
  shield.plan([], { ...kit, variant: { ...kit.variant, id: id.toUpperCase() } }, place);
  expect(place).toHaveBeenCalledOnce();
});

test('old shield textures identify their variant before the cache key', () => {
  expect(textureId(api + 'shields/' + id + '.png?v=' + revision)).toBe(id);
  expect(textureId('/shields/invalid/shields/abc.png')).toBe('abc');
  expect(textureId('/shields/A.png')).toBeUndefined();
  expect(textureId('shields/abc.png')).toBeUndefined();
  expect(textureId()).toBeUndefined();
});

test('the sheet faces its reader and fits inside the scaled wings', () => {
  const shield = fixture();
  const pose = shield.sheetPose({ count: 8 }, 4);
  expect(pose).toEqual({ at: [2.35, 1.505, 4.12], scale: 0.4625, yaw: 45, pitch: 76 });
});
