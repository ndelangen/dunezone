/// <reference types="vite/client" />
// @vitest-environment edge-runtime

import migrationsTest from '@convex-dev/migrations/test';
import { afterEach, describe, expect, test, vi } from 'vite-plus/test';

import { profileAvatarUrl } from '../src/shared/profiles/avatar';
import { internal } from './_generated/api';
import type { Doc } from './_generated/dataModel';
import { applicationTest } from './application.test.fixture';

const STAMP = '2026-12-01T00:00:00.000Z';
const SOURCE_URL = 'https://images.example/avatar.png';
const DELIVERY_URL = `https://dune.zone/user-images/${'a'.repeat(64)}.jpg`;
const STORED_AVATAR = { url: DELIVERY_URL, source_url: SOURCE_URL, width: 320, height: 320 };

type ProfileFields = Partial<Pick<Doc<'profiles'>, 'avatar' | 'avatar_url' | 'account_state'>>;

async function legacyFixture() {
  vi.useFakeTimers();
  const t = applicationTest();
  migrationsTest.register(t);
  const ids = await t.run(async (ctx) => {
    const row = async (slug: string, fields: ProfileFields) =>
      ctx.db.insert('profiles', {
        user_id: await ctx.db.insert('users', { name: slug }),
        username: slug,
        account_state: 'active',
        slug,
        created_at: STAMP,
        updated_at: STAMP,
        ...fields,
      });
    return {
      /* The dual-written shape every rehosted row holds in production: `avatar_url` is the delivery echo. */
      stored: await row('stored', { avatar: STORED_AVATAR, avatar_url: DELIVERY_URL }),
      /* A save or sign-in whose rehost never landed: the external URL and no stored avatar. */
      pending: await row('pending', { avatar: null, avatar_url: SOURCE_URL }),
      pendingNeverStored: await row('pending-never-stored', { avatar_url: 'https://images.example/other.png' }),
      /* A bootstrap without a provider picture, and a settings form that cleared the avatar. */
      neverSet: await row('never-set', { avatar_url: null }),
      cleared: await row('cleared', { avatar: null, avatar_url: '' }),
      clearedNoAvatar: await row('cleared-no-avatar', { avatar_url: '' }),
      deleted: await row('deleted', { avatar_url: SOURCE_URL, account_state: 'deleted' }),
      deleting: await row('deleting', { avatar: null, avatar_url: SOURCE_URL, account_state: 'deletion_pending' }),
      /* Already in the retired shape, as a snapshot load replays it. */
      migratedStored: await row('migrated-stored', { avatar: STORED_AVATAR }),
      migratedPending: await row('migrated-pending', { avatar: { source_url: SOURCE_URL } }),
      migratedNone: await row('migrated-none', {}),
    };
  });
  const rows = () =>
    t.run(async (ctx) =>
      Object.fromEntries(
        await Promise.all(Object.entries(ids).map(async ([key, id]) => [key, await ctx.db.get(id)] as const))
      )
    );
  const scheduled = () =>
    t.run(async (ctx) =>
      (await ctx.db.system.query('_scheduled_functions').collect())
        .filter((job) => job.name.includes('profileAvatars'))
        .map((job) => job.args[0] as { profile_id: string; source_url: string })
    );
  const avatars = async () =>
    Object.fromEntries(Object.entries(await rows()).map(([key, row]) => [key, row ? row.avatar : undefined]));
  const migrate = () => t.mutation(internal.migrations.profile_avatar_source_v1, {});
  return { t, ids, rows, avatars, scheduled, migrate };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('the profile avatar_url retirement', () => {
  test('unsets avatar_url on every row', async () => {
    const f = await legacyFixture();
    await f.migrate();
    for (const [key, row] of Object.entries(await f.rows())) {
      expect(row, key).not.toHaveProperty('avatar_url');
    }
  });

  /* Convex deploys the new readers before the migration runs, so every row must render the same avatar on both sides of it. */
  test('every profile renders the same avatar before and after the migration', async () => {
    const f = await legacyFixture();
    const rendered = async () =>
      Object.fromEntries(
        Object.entries(await f.rows()).map(([key, row]) => [key, row ? profileAvatarUrl(row) : undefined])
      );
    const before = await rendered();
    expect(before.pending).toBe(SOURCE_URL);
    expect(before.stored).toBe(DELIVERY_URL);
    expect(before.cleared).toBeNull();
    await f.migrate();
    expect(await rendered()).toEqual(before);
  });

  test('moves a pending source into avatar and keeps every other avatar', async () => {
    const f = await legacyFixture();
    await f.migrate();
    const avatars = await f.avatars();
    expect(avatars.stored).toEqual(STORED_AVATAR);
    expect(avatars.pending).toEqual({ source_url: SOURCE_URL });
    expect(avatars.pendingNeverStored).toEqual({ source_url: 'https://images.example/other.png' });
    /* A deleted or deleting account keeps its source as data. */
    expect(avatars.deleted).toEqual({ source_url: SOURCE_URL });
    expect(avatars.deleting).toEqual({ source_url: SOURCE_URL });
  });

  test('keeps never set absent and an explicit none as null', async () => {
    const f = await legacyFixture();
    await f.migrate();
    const after = await f.rows();
    /* Never set stays absent, so a sign-in may still fill it. */
    expect(after.neverSet).not.toHaveProperty('avatar');
    const avatars = await f.avatars();
    expect(avatars.cleared).toBeNull();
    expect(avatars.clearedNoAvatar).toBeNull();
  });

  test('never patches a row already without the field', async () => {
    const f = await legacyFixture();
    const before = await f.rows();
    await f.migrate();
    const after = await f.rows();
    expect(after.migratedStored).toEqual(before.migratedStored);
    expect(after.migratedPending).toEqual(before.migratedPending);
    expect(after.migratedNone).toEqual(before.migratedNone);
  });

  test('schedules a rehost only for active rows whose avatar became pending', async () => {
    const f = await legacyFixture();
    await f.migrate();
    const scheduled = await f.scheduled();
    expect(scheduled).toEqual(
      expect.arrayContaining([
        { profile_id: f.ids.pending, source_url: SOURCE_URL },
        { profile_id: f.ids.pendingNeverStored, source_url: 'https://images.example/other.png' },
      ])
    );
    expect(scheduled).toHaveLength(2);
  });

  test('a second run writes and schedules nothing', async () => {
    const f = await legacyFixture();
    await f.migrate();
    const migrated = await f.rows();
    const scheduledOnce = await f.scheduled();

    await f.migrate();
    expect(await f.rows()).toEqual(migrated);
    expect(await f.scheduled()).toEqual(scheduledOnce);
  });
});
