import { defaultParseSearch, defaultStringifySearch } from '@tanstack/react-router';
import { expect, test } from 'vite-plus/test';

import { isVideoPageId } from './videoPages';
import {
  VIDEO_LANGUAGES,
  guessVideoLanguage,
  isVideoDay,
  isVideoLanguage,
  parseVideoLink,
  videoSourceUrl,
  videoPageSearch,
} from './videos';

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

test('a video is listed in one of a hundred languages, or in another one', () => {
  expect(new Set(VIDEO_LANGUAGES).size).toBe(101);
  expect(isVideoLanguage('Swedish')).toBe(true);
  expect(isVideoLanguage('Another language')).toBe(true);
  expect(isVideoLanguage('Fremen')).toBe(false);
});

test('a recording date is a real calendar day', () => {
  expect(isVideoDay('2024-02-29')).toBe(true);
  expect(isVideoDay('2024-13-01')).toBe(false);
  expect(isVideoDay('2023-02-29')).toBe(false);
  expect(isVideoDay('2024-02-31')).toBe(false);
  expect(isVideoDay('yesterday')).toBe(false);
});

test.each([
  ["Let's play: DUNE - Brettspiel German 6 Personen full gameplay, Runde 1 mit Regeln und Erklärung", 'German'],
  ['Dune - Basic Rules: How to Play and Tips', 'English'],
  ['Dune Board Game, first look at box, and contents!', 'English'],
  ['MCDM Plays Dune - Round 1', 'English'],
  ['Dune : les règles du jeu expliquées, comment jouer une partie', 'French'],
  ['Dune: cómo jugar, reglas del juego de mesa', 'Spanish'],
  ['Dune: come si gioca, le regole del gioco da tavolo', 'Italian'],
  ['Diuna: zasady gry planszowej, jak grać', 'Polish'],
  ['Dune: hoe speel je het bordspel, uitleg van de regels', 'Dutch'],
  ['Dune', 'English'],
])('guesses the language of "%s" as %s', (title, language) => {
  expect(guessVideoLanguage(title)).toBe(language);
});

test.each(['teFtMnO17_s', '2301234567', '01234567', '12345678901'])(
  'the page of video %s keeps one plain address through the router, which the server render accepts',
  (sourceId) => {
    const address = defaultStringifySearch(videoPageSearch(sourceId));
    const read = (defaultParseSearch(address) as { v: string | number }).v;
    expect(String(read)).toBe(sourceId);
    expect(address).toBe(`?v=${sourceId}`);
    expect(isVideoPageId(sourceId)).toBe(true);
  }
);
