import { z } from 'zod';

import { SPOKEN_LANGUAGES } from './languages';

/*
 * What the videos section means by its words, shared by the backend and the pages.
 * A video is a link to YouTube or Twitch that someone posted: the site stores what it is about, never the video itself.
 */

export const VIDEO_CATEGORIES = ['teaching', 'analysis', 'announcement', 'play'] as const;
export type VideoCategory = (typeof VIDEO_CATEGORIES)[number];

/* The kind of video that has players: a game being played. */
export const PLAYERS_CATEGORY: VideoCategory = 'play';

export const VIDEO_SOURCES = ['youtube', 'twitch'] as const;
export type VideoSource = (typeof VIDEO_SOURCES)[number];

/*
 * The names the starter list and the first posts tag factions and Rulesets with, and the address each one's page has on the site.
 * A tag picked since then holds the id of the Faction or Ruleset itself.
 */
export const NAMED_VIDEO_FACTIONS: Readonly<Record<string, string>> = {
  Atreides: 'house-atreides',
  'Bene Gesserit': 'bene-gesserit',
  Emperor: 'emperor',
  Fremen: 'fremen',
  Harkonnen: 'house-harkonnen',
  'Spacing Guild': 'spacing-guild',
};
export const NAMED_VIDEO_RULESETS: Readonly<Record<string, string>> = {
  GF9: 'gf9',
  'GF9 2.0': 'gf9-2-0',
  Dreamrules: 'dreamrules',
  KISS: 'kiss',
};
/* The Ruleset tag for a video whose rules are not on the site. */
export const OTHER_RULESET = 'Other';

/* How many factions, Rulesets or players one post or one suggestion may name. */
export const VIDEO_TAGS_MAX = 12;

/* Every language a video can be listed in; "Another language" refuses nobody whose language the list lacks. */
export const VIDEO_LANGUAGES = [...SPOKEN_LANGUAGES, 'Another language'] as const;

export const VIDEO_FLAG_REASONS = [
  'Not about Dune',
  'Wrong category or details',
  'Spam or advertising',
  'Offensive',
] as const;

/* What a viewer may suggest about a video someone else posted. */
export const VIDEO_SUGGESTION_KINDS = ['language', 'ruleset', 'faction', 'player'] as const;
export type VideoSuggestionKind = (typeof VIDEO_SUGGESTION_KINDS)[number];

export const VIDEO_NOTE_MAX = 400;
export const VIDEO_TITLE_MAX = 200;

const member = <T extends string>(values: readonly T[], value: string): value is T =>
  (values as readonly string[]).includes(value);

/** Whether a video can be listed in this language. */
export const isVideoLanguage = (value: string): boolean => member(VIDEO_LANGUAGES, value);

export type VideoLink = Readonly<{ source: VideoSource; sourceId: string }>;

const YOUTUBE_ID = /^[\w-]{11}$/;
const TWITCH_ID = /^\d{6,12}$/;

const YOUTUBE_HOSTS = ['youtube.com', 'youtube-nocookie.com'];
const YOUTUBE_PATH_KINDS = ['embed', 'live', 'shorts', 'v'];

/* The id in a link on YouTube's own site: the `v` of a watch page, or the path part after embed, live, shorts or v. */
function youtubePathId(url: URL): string | null {
  if (url.pathname === '/watch') {
    return url.searchParams.get('v');
  }
  const [, kind = '', id] = url.pathname.split('/');
  return YOUTUBE_PATH_KINDS.includes(kind) ? (id ?? null) : null;
}

function youtubeId(url: URL): string | null {
  const host = url.hostname.replace(/^(www|m|music)\./, '');
  if (host === 'youtu.be') {
    return url.pathname.slice(1).split('/')[0] ?? null;
  }
  return YOUTUBE_HOSTS.includes(host) ? youtubePathId(url) : null;
}

function twitchId(url: URL): string | null {
  const host = url.hostname.replace(/^(www|m)\./, '');
  if (host !== 'twitch.tv') {
    return null;
  }
  const [, kind, id] = url.pathname.split('/');
  return kind === 'videos' ? (id ?? null) : null;
}

/**
 * Reads a pasted link as a YouTube video or a Twitch recording, or null when it is neither.
 * Only recordings are accepted from Twitch: a channel link plays whatever is live, which is a different video tomorrow.
 */
export function parseVideoLink(input: string): VideoLink | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    return null;
  }
  const youtube = youtubeId(url);
  if (youtube !== null && YOUTUBE_ID.test(youtube)) {
    return { source: 'youtube', sourceId: youtube };
  }
  const twitch = twitchId(url);
  return twitch !== null && TWITCH_ID.test(twitch) ? { source: 'twitch', sourceId: twitch } : null;
}

/**
 * The query of a video's own page, as the router should spell it.
 * The router reads a query of digits, as every Twitch id is, as a number, and wraps a string of digits in quotes.
 * Handing it the number keeps one plain address, `?v=2301234567`, for links, the sitemap and the canonical.
 */
export function videoPageSearch(sourceId: string): { v: string | number } {
  const number = Number(sourceId);
  return { v: String(number) === sourceId ? number : sourceId };
}

/** Where a video plays at its source. */
export function videoSourceUrl({ source, sourceId }: VideoLink): string {
  return source === 'youtube'
    ? `https://www.youtube.com/watch?v=${sourceId}`
    : `https://www.twitch.tv/videos/${sourceId}`;
}

/** A calendar day as `YYYY-MM-DD`, the form a recording date is stored in. */
export function isVideoDay(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  /* A day the calendar lacks, such as 31 February, parses into the next month: only a day that reads back the same is real. */
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

type DatedVideo = Readonly<{ recordedOn: string | null; addedAt: number }>;

/* The day a video sorts by: its recording date, or the day it was added when nobody knew it. */
const recordedDay = ({ recordedOn, addedAt }: DatedVideo) => recordedOn ?? new Date(addedAt).toISOString().slice(0, 10);

/** The order every list of videos starts in: most recently recorded first, and the later addition first within a day. */
export function byLatestRecording(first: DatedVideo, second: DatedVideo): number {
  return recordedDay(second).localeCompare(recordedDay(first)) || second.addedAt - first.addedAt;
}

const videoName = z
  .string()
  .trim()
  .min(1, 'A video needs a title and a channel.')
  .max(VIDEO_TITLE_MAX, 'A video needs a title and a channel.');

/** What a posted video's details must be, checked by the form and again by the backend; the messages are for the poster. */
export const videoPostSchema = z.object({
  title: videoName,
  channel: videoName,
  summary: z.string().trim().max(VIDEO_NOTE_MAX, `Keep the summary under ${VIDEO_NOTE_MAX} characters.`),
  language: z.string().refine(isVideoLanguage, 'Pick a language from the list.'),
  recordedOn: z.string().refine(isVideoDay, 'The recording date is not a date.').nullable(),
  minutes: z
    .number()
    .refine(
      (value) => Number.isInteger(value) && value > 0 && value < 24 * 60,
      'The length is not a number of minutes.'
    )
    .nullable(),
});

/*
 * Everyday words that give a language away in a short title.
 * Letters with marks are folded off before matching, so "règles" and "regles" count the same.
 * Words two of these languages share ("de", "en", "la", "die") are left out of both.
 */
type GuessedLanguage = 'German' | 'French' | 'Spanish' | 'Italian' | 'Polish' | 'Dutch';
const LANGUAGE_WORDS: Readonly<Record<GuessedLanguage, readonly string[]>> = {
  German: [
    'der',
    'das',
    'und',
    'mit',
    'fur',
    'ein',
    'eine',
    'spiel',
    'brettspiel',
    'regeln',
    'wir',
    'spielen',
    'ist',
    'nicht',
    'personen',
    'deutsch',
    'runde',
    'erklart',
    'anleitung',
  ],
  French: [
    'les',
    'des',
    'une',
    'est',
    'jeu',
    'regles',
    'partie',
    'avec',
    'pour',
    'nous',
    'comment',
    'jouer',
    'francais',
    'du',
    'et',
    'sur',
  ],
  Spanish: [
    'los',
    'las',
    'juego',
    'reglas',
    'como',
    'jugar',
    'partida',
    'espanol',
    'con',
    'para',
    'mesa',
    'el',
    'y',
    'resena',
  ],
  Italian: [
    'gli',
    'gioco',
    'regole',
    'come',
    'giocare',
    'partita',
    'italiano',
    'il',
    'di',
    'che',
    'tavolo',
    'giochi',
    'recensione',
    'si',
  ],
  Polish: [
    'gra',
    'zasady',
    'jak',
    'grac',
    'rozgrywka',
    'planszowa',
    'planszowe',
    'po',
    'polsku',
    'sie',
    'jest',
    'nie',
    'czyli',
    'recenzja',
    'w',
    'z',
  ],
  Dutch: [
    'het',
    'een',
    'spel',
    'regels',
    'hoe',
    'speel',
    'spelen',
    'bordspel',
    'wij',
    'niet',
    'voor',
    'met',
    'nederlands',
    'uitleg',
    'van',
    'je',
  ],
};

/* Words that mark a title as English, so one stray foreign-looking word does not outvote them. */
const ENGLISH_WORDS = [
  'the',
  'and',
  'how',
  'to',
  'play',
  'of',
  'for',
  'with',
  'in',
  'rules',
  'game',
  'board',
  'review',
  'part',
  'we',
  'is',
  'a',
  'on',
  'vs',
  'first',
];

/**
 * A first guess at the language a video is spoken in, from its title and channel, for the form that posts it.
 * It counts the everyday words each language would use and names the clear winner, and says English when nothing stands out, since most Dune videos are.
 * It is only a guess: the poster sees it before posting, and any viewer can correct it afterwards.
 */
export function guessVideoLanguage(text: string): string {
  const words = text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .split(/[^\p{L}]+/u)
    .filter(Boolean);
  const count = (list: readonly string[]) => words.filter((word) => list.includes(word)).length;
  const english = count(ENGLISH_WORDS);
  let best = 'English';
  let bestScore = 0;
  for (const [language, list] of Object.entries(LANGUAGE_WORDS)) {
    const score = count(list);
    if (score > bestScore) {
      best = language;
      bestScore = score;
    }
  }
  return bestScore >= 2 && bestScore > english ? best : 'English';
}
