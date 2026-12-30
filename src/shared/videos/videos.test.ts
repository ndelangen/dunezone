import { expect, test } from 'vite-plus/test';

import { isVideoDay, isVideoSuggestionValue, parseVideoLink, videoSourceUrl } from './videos';

test.each([
  ['https://www.youtube.com/watch?v=teFtMnO17_s', 'teFtMnO17_s'],
  ['https://youtu.be/teFtMnO17_s?t=30', 'teFtMnO17_s'],
  ['https://m.youtube.com/watch?v=teFtMnO17_s&list=x', 'teFtMnO17_s'],
  ['https://www.youtube.com/embed/teFtMnO17_s', 'teFtMnO17_s'],
  ['https://www.youtube.com/live/teFtMnO17_s', 'teFtMnO17_s'],
  ['  https://youtube.com/shorts/teFtMnO17_s  ', 'teFtMnO17_s'],
])('reads a YouTube link: %s', (link, id) => {
  expect(parseVideoLink(link)).toEqual({ source: 'youtube', sourceId: id });
});

test('reads a Twitch recording and refuses a channel', () => {
  expect(parseVideoLink('https://www.twitch.tv/videos/1234567890')).toEqual({
    source: 'twitch',
    sourceId: '1234567890',
  });
  expect(parseVideoLink('https://www.twitch.tv/somechannel')).toBeNull();
});

test.each([
  'not a link',
  'javascript:alert(1)',
  'https://example.com/watch?v=teFtMnO17_s',
  'https://youtube.com.evil.example/watch?v=teFtMnO17_s',
  'https://www.youtube.com/watch?v=short',
  'https://www.youtube.com/watch',
])('refuses %s', (link) => {
  expect(parseVideoLink(link)).toBeNull();
});

test('a link round-trips through its source address', () => {
  const link = { source: 'twitch', sourceId: '1234567890' } as const;
  expect(parseVideoLink(videoSourceUrl(link))).toEqual(link);
});

test('a suggestion only takes a value of its kind', () => {
  expect(isVideoSuggestionValue('faction', 'Fremen')).toBe(true);
  expect(isVideoSuggestionValue('faction', 'German')).toBe(false);
  expect(isVideoSuggestionValue('language', 'German')).toBe(true);
  expect(isVideoSuggestionValue('ruleset', 'KISS')).toBe(true);
});

test('a recording date is a real calendar day', () => {
  expect(isVideoDay('2024-02-29')).toBe(true);
  expect(isVideoDay('2024-13-01')).toBe(false);
  expect(isVideoDay('yesterday')).toBe(false);
});
