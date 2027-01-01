import { afterEach, expect, test, vi } from 'vite-plus/test';

import { fetchChannelPage, isChannelPicture, readChannelPage } from './channelPage';

const page = (tags: Record<string, string>) =>
  `<html><head><title>x</title>${Object.entries(tags)
    .map(([name, content]) => `<meta property="og:${name}" content="${content}">`)
    .join('')}</head></html>`;

test("reads a YouTube channel's name, words and a small enough picture", () => {
  expect(
    readChannelPage(
      page({
        title: 'Shut Up &amp; Sit Down',
        description: 'Board games&#39; \n reviews',
        image: 'https://yt3.googleusercontent.com/abc=s900-c-k-c0x00ffffff-no-rj',
      })
    )
  ).toEqual({
    name: 'Shut Up & Sit Down',
    about: "Board games' reviews",
    picture: 'https://yt3.googleusercontent.com/abc=s240-c-k-c0x00ffffff-no-rj',
  });
});

test('reads a Twitch channel, with its attributes the other way round and no words of its own', () => {
  const html =
    '<meta content="eichmal - Twitch" property="og:title"/><meta content="eichmal streams live on Twitch! Check out their videos" property="og:description"/>';
  expect(readChannelPage(html)).toEqual({ name: 'eichmal', about: '', picture: null });
});

test('a page that names nobody, or only its source, is no channel', () => {
  expect(readChannelPage('<html></html>')).toBeNull();
  expect(readChannelPage(page({ title: 'Twitch' }))).toBeNull();
  expect(readChannelPage(page({ title: 'Odd &#9999999;' }))?.name).toBe('Odd');
});

test("only the sources' own picture servers count", () => {
  expect(isChannelPicture('https://static-cdn.jtvnw.net/jtv_user_pictures/a.png')).toBe(true);
  expect(isChannelPicture('http://yt3.ggpht.com/a')).toBe(false);
  expect(isChannelPicture('https://yt3.ggpht.com.example.com/a')).toBe(false);
  expect(isChannelPicture('')).toBe(false);
});

test("keeps a channel's own words and drops the sentence Twitch adds", () => {
  const said = (description: string) => readChannelPage(page({ title: 'JayCyrZak - Twitch', description }))?.about;
  const added = 'JayCyrZak streams live on Twitch! Check out their videos, sign up to chat, and join their community.';
  expect(said(`Dune Board Game Player — JayCyrZak ${added.slice(10)}`)).toBe('Dune Board Game Player');
  expect(said(added)).toBe('');
});

test('cuts long words about a channel between two words', () => {
  const about = readChannelPage(page({ title: 'A channel', description: 'spice '.repeat(80) }))!.about;
  expect(about.length).toBeLessThanOrEqual(300);
  expect(about).toMatch(/ spice…$/);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

test('asks again when a page comes without its tags, and stops when the source says who is there', async () => {
  const link = { source: 'twitch', path: 'eichmal' } as const;
  const answers = [new Response('<title>Twitch</title>'), new Response(page({ title: 'eichmal - Twitch' }))];
  const ask = vi.fn(async () => answers.shift()!);
  vi.stubGlobal('fetch', ask);
  expect((await fetchChannelPage(link, 0))?.name).toBe('eichmal');
  expect(ask).toHaveBeenCalledTimes(2);

  const nobody = vi.fn(async () => new Response(page({ title: 'Twitch' })));
  vi.stubGlobal('fetch', nobody);
  expect(await fetchChannelPage(link, 0)).toBeNull();
  expect(nobody).toHaveBeenCalledTimes(1);

  const blank = vi.fn(async () => new Response('<title>Twitch</title>'));
  vi.stubGlobal('fetch', blank);
  expect(await fetchChannelPage(link, 0)).toBeNull();
  expect(blank).toHaveBeenCalledTimes(3);
});
