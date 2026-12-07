import { resolveAsset } from '@shared/media/resolveAsset';
import type { CSSProperties, ReactNode } from 'react';

import { Token } from '@game/assets/faction/token/Token';
import { factionTokenFixtures } from '@game/fixtures/factionTokens';
import type { FactionTokenData } from '@game/fixtures/factionTokens';

import atreides from '../../../../media/vector/emblem/atreides.svg?raw';
import beneGesserit from '../../../../media/vector/emblem/bene-gesserit.svg?raw';
import emperor from '../../../../media/vector/emblem/emperor.svg?raw';
import fremen from '../../../../media/vector/emblem/fremen.svg?raw';
import guild from '../../../../media/vector/emblem/guild.svg?raw';
import harkonnen from '../../../../media/vector/emblem/harkonnen.svg?raw';

/*
 * Link-preview cards are drawn by Satori in the publisher worker (workers/publisher/social-card.tsx), so everything
 * here keeps to what Satori lays out: flex boxes, absolute positions, borders, gradients and sized images, all as
 * inline styles. The colours are the catalogue card's, plus the six base factions' token colours.
 */

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;

export const GROUND = '#172e30';
export const GROUND_DEEP = '#0f2022';
export const GROUND_LIFT = '#21403f';
export const INK = '#eee7c4';
export const GOLD = '#d6c891';
export const GOLD_FAINT = '#d6c89155';
export const BODY = '#dedecb';
export const MUTED = '#b5c4bb';

/* The worker registers the same two faces as "Copperplate" and "Candara"; the app's own family names come first. */
export const TITLE_FONT = '"C_Copperplate_Gothic", Copperplate';
export const BODY_FONT = '"C_Candara", Candara';

export const titleText: CSSProperties = { fontFamily: TITLE_FONT, lineHeight: 1.12, whiteSpace: 'pre-wrap' };

export const at = (left: number, top: number): CSSProperties => ({
  position: 'absolute',
  left,
  top,
  display: 'flex',
  boxSizing: 'border-box',
});

/** A faction as a card draws it: its name, its token's two colours and its emblem as an image source. */
export type PreviewFaction = {
  name: string;
  colors: readonly [string, string];
  emblem: string;
  /** The faction's real token. The worker will draw its published token face; the stories draw the token itself. */
  token?: FactionTokenData;
};

/** The game an invite card is about. A seat holds the faction sitting there, or `null` while it is open. */
export type InviteGame = {
  name: string;
  ruleset: string;
  host?: string;
  seats: readonly (PreviewFaction | null)[];
};

/* An image cannot be recoloured where it is placed, so the emblem's ink goes into the SVG before it becomes a source. */
function tinted(svg: string, ink: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg.replace('<svg ', `<svg fill="${ink}" `))}`;
}

/** The six base factions in their token colours (src/shared/backgrounds/defaults.ts). */
export const BASE_FACTIONS = {
  atreides: {
    name: 'Atreides',
    colors: ['#4B4C0D', '#262B04'],
    emblem: tinted(atreides, INK),
    token: factionTokenFixtures.atreides,
  },
  harkonnen: {
    name: 'Harkonnen',
    colors: ['#191311', '#000000'],
    emblem: tinted(harkonnen, INK),
    token: factionTokenFixtures.harkonnen,
  },
  emperor: {
    name: 'Emperor',
    colors: ['#A40008', '#8D0006'],
    emblem: tinted(emperor, INK),
    token: factionTokenFixtures.emperor,
  },
  guild: {
    name: 'Spacing Guild',
    colors: ['#D83C13', '#B41C0C'],
    emblem: tinted(guild, INK),
    token: factionTokenFixtures.guild,
  },
  fremen: {
    name: 'Fremen',
    colors: ['#F6A834', '#CF7317'],
    emblem: tinted(fremen, GROUND_DEEP),
    token: factionTokenFixtures.fremen,
  },
  beneGesserit: {
    name: 'Bene Gesserit',
    colors: ['#3A4491', '#101D65'],
    emblem: tinted(beneGesserit, INK),
    token: factionTokenFixtures.beneGesserit,
  },
} as const satisfies Record<string, PreviewFaction>;

export const ALL_FACTIONS: readonly PreviewFaction[] = [
  BASE_FACTIONS.atreides,
  BASE_FACTIONS.harkonnen,
  BASE_FACTIONS.emperor,
  BASE_FACTIONS.guild,
  BASE_FACTIONS.fremen,
  BASE_FACTIONS.beneGesserit,
];

/* The lobby has no one game to show, so its cards seat a table that is half full. */
export const LOBBY_SEATS: readonly (PreviewFaction | null)[] = [
  BASE_FACTIONS.atreides,
  null,
  BASE_FACTIONS.fremen,
  null,
  BASE_FACTIONS.emperor,
  null,
];

export const HOME_COPY = {
  kicker: 'Dune Play is here',
  title: 'Make Dune yours',
  text: 'Play the Dune board game online in your browser with homebrew.',
  url: 'dune.zone',
} as const;

export const LOBBY_COPY = {
  kicker: 'Play Dune online',
  title: 'Find a game. Take a seat.',
  /* The same words broken after the first sentence, for a title column too narrow to hold both. */
  stacked: 'Find a game.\nTake a seat.',
  text: 'Every faction, in your browser.',
  url: 'dune.zone/play',
} as const;

/** The words an invite card says about its game; a full table invites to watch instead of to sit. */
export function inviteCopy(game: InviteGame) {
  const total = game.seats.length;
  const open = game.seats.filter((seat) => seat === null).length;
  const full = open === 0;
  let openSeats = `${open} seats open`;
  if (full) {
    openSeats = 'Table full';
  } else if (open === 1) {
    openSeats = '1 seat open';
  }
  return {
    kicker: full ? 'A game of Dune is under way' : "You're invited to a game of Dune",
    title: game.name,
    seatsTaken: full ? `All ${total} seats taken` : `${total - open} of ${total} seats taken`,
    openSeats,
    call: full ? 'Come and watch' : 'Take a seat',
    hostedBy: game.host ? `Hosted by ${game.host}` : '',
    taken: total - open,
    total,
    open,
    full,
    url: 'dune.zone/play',
  };
}

/** Generated game names run from two words to five, so a title steps down in size as its name grows. */
export function titleSize(name: string, [small, medium, large]: readonly [number, number, number]): number {
  if (name.length > 32) {
    return small;
  }
  return name.length > 20 ? medium : large;
}

/** Artwork a card can lie on, from the media pipeline's variants: the header band's desert (the poster of its video) and the board. */
export const BACKDROPS = {
  /* Drawn a little larger than the card from its top-left corner, so the poster's bottom-right corner, with its mark, falls outside. */
  desert: { name: 'Desert', src: '/video/band-poster.jpg', width: 1320, height: 743 },
  board: { name: 'Board', src: '/web/homepage/board.png', width: CARD_WIDTH, height: CARD_HEIGHT },
} as const;
export type BackdropName = keyof typeof BACKDROPS;

/* The artwork fills the card; a wash of the card's ground over it keeps the words and tokens on top readable. */
function Backdrop({ name }: { name: BackdropName }) {
  const backdrop = BACKDROPS[name];
  return (
    <>
      <img
        alt=""
        src={resolveAsset(backdrop.src, 'large')}
        width={backdrop.width}
        height={backdrop.height}
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: backdrop.width,
          height: backdrop.height,
          objectFit: 'cover',
        }}
      />
      <div
        style={{
          ...at(0, 0),
          width: CARD_WIDTH,
          height: CARD_HEIGHT,
          backgroundImage: `linear-gradient(100deg, ${GROUND_DEEP}f2 0%, ${GROUND_DEEP}c7 45%, ${GROUND_DEEP}59 100%)`,
        }}
      />
    </>
  );
}

/** The 1200 by 630 ground every card is drawn on, named for whoever reads the picture aloud. */
export function CardGround({
  label,
  background = GROUND,
  backdrop,
  children,
}: {
  label: string;
  background?: string;
  /** Artwork to lie the card on instead of the plain ground. */
  backdrop?: BackdropName | undefined;
  children: ReactNode;
}) {
  return (
    <div
      role="img"
      aria-label={label}
      style={{
        display: 'flex',
        position: 'relative',
        flexShrink: 0,
        width: CARD_WIDTH,
        height: CARD_HEIGHT,
        overflow: 'hidden',
        fontFamily: BODY_FONT,
        color: INK,
        backgroundColor: background,
      }}
    >
      {backdrop && <Backdrop name={backdrop} />}
      {children}
    </div>
  );
}

/** The catalogue card's thin gold inset border. */
export function InsetFrame() {
  return <div style={{ ...at(24, 24), width: 1152, height: 582, border: `1px solid ${GOLD_FAINT}` }} />;
}

/** The site's name, where the catalogue card puts it. */
export function Brand({ left = 60, top = 48 }: { left?: number; top?: number }) {
  return <div style={{ ...at(left, top), ...titleText, color: GOLD, fontSize: 25, letterSpacing: 3 }}>Dune Zone</div>;
}

/** A faction's token, reduced to what a card can draw: a disc in the token's colours with the emblem on it. */
export function FactionDisc({ faction, size, turn = 0 }: { faction: PreviewFaction; size: number; turn?: number }) {
  const emblem = Math.round(size * 0.6);
  if (faction.token) {
    return (
      <div
        style={{
          display: 'flex',
          flexShrink: 0,
          width: size,
          height: size,
          borderRadius: size / 2,
          overflow: 'hidden',
          boxShadow: '0 4px 10px #00000066',
          transform: turn ? `rotate(${turn}deg)` : undefined,
        }}
      >
        <div style={{ display: 'flex', width: size, height: size }}>
          <Token {...faction.token} />
        </div>
      </div>
    );
  }
  return (
    <div
      style={{
        display: 'flex',
        boxSizing: 'border-box',
        flexShrink: 0,
        alignItems: 'center',
        justifyContent: 'center',
        width: size,
        height: size,
        borderRadius: size / 2,
        border: `${size > 80 ? 3 : 2}px solid ${GOLD}`,
        backgroundImage: `linear-gradient(160deg, ${faction.colors[0]}, ${faction.colors[1]})`,
        transform: turn ? `rotate(${turn}deg)` : undefined,
      }}
    >
      <img alt="" src={faction.emblem} width={emblem} height={emblem} />
    </div>
  );
}

/** A seat nobody has taken: the dashed place a token would sit in. */
export function OpenSeat({
  size,
  turn = 0,
  ink = GOLD,
  fill = '#d6c8911a',
}: {
  size: number;
  turn?: number;
  ink?: string;
  fill?: string;
}) {
  return (
    <div
      style={{
        display: 'flex',
        boxSizing: 'border-box',
        flexShrink: 0,
        alignItems: 'center',
        justifyContent: 'center',
        width: size,
        height: size,
        borderRadius: size / 2,
        border: `${size > 80 ? 3 : 2}px dashed ${ink}`,
        backgroundColor: fill,
        color: ink,
        fontFamily: BODY_FONT,
        fontSize: Math.round(size * 0.5),
        lineHeight: 1,
        transform: turn ? `rotate(${turn}deg)` : undefined,
      }}
    >
      +
    </div>
  );
}

/** One seat of a table: the faction sitting there, or the open place. */
export function Seat({ seat, size, turn }: { seat: PreviewFaction | null; size: number; turn?: number }) {
  return seat ? <FactionDisc faction={seat} size={size} turn={turn} /> : <OpenSeat size={size} turn={turn} />;
}
