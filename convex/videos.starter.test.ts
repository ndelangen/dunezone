import { expect, test, vi } from 'vite-plus/test';

import { api } from './_generated/api';
import { applicationTest } from './application.test.fixture';

vi.mock('./lib/starterVideos', () => {
  const video = {
    source: 'youtube',
    channel: 'Games Made Easy',
    category: 'teaching',
    minutes: 34,
    recordedOn: '2020-02-14',
    language: 'English',
    rulesets: ['GF9', 'Not a ruleset'],
    factions: [],
    note: 'The basic game from setup to the end of a turn.',
  };
  return {
    STARTER_VIDEOS: [
      { ...video, sourceId: 'teFtMnO17_s', title: 'Dune - Basic Rules' },
      { ...video, sourceId: 'bslHWScgjWY', title: 'Dune Advanced Rules' },
      { ...video, sourceId: 'nW7oMU1M5Bw', title: 'A date that is not one', recordedOn: 'last spring' },
    ],
  };
});

test('an admin adds the starter videos once, as reviewed posts, and a broken entry is left out', async () => {
  const t = applicationTest();
  const ids = await t.run(async (ctx) => ({
    viewer: await ctx.db.insert('users', { account_state: 'active', name: 'Viewer', isAdmin: false }),
    admin: await ctx.db.insert('users', { account_state: 'active', name: 'Admin', isAdmin: true }),
  }));
  const viewer = t.withIdentity({ subject: ids.viewer });
  const admin = t.withIdentity({ subject: ids.admin });

  /* The entry with a broken date is never counted, so it cannot keep the section up. */
  expect((await admin.query(api.videos.reviewQueue, {})).starter).toBe(2);
  await expect(viewer.mutation(api.videos.addStarterVideos, {})).rejects.toThrow();
  await expect(admin.mutation(api.videos.addStarterVideos, {})).resolves.toEqual({ added: 2 });

  const page = await t.query(api.videos.watch, { sourceId: 'teFtMnO17_s' });
  expect(page?.video).toMatchObject({ title: 'Dune - Basic Rules', review: 'reviewed', rulesets: ['GF9'] });
  const queue = await admin.query(api.videos.reviewQueue, {});
  expect(queue.fresh).toEqual([]);
  expect(queue.starter).toBe(0);
  await expect(admin.mutation(api.videos.addStarterVideos, {})).resolves.toEqual({ added: 0 });
  expect(await t.run(async (ctx) => (await ctx.db.query('videos').collect()).length)).toBe(2);
});
