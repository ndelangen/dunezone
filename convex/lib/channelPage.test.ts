import { expect, test } from 'vite-plus/test';

import { isChannelPicture, readChannelPage } from './channelPage';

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
