import { expect, test, vi } from 'vite-plus/test';

import { api, internal } from './_generated/api';
import { applicationTest } from './application.test.fixture';
import { repairCatalogueEntry } from './lib/catalogueEntries';
import { recordFormerSlug } from './lib/formerSlugs';
import { addVideoPlayers } from './lib/videoPlayers';

const LINK = 'https://www.youtube.com/watch?v=teFtMnO17_s';
const details = {
  link: LINK,
  title: 'Dune - Basic Rules',
  channel: 'Games Made Easy',
  category: 'teaching' as const,
  language: 'English',
  recordedOn: '2020-02-14',
  minutes: 34,
  rulesets: ['GF9', 'Not a ruleset'],
  factions: ['Fremen', 'Fremen'],
  summary: ' The basic game. ',
};

async function people() {
  const t = applicationTest();
  const ids = await t.run(async (ctx) => ({
    poster: await ctx.db.insert('users', { account_state: 'active', name: 'Poster', isAdmin: false }),
    viewer: await ctx.db.insert('users', { account_state: 'active', name: 'Viewer', isAdmin: false }),
    admin: await ctx.db.insert('users', { account_state: 'active', name: 'Admin', isAdmin: true }),
  }));
  return {
    t,
    poster: t.withIdentity({ subject: ids.poster }),
    viewer: t.withIdentity({ subject: ids.viewer }),
    admin: t.withIdentity({ subject: ids.admin }),
  };
}

async function posted() {
  const cast = await people();
  await cast.poster.mutation(api.videos.post, details);
  const page = await cast.t.query(api.videos.watch, { sourceId: 'teFtMnO17_s' });
  return { ...cast, videoId: page!.video.id };
}

test('a posted video shows at once, marked new, with only the tags the site knows', async () => {
  const { t } = await posted();
  const page = await t.query(api.videos.watch, { sourceId: 'teFtMnO17_s' });
  expect(page?.video).toMatchObject({
    title: 'Dune - Basic Rules',
    review: 'new',
    rulesets: ['GF9'],
    factions: ['Fremen'],
    summary: 'The basic game.',
    recordedOn: '2020-02-14',
  });
  const { featured, shelves } = await t.query(api.videos.shelves, {});
  expect(featured?.sourceId).toBe('teFtMnO17_s');
  expect(shelves.map(({ category, total }) => [category, total])).toEqual([
    ['teaching', 1],
    ['analysis', 0],
    ['announcement', 0],
    ['play', 0],
  ]);
});

test('the videos page leads with the latest recording, whatever was posted last', async () => {
  const { t, poster } = await posted();
  const others = [
    { sourceId: 'hiofWvad3vQ', recordedOn: '2021-10-02' },
    { sourceId: 'sLXvi9V98B0', recordedOn: '2019-09-20' },
  ];
  for (const { sourceId, recordedOn } of others) {
    await poster.mutation(api.videos.post, {
      ...details,
      link: `https://www.youtube.com/watch?v=${sourceId}`,
      recordedOn,
    });
  }
  const { featured, shelves } = await t.query(api.videos.shelves, {});
  expect(featured?.sourceId).toBe('hiofWvad3vQ');
  expect(shelves[0].videos.map(({ sourceId }) => sourceId)).toEqual(['hiofWvad3vQ', 'teFtMnO17_s', 'sLXvi9V98B0']);
});

test('posting needs an account and a real link, and the same video is not posted twice', async () => {
  const { t, poster, viewer } = await people();
  await expect(t.mutation(api.videos.post, details)).rejects.toThrow();
  await expect(poster.mutation(api.videos.post, { ...details, link: 'https://example.com/v' })).rejects.toThrow(
    'not a YouTube video'
  );
  expect(await poster.mutation(api.videos.post, details)).toEqual({ sourceId: 'teFtMnO17_s', existed: false });
  expect(await viewer.mutation(api.videos.post, { ...details, link: 'https://youtu.be/teFtMnO17_s' })).toEqual({
    sourceId: 'teFtMnO17_s',
    existed: true,
  });
  expect((await t.query(api.videos.category, { category: 'teaching' })).videos).toHaveLength(1);
});

test("an admin's own post counts as reviewed", async () => {
  const { t, admin } = await people();
  await admin.mutation(api.videos.post, details);
  expect((await t.query(api.videos.watch, { sourceId: 'teFtMnO17_s' }))?.video.review).toBe('reviewed');
});

test('a flag marks the video, counts once per person, alerts once, and an admin keeping it clears it', async () => {
  vi.useFakeTimers();
  try {
    const { t, viewer, poster, admin, videoId } = await posted();
    await expect(t.mutation(api.videos.flag, { videoId, reason: 'Offensive' })).rejects.toThrow();
    await expect(viewer.mutation(api.videos.flag, { videoId, reason: 'Because' })).rejects.toThrow('reason');
    await viewer.mutation(api.videos.flag, { videoId, reason: 'Offensive' });
    await viewer.mutation(api.videos.flag, { videoId, reason: 'Offensive' });
    await poster.mutation(api.videos.flag, { videoId, reason: 'Not about Dune' });
    expect(await viewer.query(api.videos.viewerFlagged, { sourceId: 'teFtMnO17_s' })).toBe(true);
    expect(await t.run((ctx) => ctx.db.query('video_flags').collect())).toHaveLength(2);
    expect((await t.query(api.videos.watch, { sourceId: 'teFtMnO17_s' }))?.video.review).toBe('flagged');
    const scheduled = await t.run((ctx) => ctx.db.system.query('_scheduled_functions').collect());
    expect(scheduled.filter((job) => job.name.includes('videoAlerts'))).toHaveLength(1);

    await expect(viewer.query(api.videos.reviewQueue, {})).rejects.toThrow();
    const queue = await admin.query(api.videos.reviewQueue, {});
    expect(queue.flagged.map((entry) => entry.reasons.toSorted())).toEqual([['Not about Dune', 'Offensive']]);
    expect(queue.fresh).toEqual([]);

    await expect(viewer.mutation(api.videos.keep, { videoId, seen: queue.flagged[0].seen })).rejects.toThrow();
    await admin.mutation(api.videos.keep, { videoId, seen: queue.flagged[0].seen });
    expect((await t.query(api.videos.watch, { sourceId: 'teFtMnO17_s' }))?.video.review).toBe('reviewed');
    expect(await viewer.query(api.videos.viewerFlagged, { sourceId: 'teFtMnO17_s' })).toBe(false);
  } finally {
    vi.useRealTimers();
  }
});

test('a suggestion shows at once and lands on the video only when an admin accepts it', async () => {
  const { t, viewer, admin, videoId } = await posted();
  await expect(viewer.mutation(api.videos.suggest, { videoId, kind: 'faction', value: 'German' })).rejects.toThrow();
  await viewer.mutation(api.videos.suggest, { videoId, kind: 'faction', value: 'Emperor' });
  await viewer.mutation(api.videos.suggest, { videoId, kind: 'faction', value: 'Emperor' });
  /* Already on the video, so nothing to suggest. */
  await viewer.mutation(api.videos.suggest, { videoId, kind: 'faction', value: 'Fremen' });
  await viewer.mutation(api.videos.suggest, { videoId, kind: 'language', value: 'German' });
  await viewer.mutation(api.videos.suggest, { videoId, kind: 'language', value: 'French' });
  const page = await t.query(api.videos.watch, { sourceId: 'teFtMnO17_s' });
  expect(page?.suggested).toEqual([
    { kind: 'faction', value: 'Emperor', id: 'Emperor' },
    { kind: 'language', value: 'French', id: 'French' },
  ]);
  expect(page?.video.factions).toEqual(['Fremen']);

  const queue = await admin.query(api.videos.reviewQueue, {});
  const faction = queue.suggestions.find((row) => row.kind === 'faction')!;
  const language = queue.suggestions.find((row) => row.kind === 'language')!;
  await expect(
    viewer.mutation(api.videos.answerSuggestion, { suggestionId: faction.id, accept: true })
  ).rejects.toThrow();
  await admin.mutation(api.videos.answerSuggestion, { suggestionId: faction.id, accept: true });
  await admin.mutation(api.videos.answerSuggestion, { suggestionId: language.id, accept: false });
  const after = await t.query(api.videos.watch, { sourceId: 'teFtMnO17_s' });
  expect(after?.video).toMatchObject({ factions: ['Fremen', 'Emperor'], language: 'English' });
  expect(after?.suggested).toEqual([]);
});

test('naming the language the video already has takes a wrong language suggestion back', async () => {
  const { t, viewer, poster, videoId } = await posted();
  await viewer.mutation(api.videos.suggest, { videoId, kind: 'language', value: 'Polish' });
  await poster.mutation(api.videos.suggest, { videoId, kind: 'language', value: 'English' });
  expect((await t.query(api.videos.watch, { sourceId: 'teFtMnO17_s' }))?.suggested).toEqual([]);
});

test('the daily suggestion budget counts suggestions made, not the ones still open', async () => {
  const { viewer, videoId } = await posted();
  for (let index = 0; index < 20; index++) {
    await viewer.mutation(api.videos.suggest, { videoId, kind: 'language', value: 'German' });
    await viewer.mutation(api.videos.suggest, { videoId, kind: 'language', value: 'French' });
  }
  await expect(viewer.mutation(api.videos.suggest, { videoId, kind: 'language', value: 'German' })).rejects.toThrow(
    'enough suggestions'
  );
});

test('an admin removing a video takes its flags and suggestions with it', async () => {
  const { t, viewer, admin, videoId } = await posted();
  await viewer.mutation(api.videos.flag, { videoId, reason: 'Offensive' });
  await viewer.mutation(api.videos.suggest, { videoId, kind: 'ruleset', value: 'KISS' });
  await admin.mutation(api.videos.remove, { videoId });
  expect(await t.query(api.videos.watch, { sourceId: 'teFtMnO17_s' })).toBeNull();
  const left = await t.run(async (ctx) => [
    ...(await ctx.db.query('video_flags').collect()),
    ...(await ctx.db.query('video_suggestions').collect()),
  ]);
  expect(left).toEqual([]);
});

test('one person posts a bounded number of videos a day', async () => {
  const { poster } = await people();
  for (let index = 0; index < 10; index++) {
    await poster.mutation(api.videos.post, {
      ...details,
      link: `https://youtu.be/aaaaaaaaa${String(index).padStart(2, '0')}`,
    });
  }
  await expect(poster.mutation(api.videos.post, { ...details, link: 'https://youtu.be/bbbbbbbbbbb' })).rejects.toThrow(
    'enough videos'
  );
});

test("a posted YouTube video's picture is copied to our storage, stepping down from the sizes YouTube lacks", async () => {
  vi.useFakeTimers();
  vi.stubEnv('USER_IMAGE_INGEST_BASE_URL', 'https://worker.test');
  vi.stubEnv('USER_IMAGE_PUBLIC_BASE_URL', 'https://dune.zone');
  try {
    const { t, poster } = await people();
    const key = `${'a'.repeat(64)}.jpg`;
    const asked: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
        const body = JSON.parse(init?.body as string) as { token: string; source_url: string };
        /* Copies other tests scheduled may land on this stub too; only this test's video counts. */
        if (!body.source_url.includes('thumbnail01')) {
          return Response.json({ error: 'Not this test' }, { status: 422 });
        }
        asked.push(body.source_url);
        if (!body.source_url.includes('hqdefault')) {
          return Response.json({ error: 'The image could not be fetched' }, { status: 422 });
        }
        expect(await t.query(api.ingestTokens.check, { token: body.token, now: Date.now() })).toEqual({
          valid: true,
          kind: 'video_thumbnail',
        });
        const result = { url: `https://dune.zone/user-images/${key}`, width: 320, height: 180 };
        expect(await t.mutation(api.ingestTokens.consume, { token: body.token, result, r2_keys: [key] })).toEqual({
          ok: true,
        });
        return Response.json({ ok: true });
      })
    );
    await poster.mutation(api.videos.post, { ...details, link: 'https://youtu.be/thumbnail01' });
    vi.advanceTimersByTime(1);
    await t.finishInProgressScheduledFunctions();
    expect(asked).toEqual([
      'https://i.ytimg.com/vi/thumbnail01/maxresdefault.jpg',
      'https://i.ytimg.com/vi/thumbnail01/sddefault.jpg',
      'https://i.ytimg.com/vi/thumbnail01/hqdefault.jpg',
    ]);
    const page = await t.query(api.videos.watch, { sourceId: 'thumbnail01' });
    expect(page?.video.thumbnailUrl).toBe(`https://dune.zone/user-images/${key}`);
    /* Nothing left to copy, so a second run asks for nothing. */
    await t.action(internal.videoThumbnails.copy, { videoId: page!.video.id });
    expect(asked).toHaveLength(3);
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.useRealTimers();
  }
});

test('an id that already belongs to a video from the other source is refused, not mistaken for it', async () => {
  const { poster } = await people();
  await poster.mutation(api.videos.post, { ...details, link: 'https://youtu.be/12345678901' });
  await expect(
    poster.mutation(api.videos.post, { ...details, link: 'https://www.twitch.tv/videos/12345678901' })
  ).rejects.toThrow(/already uses this address/);
});

test('a language suggestion replaces the open one even when the video has all the suggestions it takes', async () => {
  const { t, viewer, videoId } = await posted();
  await t.run(async (ctx) => {
    const video = (await ctx.db.get('videos', videoId))!;
    const waiting = { video_id: videoId, suggested_by: video.posted_by, created_at: Date.now() };
    await ctx.db.insert('video_suggestions', { ...waiting, kind: 'language', value: 'German' });
    for (let nth = 0; nth < 19; nth += 1) {
      await ctx.db.insert('video_suggestions', { ...waiting, kind: 'faction', value: `Faction ${nth}` });
    }
  });
  await viewer.mutation(api.videos.suggest, { videoId, kind: 'language', value: 'French' });
  await expect(viewer.mutation(api.videos.suggest, { videoId, kind: 'ruleset', value: 'KISS' })).rejects.toThrow(
    /enough suggestions/
  );
  const languages = await t.run(async (ctx) =>
    (await ctx.db.query('video_suggestions').collect()).filter((row) => row.kind === 'language').map((row) => row.value)
  );
  expect(languages).toEqual(['French']);
});

test('an admin keeping a video clears more flags than one batch holds', async () => {
  vi.useFakeTimers();
  try {
    const { t, viewer, poster, admin, videoId } = await posted();
    await t.run(async (ctx) => {
      const video = (await ctx.db.get('videos', videoId))!;
      for (let nth = 0; nth < 1001; nth += 1) {
        await ctx.db.insert('video_flags', {
          video_id: videoId,
          flagged_by: video.posted_by,
          reason: 'Offensive',
          created_at: Date.now(),
          round: 0,
        });
      }
      await ctx.db.patch(videoId, { open_flags: 1001 });
    });
    await admin.mutation(api.videos.keep, { videoId, seen: 0 });
    expect(await t.run(async (ctx) => (await ctx.db.query('video_flags').collect()).length)).toBe(1);
    /* A flag made in the same instant as the admin's answer, before the rest is cleared, is a new one and stays. */
    await viewer.mutation(api.videos.flag, { videoId, reason: 'Offensive' });
    /* So is one from somebody whose answered flag still waits to be cleared. */
    expect(await poster.query(api.videos.viewerFlagged, { sourceId: 'teFtMnO17_s' })).toBe(false);
    await poster.mutation(api.videos.flag, { videoId, reason: 'Not about Dune' });
    expect((await admin.query(api.videos.reviewQueue, {})).flagged[0]?.reasons).toEqual([
      'Not about Dune',
      'Offensive',
    ]);
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const left = await t.run(async (ctx) => await ctx.db.query('video_flags').collect());
    expect(left.map((row) => row.round)).toEqual([1, 1]);
    expect((await t.query(api.videos.watch, { sourceId: 'teFtMnO17_s' }))?.video.review).toBe('flagged');
  } finally {
    vi.useRealTimers();
  }
});

test('a video nobody has reviewed waits in the admin queue until it is kept', async () => {
  const { admin, videoId } = await posted();
  const waiting = await admin.query(api.videos.reviewQueue, {});
  expect(waiting.fresh.map((entry) => entry.video.id)).toEqual([videoId]);
  await admin.mutation(api.videos.keep, { videoId, seen: 0 });
  expect((await admin.query(api.videos.reviewQueue, {})).fresh).toEqual([]);
});

test('keeping a video is refused when its flags changed after the admin looked', async () => {
  const { admin, viewer, videoId } = await posted();
  const seen = async () => {
    const queue = await admin.query(api.videos.reviewQueue, {});
    return [...queue.flagged, ...queue.fresh][0].seen;
  };
  const unflagged = await seen();
  await viewer.mutation(api.videos.flag, { videoId, reason: 'Offensive' });
  await expect(admin.mutation(api.videos.keep, { videoId, seen: unflagged })).rejects.toThrow(/flagged again/);
  /* One admin's page shows one flag; another admin answers it and a new flag arrives, so the count is one again. */
  const stale = await seen();
  await admin.mutation(api.videos.keep, { videoId, seen: stale });
  await viewer.mutation(api.videos.flag, { videoId, reason: 'Offensive' });
  await expect(admin.mutation(api.videos.keep, { videoId, seen: stale })).rejects.toThrow(/flagged again/);
  await admin.mutation(api.videos.keep, { videoId, seen: await seen() });
  expect((await admin.query(api.videos.reviewQueue, {})).flagged).toEqual([]);
});

test('one account can flag only so many videos in a row', async () => {
  const { t, viewer, videoId } = await posted();
  const others = await t.run(async (ctx) => {
    const video = (await ctx.db.get('videos', videoId))!;
    const { _id, _creationTime, ...copy } = video;
    const ids = [];
    for (let nth = 0; nth < 10; nth += 1) {
      ids.push(await ctx.db.insert('videos', { ...copy, source_id: `copy-${nth}` }));
    }
    return ids;
  });
  for (const other of others) {
    await viewer.mutation(api.videos.flag, { videoId: other, reason: 'Offensive' });
  }
  await expect(viewer.mutation(api.videos.flag, { videoId, reason: 'Offensive' })).rejects.toThrow(/Try again later/);
});

test('flags that arrive together share one later try of the email', async () => {
  const { t } = await posted();
  expect(await t.mutation(internal.videos.admitAlertRetry, {})).toBe(true);
  expect(await t.mutation(internal.videos.admitAlertRetry, {})).toBe(false);
});

test('several factions are suggested at once, all of them or none', async () => {
  const { t, viewer, videoId } = await posted();
  const suggest = (value: string[]) => viewer.mutation(api.videos.suggest, { videoId, kind: 'faction', value });
  await suggest(['Emperor', 'Fremen', 'Harkonnen', 'Emperor']);
  await suggest(['Harkonnen', 'Atreides']);
  const suggested = async () =>
    (await t.query(api.videos.watch, { sourceId: 'teFtMnO17_s' }))?.suggested.map(({ value }) => value);
  expect(await suggested()).toEqual(['Emperor', 'Harkonnen', 'Atreides']);
  await expect(suggest([])).rejects.toThrow('Pick');
  await expect(suggest(['Not a faction'])).rejects.toThrow('list');
  await t.run(async (ctx) => {
    const { posted_by } = (await ctx.db.get('videos', videoId))!;
    for (let nth = 0; nth < 16; nth += 1) {
      const waiting = { video_id: videoId, suggested_by: posted_by, created_at: 1 };
      await ctx.db.insert('video_suggestions', { ...waiting, kind: 'ruleset', value: `Gone ${nth}` });
    }
  });
  await expect(suggest(['Bene Gesserit', 'Spacing Guild'])).rejects.toThrow(/enough suggestions/);
  expect(await suggested()).toEqual(['Emperor', 'Harkonnen', 'Atreides']);
});

test('a Ruleset tag is a live Ruleset, one of the first names, or Other', async () => {
  const { t, viewer, poster, videoId } = await posted();
  const [gf9, retired] = await t.run(async (ctx) => {
    const { posted_by } = (await ctx.db.get('videos', videoId))!;
    const ruleset = (name: string, slug: string, is_deleted: boolean) =>
      ctx.db.insert('rulesets', {
        name,
        slug,
        about: '',
        created_at: '',
        updated_at: '',
        owner_id: posted_by,
        group_id: null,
        is_deleted,
      });
    return [await ruleset('GF9 classic', 'gf9', false), await ruleset('Retired', 'retired', true)];
  });
  const tags = async () => (await t.query(api.videos.watch, { sourceId: 'teFtMnO17_s' }))?.video.rulesetTags;
  /* The video was posted with the name alone, and follows the Ruleset now at that address. */
  expect(await tags()).toEqual([{ id: gf9, name: 'GF9 classic' }]);
  await viewer.mutation(api.videos.suggest, { videoId, kind: 'ruleset', value: [gf9, 'KISS', 'Other', retired] });
  const page = await t.query(api.videos.watch, { sourceId: 'teFtMnO17_s' });
  expect(page?.suggested.map(({ value }) => value)).toEqual(['KISS', 'Other']);
  const choices = async (q: string) =>
    (await t.query(api.rulesets.choices, { q, paginationOpts: { numItems: 5, cursor: null } })).page;
  expect((await choices('')).map(({ name }) => name)).toEqual(['GF9 classic']);
  await t.run((ctx) => repairCatalogueEntry(ctx, 'ruleset', gf9));
  expect((await choices('classic')).map(({ id }) => id)).toEqual([gf9]);
  expect(await choices('retired')).toEqual([]);
  await poster.mutation(api.videos.post, {
    ...details,
    link: 'https://youtu.be/hiofWvad3vQ',
    rulesets: [gf9, 'GF9', retired],
  });
  const second = await t.query(api.videos.watch, { sourceId: 'hiofWvad3vQ' });
  expect(second?.video.rulesets).toEqual(['GF9 classic']);
  /* A rename leaves the old address behind, and the tags by the first names follow it. */
  await t.run(async (ctx) => {
    await recordFormerSlug(ctx, { kind: 'ruleset', scope: '', slug: 'gf9', record_id: gf9 });
    await ctx.db.patch('rulesets', gf9, { name: 'GF9 renamed', slug: 'gf9-renamed' });
  });
  expect(await tags()).toEqual([{ id: gf9, name: 'GF9 renamed' }]);
});

test('the players of a game are named by profile, and their profiles show it once an admin has reviewed it', async () => {
  const { t, viewer, admin, poster } = await people();
  const [posterProfile, viewerProfile] = await t.run(async (ctx) => {
    const users = await ctx.db.query('users').collect();
    const profile = async (name: string) => {
      const user = users.find((row) => row.name === name)!;
      const times = { created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' };
      const slug = name.toLowerCase();
      return await ctx.db.insert('profiles', {
        ...times,
        user_id: user._id,
        username: name,
        slug,
        account_state: 'active',
      });
    };
    return [await profile('Poster'), await profile('Viewer')];
  });
  const sourceId = 'hiofWvad3vQ';
  const play = { ...details, link: `https://youtu.be/${sourceId}`, category: 'play' as const };
  await poster.mutation(api.videos.post, { ...play, players: [posterProfile, 'nobody', posterProfile] });
  const page = async () => (await t.query(api.videos.watch, { sourceId }))!;
  const videoId = (await page()).video.id;
  expect((await page()).players).toEqual([{ id: posterProfile, slug: 'poster', name: 'Poster', image: null }]);

  await viewer.mutation(api.videos.suggest, { videoId, kind: 'player', value: [viewerProfile, posterProfile] });
  expect((await page()).suggested).toEqual([{ kind: 'player', value: 'Viewer', id: viewerProfile }]);
  const played = async (slug: string) =>
    (await t.query(api.profiles.pageBySlug, { slug })).playedVideos.map((video) => video.sourceId);
  expect(await played('poster')).toEqual([]);

  const queue = await admin.query(api.videos.reviewQueue, {});
  await admin.mutation(api.videos.keep, { videoId, seen: queue.fresh[0].seen });
  expect(await played('poster')).toEqual([sourceId]);
  /* A suggested player is not a player until an admin accepts it. */
  expect(await played('viewer')).toEqual([]);
  await admin.mutation(api.videos.answerSuggestion, { suggestionId: queue.suggestions[0].id, accept: true });
  expect(await played('viewer')).toEqual([sourceId]);
  expect((await page()).players.map(({ name }) => name)).toEqual(['Poster', 'Viewer']);

  await t.run(async (ctx) => {
    for (let nth = 0; nth < 97; nth += 1) {
      const user_id = await ctx.db.insert('users', {});
      await ctx.db.insert('video_players', { video_id: videoId, user_id, created_at: 1 });
    }
  });
  await t.run((ctx) => addVideoPlayers(ctx, videoId, [viewerProfile]));
  await t.run(async (ctx) => {
    const user_id = await ctx.db.insert('users', {});
    await ctx.db.insert('video_players', { video_id: videoId, user_id, created_at: 1 });
  });
  const times = { created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' };
  const oneMore = await t.run(async (ctx) =>
    ctx.db.insert('profiles', {
      ...times,
      user_id: await ctx.db.insert('users', {}),
      username: 'Late',
      slug: 'late',
      account_state: 'active',
    })
  );
  await expect(t.run((ctx) => addVideoPlayers(ctx, videoId, [oneMore]))).rejects.toThrow('at most 100 players');

  await admin.mutation(api.videos.remove, { videoId });
  expect(await played('viewer')).toEqual([]);
  expect(await t.run((ctx) => ctx.db.query('video_players').collect())).toEqual([]);
});

test('only a video of a game has players', async () => {
  const { viewer, videoId } = await posted();
  await expect(viewer.mutation(api.videos.suggest, { videoId, kind: 'player', value: ['anyone'] })).rejects.toThrow(
    'Only a video of a game'
  );
});
