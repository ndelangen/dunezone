import { afterEach, expect, test, vi } from 'vite-plus/test';

import { api, internal } from './_generated/api';
import { applicationTest } from './application.test.fixture';
import { STARTER_CHANNELS } from './lib/starterChannels';

const details = {
  link: 'https://www.twitch.tv/Eichmal',
  name: ' Eichmal ',
  about: '',
  makes: ['play' as const],
  languages: ['English'],
  person: null,
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function people() {
  const t = applicationTest();
  const ids = await t.run(async (ctx) => {
    const viewer = await ctx.db.insert('users', { account_state: 'active', name: 'Viewer', isAdmin: false });
    const admin = await ctx.db.insert('users', { account_state: 'active', name: 'Admin', isAdmin: true });
    const at = '2026-01-01T00:00:00Z';
    const profile = await ctx.db.insert('profiles', {
      user_id: viewer,
      username: 'Viewer',
      slug: 'viewer',
      account_state: 'active',
      created_at: at,
      updated_at: at,
    });
    return { viewer, admin, profile };
  });
  return {
    t,
    profile: ids.profile,
    viewer: t.withIdentity({ subject: ids.viewer }),
    admin: t.withIdentity({ subject: ids.admin }),
  };
}

test('an added channel shows at once, waits for review, and is listed only once', async () => {
  const { t, viewer, admin, profile } = await people();
  await expect(t.mutation(api.videoChannels.add, details)).rejects.toThrow();
  await expect(viewer.mutation(api.videoChannels.add, { ...details, person: profile })).resolves.toEqual({
    existed: false,
  });
  await expect(viewer.mutation(api.videoChannels.add, { ...details, link: 'twitch.tv/eichmal' })).resolves.toEqual({
    existed: true,
  });
  const listed = await t.query(api.videoChannels.list, {});
  expect(listed).toMatchObject([
    {
      name: 'Eichmal',
      url: 'https://www.twitch.tv/eichmal',
      about: null,
      dedicated: false,
      reviewed: false,
      /* Anyone may name a person, so the page names nobody before an admin has looked. */
      person: null,
    },
  ]);
  const [{ id: channelId }] = listed;
  await expect(viewer.query(api.videoChannels.forEditing, { channelId })).rejects.toThrow();
  expect(await admin.query(api.videoChannels.forEditing, { channelId })).toMatchObject({ person: { slug: 'viewer' } });
  expect(await admin.query(api.videoChannels.forEditing, { channelId: 'gone' })).toBeNull();
  const { channels } = await admin.query(api.videos.reviewQueue, {});
  expect(channels.fresh).toMatchObject([
    { channel: { name: 'Eichmal', person: { slug: 'viewer' } }, addedBy: 'Viewer' },
  ]);
  await admin.mutation(api.videoChannels.approve, { channelId });
  expect(await t.query(api.videoChannels.list, {})).toMatchObject([{ person: { slug: 'viewer' } }]);
});

test('a channel is refused when its address or details are wrong', async () => {
  const { viewer } = await people();
  const add = (change: Partial<typeof details>) => viewer.mutation(api.videoChannels.add, { ...details, ...change });
  await expect(add({ link: 'https://www.twitch.tv/videos/1234567' })).rejects.toThrow(
    'not a YouTube or Twitch channel'
  );
  await expect(add({ name: ' ' })).rejects.toThrow('needs a name');
  await expect(add({ languages: ['Klingon'] })).rejects.toThrow('language');
});

test('only an admin approves, corrects and removes a channel', async () => {
  const { t, viewer, admin } = await people();
  await viewer.mutation(api.videoChannels.add, details);
  const [{ id: channelId }] = await t.query(api.videoChannels.list, {});
  const { link: _, ...rest } = details;
  const correction = { ...rest, channelId, dedicated: true, about: 'Streams Dune every week.' };
  await expect(viewer.mutation(api.videoChannels.approve, { channelId })).rejects.toThrow();
  await expect(viewer.mutation(api.videoChannels.save, correction)).rejects.toThrow();
  await expect(viewer.mutation(api.videoChannels.remove, { channelId })).rejects.toThrow();

  await admin.mutation(api.videoChannels.approve, { channelId });
  expect((await admin.query(api.videos.reviewQueue, {})).channels.fresh).toEqual([]);
  await admin.mutation(api.videoChannels.save, correction);
  expect(await t.query(api.videoChannels.list, {})).toMatchObject([
    { dedicated: true, about: 'Streams Dune every week.', reviewed: true },
  ]);
  /* An emptied description leaves the channel without one. */
  await admin.mutation(api.videoChannels.save, { ...correction, about: '' });
  expect(await t.query(api.videoChannels.list, {})).toMatchObject([{ about: null }]);
  await admin.mutation(api.videoChannels.remove, { channelId });
  expect(await t.query(api.videoChannels.list, {})).toEqual([]);
});

test('an admin lists the starter channels once, in order and already reviewed', async () => {
  const { t, viewer, admin } = await people();
  await expect(viewer.mutation(api.videoChannels.addStarterChannels, {})).rejects.toThrow();
  const added = { added: STARTER_CHANNELS.length };
  await expect(admin.mutation(api.videoChannels.addStarterChannels, {})).resolves.toEqual(added);
  const listed = await t.query(api.videoChannels.list, {});
  expect(listed.map(({ name }) => name)).toEqual(STARTER_CHANNELS.map(({ name }) => name));
  expect(listed.every(({ reviewed }) => reviewed)).toBe(true);
  expect((await admin.query(api.videos.reviewQueue, {})).channels).toEqual({ fresh: [], starter: 0 });
  await expect(admin.mutation(api.videoChannels.addStarterChannels, {})).resolves.toEqual({ added: 0 });
});

test('a starter channel names the person behind it when their profile is here', async () => {
  const { t, admin, profile } = await people();
  await t.run(async (ctx) => await ctx.db.patch('profiles', profile, { slug: 'eichmal' }));
  await admin.mutation(api.videoChannels.addStarterChannels, {});
  const named = (await t.query(api.videoChannels.list, {})).filter(({ person }) => person !== null);
  expect(named).toMatchObject([{ name: 'eichmal', person: { slug: 'eichmal' } }]);
});

test("the picture on a new channel's own page is copied to our storage, and only that copy is shown", async () => {
  const { t, viewer } = await people();
  /* Under an address of its own, since pictures other tests left to be copied may ask the same fetch. */
  await viewer.mutation(api.videoChannels.add, { ...details, link: 'twitch.tv/picture_test' });
  const [{ id: channelId }] = await t.query(api.videoChannels.list, {});
  vi.stubEnv('USER_IMAGE_INGEST_BASE_URL', 'https://images.example.com');
  const copied = `https://dune.zone/user-images/${'a'.repeat(64)}.jpg`;
  vi.stubGlobal('fetch', async (address: string, init?: RequestInit) => {
    if (address === 'https://www.twitch.tv/picture_test') {
      const picture = 'https://static-cdn.jtvnw.net/jtv_user_pictures/eichmal.png';
      return new Response(
        `<meta property="og:title" content="eichmal - Twitch"><meta property="og:image" content="${picture}">`
      );
    }
    if (!address.startsWith('https://images.example.com/')) {
      return new Response(null, { status: 404 });
    }
    const { token } = JSON.parse(init?.body as string) as { token: string };
    const answer = await t.mutation(api.ingestTokens.consume, {
      token,
      result: { url: copied, width: 300, height: 300 },
      r2_keys: [`${'a'.repeat(64)}.jpg`],
    });
    return answer.ok ? Response.json(answer) : Response.json({ error: answer.reason }, { status: 409 });
  });
  await t.action(internal.videoChannelPage.copyPictures, { channelId });
  expect(await t.query(api.videoChannels.list, {})).toMatchObject([{ avatarUrl: copied, bannerUrl: null }]);
});
