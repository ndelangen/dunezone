import { expect, test } from 'vite-plus/test';

import { api } from './_generated/api';
import { applicationTest } from './application.test.fixture';

const details = {
  channel: 'Games Made Easy',
  language: 'English',
  minutes: 30,
  factions: [],
  summary: '',
};

test("a Ruleset's page shows the reviewed videos that teach it, latest recording first", async () => {
  const t = applicationTest();
  const ids = await t.run(async (ctx) => {
    const viewer = await ctx.db.insert('users', { account_state: 'active', name: 'Viewer', isAdmin: false });
    const admin = await ctx.db.insert('users', { account_state: 'active', name: 'Admin', isAdmin: true });
    return { viewer, admin };
  });
  const viewer = t.withIdentity({ subject: ids.viewer });
  const admin = t.withIdentity({ subject: ids.admin });
  await t.run(async (ctx) => {
    const at = '2026-01-01T00:00:00Z';
    for (const [name, slug] of [
      ['GF9', 'gf9'],
      ['KISS', 'kiss'],
    ]) {
      await ctx.db.insert('rulesets', {
        name,
        slug,
        owner_id: ids.admin,
        group_id: null,
        about: '',
        is_deleted: false,
        created_at: at,
        updated_at: at,
      });
    }
  });
  const post = (by: typeof admin, id: string, recordedOn: string, rulesets: string[], category: 'teaching' | 'play') =>
    by.mutation(api.videos.post, {
      ...details,
      link: `https://www.youtube.com/watch?v=${id}`,
      title: id,
      recordedOn,
      rulesets,
      category,
    });
  await post(admin, 'newerTeach1', '2024-01-01', ['GF9'], 'teaching');
  await post(admin, 'olderTeach1', '2020-01-01', ['GF9'], 'teaching');
  await post(admin, 'playedGame1', '2025-01-01', ['GF9'], 'play');
  await post(admin, 'otherRules1', '2025-01-01', ['Dreamrules'], 'teaching');
  await post(viewer, 'notReviewed', '2025-01-01', ['GF9'], 'teaching');

  const teachings = async (slug: string) =>
    (await t.query(api.rulesets.detailPage, { slug }))?.teachings.map(({ sourceId }) => sourceId);
  expect(await teachings('gf9')).toEqual(['newerTeach1', 'olderTeach1']);
  expect(await teachings('kiss')).toEqual([]);
});
