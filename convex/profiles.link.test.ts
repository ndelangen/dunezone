/// <reference types="vite/client" />
// @vitest-environment edge-runtime

import { expect, test } from 'vite-plus/test';

import { api } from './_generated/api';
import { applicationTest } from './application.test.fixture';

const created = '2026-07-01T00:00:00.000Z';

test('a profile link carries the stored avatar, shows a pending source until its rehost lands, and hides non-public profiles', async () => {
  const t = applicationTest();
  await t.run(async (ctx) => {
    const source = 'https://cdn.example/pending.png';
    const base = { avatar: { source_url: source }, created_at: created, updated_at: created };
    await ctx.db.insert('profiles', {
      ...base,
      user_id: await ctx.db.insert('users', { name: 'Central' }),
      username: 'Central',
      slug: 'central',
      account_state: 'active',
      avatar: { url: 'https://dune.zone/user-images/stored.jpg', source_url: source, width: 320, height: 320 },
    });
    await ctx.db.insert('profiles', {
      ...base,
      user_id: await ctx.db.insert('users', { name: 'Pending' }),
      username: 'Pending',
      slug: 'pending',
      account_state: 'active',
    });
    await ctx.db.insert('profiles', {
      ...base,
      user_id: await ctx.db.insert('users', { name: 'Leaving' }),
      username: 'Leaving',
      slug: 'leaving',
      account_state: 'deletion_pending',
    });
  });

  expect(await t.query(api.profiles.linkBySlug, { slug: 'central' })).toEqual({
    slug: 'central',
    username: 'Central',
    image: 'https://dune.zone/user-images/stored.jpg',
  });
  expect((await t.query(api.profiles.linkBySlug, { slug: 'pending' }))?.image).toBe('https://cdn.example/pending.png');
  expect(await t.query(api.profiles.linkBySlug, { slug: 'leaving' })).toBeNull();
  expect(await t.query(api.profiles.linkBySlug, { slug: 'nobody' })).toBeNull();
});
