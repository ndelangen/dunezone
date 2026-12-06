import { describe, expect, test } from 'vite-plus/test';

import { profileAvatarUrl } from './avatar';

describe('profileAvatarUrl', () => {
  test('a stored avatar renders its delivery URL, a pending one its source', () => {
    const stored = { url: 'https://dune.zone/a.webp', source_url: 'https://x.example/a.png', width: 1, height: 1 };
    expect(profileAvatarUrl({ avatar: stored })).toBe('https://dune.zone/a.webp');
    expect(profileAvatarUrl({ avatar: { source_url: 'https://x.example/b.png' } })).toBe('https://x.example/b.png');
  });

  test('a cleared avatar renders nothing', () => {
    expect(profileAvatarUrl({ avatar: null })).toBeNull();
    expect(profileAvatarUrl({ avatar: null, avatar_url: '' })).toBeNull();
  });

  test('a legacy pending row (avatar null beside its source) still renders that source before migration', () => {
    expect(profileAvatarUrl({ avatar: null, avatar_url: 'https://x.example/old.png' })).toBe(
      'https://x.example/old.png'
    );
  });

  test('a row the migration has not reached yet still renders its legacy URL', () => {
    expect(profileAvatarUrl({ avatar_url: 'https://x.example/old.png' })).toBe('https://x.example/old.png');
    expect(profileAvatarUrl({ avatar_url: '' })).toBeNull();
    expect(profileAvatarUrl({})).toBeNull();
  });
});
