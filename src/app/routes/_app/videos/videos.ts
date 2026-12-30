import channels from './videoChannels.json';

/*
 * PROTOTYPE fixtures for the videos pages (design round, 2026-12-30). Nothing here is fetched.
 * The YouTube entries are real, public videos, known by their address and title; their channel names come from `videoChannels.json`, read from YouTube's own lookup.
 * Lengths, dates (added and recorded), summaries, chapters, tables, review states and posters are sample values for judging the layouts, and every entry marked `example` is invented and says so in its title.
 */

export type VideoCategory = 'teaching' | 'analysis' | 'announcement' | 'play';

export type VideoSource = 'youtube' | 'twitch';

export type BaseFaction = 'Atreides' | 'Harkonnen' | 'Emperor' | 'Spacing Guild' | 'Fremen' | 'Bene Gesserit';

export type Video = Readonly<{
  slug: string;
  source: VideoSource;
  /** The video's id at its source; an example has none and shows the placeholder frame. */
  sourceId?: string;
  title: string;
  channel: string;
  category: VideoCategory;
  minutes: number;
  /** ISO date the video was added to Dune Zone. */
  added: string;
  /** ISO date the video was recorded, as its source gives it. */
  recorded: string;
  /** The language spoken in the video, detected from its source and open to correction. */
  language: string;
  /** Where the video stands with the admins: looked at, posted and not yet looked at, or flagged by a viewer. */
  review: 'reviewed' | 'new' | 'flagged';
  /** Who posted it, by profile name. */
  postedBy: string;
  /** Tags a viewer suggested, shown at once and marked until an admin has looked. */
  suggested?: Readonly<{ rulesets?: readonly string[]; factions?: readonly BaseFaction[] }>;
  summary: string;
  ruleset?: string;
  factions?: readonly BaseFaction[];
  winner?: readonly BaseFaction[];
  turns?: number;
  chapters?: readonly Readonly<{ at: string; label: string }>[];
  example?: boolean;
  live?: boolean;
}>;

export const CATEGORIES: readonly Readonly<{ id: VideoCategory; label: string; one: string; about: string }>[] = [
  {
    id: 'teaching',
    label: 'Teachings',
    one: 'Teaching',
    about: 'Learn the rules, from your first game to the advanced game.',
  },
  {
    id: 'analysis',
    label: 'Analysis',
    one: 'Analysis',
    about: 'Strategy, factions and reviews, for players who know the rules.',
  },
  {
    id: 'play',
    label: 'Plays',
    one: 'Play',
    about: 'Whole games at real and online tables, to watch from start to finish.',
  },
  {
    id: 'announcement',
    label: 'Announcements',
    one: 'Announcement',
    about: 'News from Dune Zone and the community: releases, events and tournaments.',
  },
];

const ALL_SIX: readonly BaseFaction[] = [
  'Atreides',
  'Harkonnen',
  'Emperor',
  'Spacing Guild',
  'Fremen',
  'Bene Gesserit',
];

const channelNames: Record<string, string> = channels;

function youtube(
  sourceId: string,
  video: Omit<Video, 'slug' | 'source' | 'sourceId' | 'channel' | 'language' | 'review' | 'postedBy'> &
    Partial<Pick<Video, 'language' | 'review' | 'postedBy'>>
): Video {
  return {
    slug: sourceId,
    source: 'youtube',
    sourceId,
    channel: channelNames[sourceId] ?? 'YouTube channel',
    language: 'English',
    review: 'reviewed',
    postedBy: 'Norbert',
    ...video,
  };
}

export const VIDEOS: readonly Video[] = [
  youtube('teFtMnO17_s', {
    title: 'Dune - Basic Rules: How to Play and Tips',
    category: 'teaching',
    minutes: 34,
    added: '2026-12-28',
    recorded: '2020-02-14',
    summary: 'The basic game from setup to the end of a turn, with tips for a first table.',
    ruleset: 'GF9',
    chapters: [
      { at: '0:00', label: 'What the game is about' },
      { at: '3:10', label: 'Setting up' },
      { at: '8:45', label: 'Storm and spice blow' },
      { at: '13:20', label: 'Bidding' },
      { at: '18:05', label: 'Revival, shipment and movement' },
      { at: '25:30', label: 'Battles' },
      { at: '31:00', label: 'Collection and winning' },
    ],
  }),
  youtube('bslHWScgjWY', {
    title: 'Dune Advanced Rules: How to Play and Tips',
    category: 'teaching',
    minutes: 27,
    added: '2026-12-27',
    recorded: '2020-03-06',
    summary: 'What the advanced game adds once the basic game sits well.',
    ruleset: 'GF9',
  }),
  youtube('nW7oMU1M5Bw', {
    title: 'How to Play Dune in 21 Minutes',
    category: 'teaching',
    minutes: 21,
    added: '2026-12-22',
    recorded: '2021-10-02',
    summary: 'The whole game in one short sitting.',
    ruleset: 'GF9',
  }),
  youtube('wBj47wysAuo', {
    title: 'How to Play Dune: Battles',
    category: 'teaching',
    minutes: 12,
    added: '2026-12-20',
    recorded: '2019-09-20',
    summary: 'Battle plans, the wheel, leaders, weapons and defences.',
    ruleset: 'GF9',
  }),
  youtube('Uz_MM1rlVf4', {
    title: 'How to Play Dune: A Game of Conquest and Diplomacy',
    category: 'teaching',
    minutes: 24,
    added: '2026-12-15',
    recorded: '2021-11-12',
    summary: 'The smaller, faster Dune, taught start to finish.',
  }),
  youtube('Oax_XvRa908', {
    title: 'HOW TO PLAY DUNE pt.1 - Overview and Setup',
    category: 'teaching',
    minutes: 18,
    added: '2026-12-11',
    recorded: '2021-10-21',
    summary: 'The first part of a series on the smaller Dune: the board, the pieces and the setup.',
  }),
  youtube('CRliPFaXsXI', {
    title: 'Dune Board Game - How To Play',
    category: 'teaching',
    minutes: 41,
    added: '2026-12-04',
    recorded: '2019-10-05',
    summary: 'A full teach of the game.',
    ruleset: 'GF9',
  }),
  youtube('hiofWvad3vQ', {
    title: 'Battle Language: Bidding Strategies in Dune',
    category: 'analysis',
    minutes: 16,
    added: '2026-12-29',
    recorded: '2022-05-17',
    summary: 'How to read the table during the bidding phase, and when to bid.',
    review: 'new',
    postedBy: 'Stilgar',
    suggested: { rulesets: ['GF9'], factions: ['Emperor'] },
  }),
  youtube('RNbLn074JC0', {
    title: 'Discussing Harkonnen for classic Dune',
    category: 'analysis',
    minutes: 38,
    added: '2026-12-19',
    recorded: '2021-01-23',
    summary: 'A long talk about playing Harkonnen.',
    factions: ['Harkonnen'],
  }),
  youtube('4ebnJiBKkhs', {
    title: 'Discussing the Atreides faction for the classic Dune board game.',
    category: 'analysis',
    minutes: 42,
    added: '2026-12-12',
    recorded: '2021-01-09',
    summary: 'A long talk about playing Atreides.',
    factions: ['Atreides'],
  }),
  youtube('sLXvi9V98B0', {
    title: 'Dune Boardgame Review',
    category: 'analysis',
    minutes: 14,
    added: '2026-11-30',
    recorded: '2020-06-11',
    summary: 'A review of the game.',
    review: 'flagged',
    postedBy: 'Chani',
  }),
  youtube('Js_WINTqtjo', {
    title: 'MCDM Plays Dune - Round 1',
    category: 'play',
    minutes: 96,
    added: '2026-12-26',
    recorded: '2020-08-28',
    summary: 'The first round of a game played on camera.',
  }),
  youtube('IF-YAIOuNUk', {
    title: "Let's play: DUNE - Brettspiel German 6 Personen full playthrough",
    category: 'play',
    minutes: 212,
    added: '2026-12-18',
    recorded: '2021-04-03',
    summary: 'A whole six-player game, in German.',
    language: 'German',
    factions: ALL_SIX,
  }),
  youtube('ZoYrZiwKYyk', {
    title: 'DUNE the board game - solo 6 faction demo (Part 3)',
    category: 'play',
    minutes: 58,
    added: '2026-12-08',
    recorded: '2019-11-30',
    summary: 'One player runs all six factions to show how a game unfolds.',
    factions: ALL_SIX,
  }),
  {
    slug: 'example-friday-table',
    source: 'twitch',
    title: 'Example Twitch stream: Friday night table on Dune Play',
    channel: 'Example channel',
    category: 'play',
    minutes: 187,
    added: '2026-12-30',
    recorded: '2026-12-30',
    language: 'English',
    review: 'reviewed',
    postedBy: 'Norbert',
    summary: 'An invented entry that shows what a Twitch stream of a Dune Play game looks like here.',
    ruleset: 'Dreamrules',
    factions: ALL_SIX,
    winner: ['Fremen', 'Spacing Guild'],
    turns: 7,
    chapters: [
      { at: '0:00', label: 'Seats and setup' },
      { at: '0:14', label: 'Turn 1' },
      { at: '0:41', label: 'Turn 2' },
      { at: '1:07', label: 'Turn 3' },
      { at: '1:36', label: 'Turn 4, the first alliance' },
      { at: '2:02', label: 'Turn 5' },
      { at: '2:31', label: 'Turn 6' },
      { at: '2:52', label: 'Turn 7 and the win' },
    ],
    example: true,
    live: true,
  },
  {
    slug: 'example-tournament-final',
    source: 'twitch',
    title: 'Example Twitch stream: winter tournament final',
    channel: 'Example channel',
    category: 'play',
    minutes: 243,
    added: '2026-12-21',
    recorded: '2026-12-20',
    language: 'English',
    review: 'reviewed',
    postedBy: 'Norbert',
    summary: 'An invented entry that shows a recorded tournament game with its table.',
    ruleset: 'GF9',
    factions: ALL_SIX,
    winner: ['Harkonnen'],
    turns: 10,
    example: true,
  },
  {
    slug: 'example-play-open',
    source: 'youtube',
    title: 'Example announcement: Dune Play is open to everyone',
    channel: 'Dune Zone',
    category: 'announcement',
    minutes: 3,
    added: '2026-12-29',
    recorded: '2026-12-28',
    language: 'English',
    review: 'reviewed',
    postedBy: 'Norbert',
    summary: 'An invented entry that shows a short announcement from Dune Zone itself.',
    example: true,
  },
  {
    slug: 'example-tournament-signup',
    source: 'twitch',
    title: 'Example announcement: sign-ups open for the spring tournament',
    channel: 'Example channel',
    category: 'announcement',
    minutes: 6,
    added: '2026-12-17',
    recorded: '2026-12-16',
    language: 'English',
    review: 'reviewed',
    postedBy: 'Norbert',
    summary: 'An invented entry that shows a community announcement.',
    example: true,
  },
  youtube('cIp2qPh2UsI', {
    title: 'Dune Board Game, first look at box, and contents!',
    category: 'announcement',
    minutes: 9,
    added: '2026-12-02',
    recorded: '2019-08-25',
    summary: 'A first look at the box and what is in it.',
  }),
];

export const videosIn = (category: VideoCategory): readonly Video[] =>
  VIDEOS.filter((video) => video.category === category);

export const newestFirst = (videos: readonly Video[]): readonly Video[] =>
  [...videos].sort((first, second) => second.added.localeCompare(first.added));

export const videoBySlug = (slug: string | undefined): Video =>
  VIDEOS.find((video) => video.slug === slug) ?? VIDEOS[0];

export const categoryOf = (video: Video) =>
  CATEGORIES.find((category) => category.id === video.category) ?? CATEGORIES[0];

/** "3 h 32 min" for a long video, "34 min" for a short one. */
export function lengthOf(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) {
    return `${rest} min`;
  }
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

export const sourceName = (source: VideoSource): string => (source === 'youtube' ? 'YouTube' : 'Twitch');
