/*
 * The words of the Tabletop Simulator guide.
 * The menu names are Tabletop Simulator's own, and what our table does follows `tools/tts/README.md`.
 * A key in braces, such as `{F}`, is drawn as a key cap.
 */
import { resolveAsset } from '@shared/media/resolveAsset';

const STORE = 'https://store.steampowered.com/app/286160/Tabletop_Simulator/';
const WORKSHOP = 'https://steamcommunity.com/sharedfiles/filedetails/?id=';
export const DISCORD_MOD_GUIDE = `${WORKSHOP}2949968172`;

/** `href` is left out while the page it opens does not exist yet; `missing` then says why. */
export type GuideAction = Readonly<
  { label: string; href: string; missing?: never } | { label: string; href?: never; missing: string }
>;
export type GuideStep = Readonly<{ title: string; body: string; actions?: readonly GuideAction[] }>;
export type GuidePicture = Readonly<{ src: string; alt: string; aspect: number }>;
export type GuidePart = Readonly<{
  id: 'host' | 'host-mod';
  title: string;
  /** The tab's short name. */
  tab: string;
  lede: string;
  picture: GuidePicture;
  steps: readonly GuideStep[];
}>;

const art = (name: string) => `/tutorial/tabletop-simulator/${name}.webp`;
const ASPECT = 695 / 1112;

export const PICTURES = {
  rulesets: {
    src: art('rulesets'),
    alt: 'The Dune Zone table in Tabletop Simulator, offering the Dreamrules, GF9, GF9 2.0 and KISS rulesets',
    aspect: ASPECT,
  },
  table: { src: art('table'), alt: 'A close-up of the Lady Jessica traitor card over the map', aspect: ASPECT },
  discordMod: {
    src: resolveAsset('/web/blog/tabletop-simulator/game-night.jpg', 'small'),
    alt: 'A game on the GF9 Discord Mod seen from above, with player areas around the round board',
    aspect: 1050 / 1240,
  },
} as const satisfies Record<string, GuidePicture>;

const OPEN_A_SERVER: GuideStep = {
  title: 'Open a server',
  body: 'From the main menu choose Create, then Multiplayer. Type a server name and a password, and press Create Server.',
};

const SHARE: GuideStep = {
  title: 'Invite your players',
  body: 'Tell them the server name and the password. They can join from now on, and the table loads for them by itself.',
};

/** From nothing to a copy that runs. */
export const GET: readonly GuideStep[] = [
  {
    title: 'Get Steam',
    body: 'Tabletop Simulator is sold on Steam. Make a free account and install the Steam app if you have neither.',
    actions: [{ label: 'Get Steam', href: 'https://store.steampowered.com/about/' }],
  },
  {
    title: 'Buy Tabletop Simulator',
    body: 'Search the store for Tabletop Simulator, or open it here. It runs on Windows, macOS and Linux. With friends, look at the 4-pack: it costs less per player.',
    actions: [{ label: 'Open on Steam', href: STORE }],
  },
  { title: 'Install and start it', body: 'Find it in your Steam library, press Install, then Play.' },
];

export const TUTORIAL: GuideStep = {
  title: 'Play the built-in tutorial',
  body: 'Open Tutorial from the main menu of Tabletop Simulator. Do this before your first game, so the others need not wait while you learn the controls.',
};

/** Getting into a game someone else hosts. */
export const CONNECT: readonly GuideStep[] = [
  { title: 'Ask the host for two things', body: 'The name of the server, and its password.' },
  { title: 'Find the server', body: 'From the main menu choose Join. Type the server name in the search box.' },
  {
    title: 'Connect',
    body: 'Click the server, press Connect and type the password. The table loads by itself, so there is no mod to download.',
  },
  { title: 'Take a seat', body: 'Pick a free color at the table. You are in.' },
];

const HOST: GuidePart = {
  id: 'host',
  title: 'Host the Dune Zone table',
  tab: 'Host Dune Zone',
  lede: 'Our own table. It loads the rulesets and factions published here on Dune Zone.',
  picture: PICTURES.rulesets,
  steps: [
    {
      title: 'Subscribe to our table',
      body: 'Press Subscribe on its Steam Workshop page. It is free, and Steam keeps it up to date.',
      actions: [{ label: 'Open on the Steam Workshop', missing: 'Our table is not on the Workshop yet' }],
    },
    OPEN_A_SERVER,
    {
      title: 'Load the table',
      body: 'Open Games, then Workshop, and click Dune Zone. If you are asked about web requests, allow dune.zone.',
    },
    SHARE,
    {
      title: 'Choose a ruleset and deal',
      body: 'Flip a ruleset to play it. Turn Seats at the top left to your number of players. Click at least that many crests for the draw, then press Start to deal one faction to each seat.',
    },
  ],
};

const HOST_MOD: GuidePart = {
  id: 'host-mod',
  title: 'Host another Dune mod',
  tab: 'Host another mod',
  lede: 'The community has made more Dune tables. You find them on the Steam Workshop.',
  picture: PICTURES.discordMod,
  steps: [
    {
      title: 'Subscribe to a mod',
      body: 'Press Subscribe on its Workshop page. The mod by Krell plays the 2nd edition only. The mod by Tautrimas plays classic Dune with the KISS rules.',
      actions: [
        { label: 'GF9 Dune 2nd Edition', href: `${WORKSHOP}1972622978` },
        { label: 'DUNE Classic - KISS', href: `${WORKSHOP}3820251691` },
      ],
    },
    OPEN_A_SERVER,
    { title: 'Load the mod', body: 'Open Games, then Workshop, and click the Dune mod.' },
    SHARE,
  ],
};

/** The ways to host, one tab each. */
export const HOSTING: readonly GuidePart[] = [HOST, HOST_MOD];
