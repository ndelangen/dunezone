import { z } from 'zod';

/*
 * What the videos section means by its words, shared by the backend and the pages.
 * A video is a link to YouTube or Twitch that someone posted: the site stores what it is about, never the video itself.
 */

export const VIDEO_CATEGORIES = ['teaching', 'analysis', 'announcement', 'play'] as const;
export type VideoCategory = (typeof VIDEO_CATEGORIES)[number];

export const VIDEO_SOURCES = ['youtube', 'twitch'] as const;
export type VideoSource = (typeof VIDEO_SOURCES)[number];

/* The six factions of the base game, the ones a viewer can tag a video with. */
export const VIDEO_FACTIONS = ['Atreides', 'Bene Gesserit', 'Emperor', 'Fremen', 'Harkonnen', 'Spacing Guild'] as const;

/* The Rulesets a video can be tagged with, by name. */
export const VIDEO_RULESETS = ['GF9', 'Dreamrules', 'KISS'] as const;

/* Spoken languages offered when posting or correcting; "Another language" keeps the list short without refusing anyone. */
export const VIDEO_LANGUAGES = [
  'English',
  'German',
  'French',
  'Spanish',
  'Italian',
  'Polish',
  'Dutch',
  'Another language',
] as const;
type VideoLanguage = (typeof VIDEO_LANGUAGES)[number];

export const VIDEO_FLAG_REASONS = [
  'Not about Dune',
  'Wrong category or details',
  'Spam or advertising',
  'Offensive',
] as const;

/* What a viewer may suggest about a video someone else posted. */
export const VIDEO_SUGGESTION_KINDS = ['language', 'ruleset', 'faction'] as const;
export type VideoSuggestionKind = (typeof VIDEO_SUGGESTION_KINDS)[number];

export const VIDEO_NOTE_MAX = 400;
export const VIDEO_TITLE_MAX = 200;

const member = <T extends string>(values: readonly T[], value: string): value is T =>
  (values as readonly string[]).includes(value);

/** Whether a suggested value is one the kind accepts. */
export function isVideoSuggestionValue(kind: VideoSuggestionKind, value: string): boolean {
  if (kind === 'language') {
    return member(VIDEO_LANGUAGES, value);
  }
  return kind === 'ruleset' ? member(VIDEO_RULESETS, value) : member(VIDEO_FACTIONS, value);
}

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
  language: z.string().refine((value) => member(VIDEO_LANGUAGES, value), 'Pick a language from the list.'),
  recordedOn: z.string().refine(isVideoDay, 'The recording date is not a date.').nullable(),
  minutes: z
    .number()
    .refine(
      (value) => Number.isInteger(value) && value > 0 && value < 24 * 60,
      'The length is not a number of minutes.'
    )
    .nullable(),
});

/** A suggested detail: a kind, and a value from that kind's list. */
export const videoSuggestionSchema = z
  .object({ kind: z.enum(VIDEO_SUGGESTION_KINDS), value: z.string() })
  .refine(({ kind, value }) => isVideoSuggestionValue(kind, value), 'Pick a value from the list.');

/*
 * Everyday words that give a language away in a short title.
 * Letters with marks are folded off before matching, so "règles" and "regles" count the same.
 * Words two of these languages share ("de", "en", "la", "die") are left out of both.
 */
const LANGUAGE_WORDS: Readonly<Record<Exclude<VideoLanguage, 'English' | 'Another language'>, readonly string[]>> = {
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
export function guessVideoLanguage(text: string): VideoLanguage {
  const words = text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .split(/[^\p{L}]+/u)
    .filter(Boolean);
  const count = (list: readonly string[]) => words.filter((word) => list.includes(word)).length;
  const english = count(ENGLISH_WORDS);
  let best: VideoLanguage = 'English';
  let bestScore = 0;
  for (const [language, list] of Object.entries(LANGUAGE_WORDS) as [VideoLanguage, readonly string[]][]) {
    const score = count(list);
    if (score > bestScore) {
      best = language;
      bestScore = score;
    }
  }
  return bestScore >= 2 && bestScore > english ? best : 'English';
}
