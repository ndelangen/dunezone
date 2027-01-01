import { expect, test } from 'vite-plus/test';

import { channelDetailsSchema, channelKey, channelUrl, parseChannelLink } from './channels';

test.each([
  ['https://www.twitch.tv/Eichmal', 'twitch', 'eichmal'],
  ['twitch.tv/eichmal/about', 'twitch', 'eichmal'],
  ['https://m.youtube.com/@Jaded_AF/videos?view=0', 'youtube', '@Jaded_AF'],
  ['https://www.youtube.com/channel/UCabcdefghijklmnopqrstuv', 'youtube', 'channel/UCabcdefghijklmnopqrstuv'],
  ['https://youtube.com/c/GaleForceNine', 'youtube', 'c/GaleForceNine'],
  ['https://youtube.com/@%C3%A9toile', 'youtube', '@étoile'],
])('reads %s as a channel', (link, source, path) => {
  expect(parseChannelLink(link)).toEqual({ source, path });
});

test.each([
  'https://www.youtube.com/watch?v=teFtMnO17_s',
  'https://www.youtube.com/',
  'https://www.youtube.com/constructor/name',
  'https://www.youtube.com/@%E0%A4%A',
  'https://www.twitch.tv/videos/1234567',
  'https://www.twitch.tv/directory',
  'https://twitch.tv.example.com/eichmal',
  'javascript://twitch.tv/eichmal',
  'not a link at all',
  '',
])('refuses %s', (link) => {
  expect(parseChannelLink(link)).toBeNull();
});

test('a channel has one address and one key, however it was typed', () => {
  const typed = [parseChannelLink('youtube.com/@Jaded_AF')!, parseChannelLink('https://youtube.com/@jaded_af')!];
  expect(new Set(typed.map(channelKey)).size).toBe(1);
  expect(channelUrl(typed[0])).toBe('https://www.youtube.com/@Jaded_AF');
  expect(parseChannelLink(channelUrl({ source: 'youtube', path: '@étoile' }))?.path).toBe('@étoile');
});

test('a channel needs a name, something it makes and a language from the list', () => {
  const details = { name: ' Eichmal ', about: '', makes: ['play', 'play'], languages: ['English'] };
  expect(channelDetailsSchema.parse(details)).toEqual({ ...details, name: 'Eichmal', makes: ['play'] });
  for (const broken of [{ name: ' ' }, { makes: [] }, { languages: [] }, { languages: ['Klingon'] }]) {
    expect(channelDetailsSchema.safeParse({ ...details, ...broken }).success).toBe(false);
  }
});
