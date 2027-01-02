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
      scale: () => 1,
      radius: () => 32.75,
      privateWidth: () => 20,
      handEdge: 7.85,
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

test('large sheets face their reader and clear the neighbouring wing or the hand', () => {
  const shield = fixture();
  for (const count of [2, 4, 6, 7, 8, 12, 16]) {
    const { at, scale, yaw } = shield.sheetPose({ count }, 2);
    expect(yaw).toBe(180 - 360 / count);
    expect(scale).toBe(2.8);
    expect(at[1]).toBe(0.51);
    if (count < 8) {
      expect(at[0] + scale * 1.44).toBeLessThan(-10);
    } else {
      expect(at[0]).toBe(0);
      expect(at[2] + scale * 2).toBeLessThan(-7.85);
    }
  }
});
