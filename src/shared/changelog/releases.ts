/*
 * The changelog: what each release changed, in words a player understands.
 * The "What's new" page at /changelog renders this list, and the page's link preview draws the newest release from it.
 * It imports nothing, so the publisher Worker can draw that preview from the same list.
 *
 * Entries go by the UTC day their changes merged to main, newest first: a pull request adds its lines to that day's entry, or a new one at the top.
 * The daily release train carries them to the live page, so a train can carry more than one day's entry.
 * Each line says what a player notices, never how it was built: no pull request numbers, no code names, no playtester names.
 * A change nobody notices (tests, tooling, refactors) gets no line.
 * `releases.test.ts` keeps the list newest first, with real dates and at least one change each.
 */

/** What a change is to the player: something they could not do before, something that works better, or something that was broken. */
export type ChangeKind = 'new' | 'improved' | 'fixed';

/** Where on the site the change lives. */
export type ChangeArea = 'Play' | 'Site' | 'Tools';

export type Change = {
  kind: ChangeKind;
  area: ChangeArea;
  /** One plain sentence. */
  text: string;
};

export type Release = {
  /** The UTC day its changes merged to main, as `YYYY-MM-DD`. */
  date: string;
  /** A short headline for the release as a whole, at most 48 characters so the link preview holds it. */
  title: string;
  changes: Change[];
};

/** Raise this when the release card's drawing changes (src/shared/socialPreview/ReleaseCard.tsx), so every card gets a new address. */
const RELEASE_CARD_LAYOUT = 3;

/**
 * A short fingerprint of a release's words and the card's layout (FNV-1a), so a correction to a shipped release is a new card address.
 * Chat apps cache a preview picture by its address and never fetch the same one twice.
 */
function releaseRevision(release: Release): string {
  let hash = 0x81_1c_9d_c5;
  for (const char of JSON.stringify([RELEASE_CARD_LAYOUT, release])) {
    hash ^= char.codePointAt(0)!;
    hash = Math.imul(hash, 0x01_00_01_93) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

/** The address of a release's link-preview card, which the publisher worker draws; the page points at the newest release's. */
export function releaseCardPath(release: Release) {
  return `/social/changelog/${release.date}-${releaseRevision(release)}.png`;
}

/** Every release, newest first. */
export const RELEASES: Release[] = [
  {
    date: '2027-01-02',
    title: 'Shared setup options in Tabletop Simulator',
    changes: [
      {
        kind: 'new',
        area: 'Tools',
        text: 'Players can preview changes to seats, faction sheets and map skins together before anyone clicks Confirm.',
      },
      {
        kind: 'new',
        area: 'Tools',
        text: 'If you disconnect and rejoin the same Tabletop Simulator game, you get your seat back automatically if it is free.',
      },
      {
        kind: 'new',
        area: 'Tools',
        text: 'Paste a Dune Zone skin link in Options to try it on the map during the draft or in play.',
      },
      {
        kind: 'improved',
        area: 'Tools',
        text: 'In Tabletop Simulator, rulesets and crests move into place as they load, and the draft opens sooner.',
      },
      {
        kind: 'improved',
        area: 'Tools',
        text: 'Leaders grow to full size when you pick them up, and Harkonnen can use a captured leader on the battle wheel.',
      },
      {
        kind: 'improved',
        area: 'Tools',
        text: 'In Tabletop Simulator, the white cog beside the spice bank opens Options, now framed in brass like the other panels.',
      },
      {
        kind: 'fixed',
        area: 'Tools',
        text: 'In Tabletop Simulator, the private prediction prompt follows the faction’s seat when players reconnect, reload a save or swap seats.',
      },
      {
        kind: 'fixed',
        area: 'Tools',
        text: 'In Tabletop Simulator, storm dials now open for late arrivals. Rejoining a battle restores your wheel and lets you mark your plan ready again.',
      },
    ],
  },
  {
    date: '2027-01-01',
    title: 'Video channels, players and new TTS colors',
    changes: [
      {
        kind: 'new',
        area: 'Site',
        text: 'Dune in Tabletop Simulator: a guide to getting it on Steam, learning the controls, joining a game and hosting your own.',
      },
      {
        kind: 'new',
        area: 'Site',
        text: 'Name the people who play in a video of a game; it then shows on their profile.',
      },
      {
        kind: 'new',
        area: 'Site',
        text: 'People to subscribe to: the YouTube and Twitch channels that make videos about Dune, and a way to add one.',
      },
      {
        kind: 'improved',
        area: 'Site',
        text: 'Tag a video with any faction or Ruleset on the site, several at once, and pick its language from a hundred.',
      },
      {
        kind: 'new',
        area: 'Tools',
        text: 'You can now choose Navy, Pine, Mint, Tan, Sky and Plum for your faction in Tabletop Simulator.',
      },
      {
        kind: 'fixed',
        area: 'Site',
        text: 'The order and language menus on the video pages no longer have doubled borders.',
      },
      { kind: 'improved', area: 'Site', text: 'Videos are listed by recording date, the most recent first.' },
      {
        kind: 'new',
        area: 'Site',
        text: "A Ruleset's page shows the videos that teach it, in a row you can scroll.",
      },
      {
        kind: 'improved',
        area: 'Site',
        text: 'The video pages say what they hold, can be found with a search engine, and have their buttons at the top.',
      },
    ],
  },
  {
    date: '2026-12-31',
    title: 'Game creation, feedback and mod setup',
    changes: [
      { kind: 'fixed', area: 'Play', text: 'You can open the Create a game page again.' },
      {
        kind: 'new',
        area: 'Play',
        text: 'Tell the developer what you like, miss or find annoying: pick “Send feedback” in the game menu. It joins a public list on GitHub, without your name.',
      },
      { kind: 'improved', area: 'Play', text: 'A bug report says up front that anyone can read it on GitHub.' },
      { kind: 'improved', area: 'Tools', text: 'Setup explains when the host needs to allow access to dune.zone.' },
      {
        kind: 'improved',
        area: 'Tools',
        text: 'Everyone can see what the host is loading, and the draft opens as soon as the starting factions are ready.',
      },
      {
        kind: 'fixed',
        area: 'Tools',
        text: 'Guests see fewer gaps in the bidding and movement rings when updates arrive at different times.',
      },
    ],
  },
  {
    date: '2026-12-30',
    title: 'Play Dune Zone in Tabletop Simulator',
    changes: [
      {
        kind: 'fixed',
        area: 'Play',
        text: 'Switching games now refreshes faction emblems and card artwork.',
      },
      {
        kind: 'improved',
        area: 'Tools',
        text: 'Tabletop Simulator downloads smaller models and can start setup while artwork is still loading.',
      },
      {
        kind: 'new',
        area: 'Site',
        text: 'Videos: post YouTube and Twitch videos of Dune being taught, analysed and played, and browse them by kind.',
      },
      {
        kind: 'new',
        area: 'Tools',
        text: 'The Tabletop Simulator mod loads published rulesets and factions from Dune Zone and lets you save and resume a game.',
      },
      {
        kind: 'improved',
        area: 'Tools',
        text: 'Tabletop Simulator downloads a smaller sky, cards and tokens, and loads each crest when it first appears in the draft.',
      },
      {
        kind: 'improved',
        area: 'Play',
        text: 'Play and Tabletop Simulator can now reuse unchanged artwork across updates, even when two cards share the same picture.',
      },
    ],
  },
  {
    date: '2026-12-29',
    title: 'Old sheet links and older browsers fixed',
    changes: [
      {
        kind: 'fixed',
        area: 'Site',
        text: "A link to a faction's printable sheet from before the faction was renamed now opens the sheet instead of an error.",
      },
      {
        kind: 'fixed',
        area: 'Site',
        text: 'Pages that load their styles later no longer lose them in Chrome and Edge versions from before late 2022.',
      },
    ],
  },
  {
    date: '2026-12-27',
    title: 'Board skins post, and tabs that survive updates',
    changes: [
      {
        kind: 'new',
        area: 'Site',
        text: 'A new blog post shows custom board skins and boards, and how to make your own.',
      },
      {
        kind: 'fixed',
        area: 'Site',
        text: 'A tab left open while the site updates keeps opening pages, instead of showing a refresh message.',
      },
    ],
  },
  {
    date: '2026-12-26',
    title: 'Hand limits, and pages that stay while loading',
    changes: [
      {
        kind: 'new',
        area: 'Site',
        text: 'Faction authors can set how many Treachery cards a faction may hold; the standard is four, and the faction page shows its starting cards over that limit, such as 1 / 4.',
      },
      {
        kind: 'fixed',
        area: 'Site',
        text: 'Opening a rulebook no longer flashes a loading page before the book appears.',
      },
      {
        kind: 'fixed',
        area: 'Site',
        text: 'Blog articles no longer disappear for a moment while the page finishes loading.',
      },
      {
        kind: 'fixed',
        area: 'Site',
        text: 'On a slow connection, the faction catalogue keeps its list and your place in the search box while results load.',
      },
      {
        kind: 'fixed',
        area: 'Site',
        text: 'The practice pages for making a faction or a variant no longer go blank just before they open.',
      },
    ],
  },
  {
    date: '2026-12-25',
    title: 'Fixes for chats, battle plans and side-tables',
    changes: [
      {
        kind: 'new',
        area: 'Site',
        text: 'A new blog post explains what it means that Dune Zone is open source, and how changes reach the site.',
      },
      {
        kind: 'fixed',
        area: 'Play',
        text: 'A dropped connection no longer lets the automatic chat clearing erase a private chat for the other player too.',
      },
      {
        kind: 'fixed',
        area: 'Play',
        text: 'Changing the spice and then the troops quickly in a battle plan no longer loses both changes.',
      },
      {
        kind: 'fixed',
        area: 'Play',
        text: 'Pieces moved to your private side-table no longer land exactly on top of one another.',
      },
      {
        kind: 'fixed',
        area: 'Play',
        text: 'The private chat help and the Clear all chats command now say that private chats are erased for both players.',
      },
    ],
  },
  {
    date: '2026-12-24',
    title: 'Faster board skins and steadier buttons',
    changes: [
      {
        kind: 'improved',
        area: 'Play',
        text: 'Board skins load faster, and switching between them fades smoothly.',
      },
      {
        kind: 'improved',
        area: 'Play',
        text: 'Buttons around the table no longer jump or grow under the pointer, and they all respond the same way.',
      },
      {
        kind: 'fixed',
        area: 'Play',
        text: 'The avatar button on the bottom bar is a perfect circle.',
      },
      {
        kind: 'improved',
        area: 'Site',
        text: 'Buttons and tabs across the site stay still under the pointer; only game pieces lift.',
      },
      {
        kind: 'fixed',
        area: 'Site',
        text: 'Pieces on the homepage no longer flicker when the pointer rests on their lower edge.',
      },
    ],
  },
  {
    date: '2026-12-23',
    title: 'Play fixes for older Safari and huge screens',
    changes: [
      {
        kind: 'fixed',
        area: 'Play',
        text: 'Games no longer crash on Safari before version 17 when the table shows card art.',
      },
      {
        kind: 'fixed',
        area: 'Play',
        text: 'The table draws again on very large high-resolution screens instead of failing to start.',
      },
    ],
  },
  {
    date: '2026-12-22',
    title: 'Factions name their starting Treachery cards',
    changes: [
      {
        kind: 'new',
        area: 'Site',
        text: 'Faction authors can set how many Treachery cards a faction starts with; the standard is one, and the faction page and Play show the number.',
      },
      {
        kind: 'fixed',
        area: 'Tools',
        text: 'The bidding tool deals each faction its starting Treachery cards from the faction’s own rules.',
      },
    ],
  },
  {
    date: '2026-12-21',
    title: 'Board skins fixed, and a tidier lobby',
    changes: [
      {
        kind: 'fixed',
        area: 'Play',
        text: 'With a board skin chosen, the table showed no map and blank cards; the map and artwork draw again.',
      },
      {
        kind: 'fixed',
        area: 'Play',
        text: 'The Fancy board skin no longer gives up on slower graphics cards before its map is ready.',
      },
      {
        kind: 'improved',
        area: 'Play',
        text: 'The lobby no longer lists games that never started and had nobody join for two days; their links still work.',
      },
      {
        kind: 'improved',
        area: 'Play',
        text: 'Searching the lobby looks through every game, finished and quiet ones included.',
      },
    ],
  },
  {
    date: '2026-12-16',
    title: 'Faster pages on phones',
    changes: [
      {
        kind: 'improved',
        area: 'Site',
        text: 'Every page loads less code before it responds, and the homepage shows its artwork sooner on phones.',
      },
    ],
  },
  {
    date: '2026-12-14',
    title: 'Watch games without an account',
    changes: [
      {
        kind: 'new',
        area: 'Play',
        text: 'Anyone can browse the lobby and watch a game without logging in.',
      },
      {
        kind: 'improved',
        area: 'Play',
        text: 'A signed-out watcher is asked to log in when they want a seat.',
      },
    ],
  },
  {
    date: '2026-12-12',
    title: 'Ruleset panel, spectator chat, camera tilt',
    changes: [
      {
        kind: 'new',
        area: 'Play',
        text: 'Spectators can read the table chat and see when factions message each other.',
      },
      {
        kind: 'improved',
        area: 'Play',
        text: 'Zoom and tilt are now separate: the camera button opens a tilt slider, and Shift + scroll tilts the table.',
      },
      {
        kind: 'new',
        area: 'Play',
        text: "A Ruleset panel shows the game's house rules: battle dialing and each faction's revival, setup and spice.",
      },
      {
        kind: 'new',
        area: 'Site',
        text: "A What's new page lists every release, and a shared link to it shows the latest one.",
      },
    ],
  },
  {
    date: '2026-12-09',
    title: 'Bug reports and a steadier board',
    changes: [
      {
        kind: 'new',
        area: 'Play',
        text: 'Report a bug from the game menu. The table is told, and the report carries the game details we need to look into it.',
      },
      {
        kind: 'new',
        area: 'Play',
        text: 'Collect the traitor cards into one deck and deal four to every seated player, each with one button.',
      },
      {
        kind: 'improved',
        area: 'Play',
        text: "Hovering a piece shows its name beside it, so the label no longer covers what you're looking at.",
      },
      {
        kind: 'improved',
        area: 'Play',
        text: 'The Phase panel now says what to do in every phase, including the ones without a button.',
      },
      {
        kind: 'fixed',
        area: 'Play',
        text: 'The board starts drawing again by itself when the graphics card drops it, instead of freezing until a reload.',
      },
      {
        kind: 'fixed',
        area: 'Play',
        text: 'While loading, the board no longer flashes a stand-in look, and it tries again when loading stalls.',
      },
      {
        kind: 'fixed',
        area: 'Site',
        text: 'Pages stay on screen while your account is being checked, instead of flashing away.',
      },
    ],
  },
  {
    date: '2026-12-07',
    title: 'Dune Play is here',
    changes: [
      {
        kind: 'new',
        area: 'Play',
        text: 'Dune Play is open to everyone: play the Dune board game online in your browser, with your own homebrew.',
      },
      {
        kind: 'new',
        area: 'Site',
        text: 'A new homepage, "Make Dune yours", and a Play link at the front of the header.',
      },
      {
        kind: 'improved',
        area: 'Site',
        text: 'Everything on the homepage that looks clickable now opens something.',
      },
      {
        kind: 'improved',
        area: 'Site',
        text: 'Links to the homepage, the lobby and game invites show a fresh preview picture when shared.',
      },
      {
        kind: 'new',
        area: 'Site',
        text: 'A new blog post tells how the Dune Play table was designed, round by round.',
      },
    ],
  },
  {
    date: '2026-12-02',
    title: 'Big screens, Discovery tokens and spice',
    changes: [
      {
        kind: 'new',
        area: 'Play',
        text: 'On large screens the interface grows with the screen, and "Interface size" in the game menu fine-tunes it.',
      },
      {
        kind: 'new',
        area: 'Play',
        text: 'Discovery tokens start face down in the Game box and are drawn at random. A Discovery bundle can also be loaded mid-game.',
      },
      {
        kind: 'new',
        area: 'Play',
        text: 'Right-click the Spice Bank to take 1 to 14 spice, or drag spice straight out of it.',
      },
      {
        kind: 'improved',
        area: 'Play',
        text: 'Dropping spice from your reserve on a faction token asks whether it is a bribe or a payment.',
      },
    ],
  },
  {
    date: '2026-12-01',
    title: 'A table that feels like a table',
    changes: [
      {
        kind: 'new',
        area: 'Play',
        text: 'One switch flips the camera between top-down and perspective (key U).',
      },
      {
        kind: 'new',
        area: 'Play',
        text: 'Pings come down as a beam of light, or a closing ring when seen from above.',
      },
      {
        kind: 'new',
        area: 'Play',
        text: 'Spice Blow opens the Phase panel by itself, with a button that places the spice of the open cards.',
      },
      {
        kind: 'new',
        area: 'Play',
        text: 'Placing the storm randomly spins it like a roulette wheel that everyone sees, and rulesets can bring a Storm deck.',
      },
      {
        kind: 'new',
        area: 'Play',
        text: 'A Panel dock on the right edge, with badges for new cards, alliance offers and seat requests.',
      },
      {
        kind: 'improved',
        area: 'Play',
        text: 'Every log lives in one Logs panel.',
      },
      {
        kind: 'improved',
        area: 'Play',
        text: 'The shared inventory is now the Game box: any seated player adds things straight away, and everyone is told.',
      },
      {
        kind: 'improved',
        area: 'Play',
        text: 'Erasing a private or ally chat erases it for both players.',
      },
    ],
  },
];
