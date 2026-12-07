import { createElement } from 'react';
import type { CSSProperties, ReactNode } from 'react';

/*
 * Link-preview cards. The invite cards are drawn by Satori in the publisher worker (workers/publisher/play-invite-card.tsx),
 * so this file and the cards the worker draws keep to what Satori lays out: flex boxes, absolute positions, borders,
 * gradients and sized images, all as inline styles, and they import nothing the worker's bundle cannot (no aliases,
 * no raw imports, no app components). The colours are the catalogue card's.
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

/**
 * A faction as a card draws it: its name and its token's two colours, with its token face when there is one.
 * In the app a face is the real token renderer;
 * in the worker it is the faction's published token picture.
 */
export type PreviewFaction = {
  name: string;
  colors: readonly [string, string];
  /** The emblem as an image source, drawn on the plain disc when the faction has no face. */
  emblem?: string;
  face?: ReactNode;
  /** The published token picture's bytes or address, for the worker. */
  image?: string | ArrayBuffer;
};

/** The game an invite card is about. A seat holds the faction sitting there, or `null` while it is open. */
export type InviteGame = {
  name: string;
  ruleset: string;
  host?: string;
  seats: readonly (PreviewFaction | null)[];
};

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

/**
 * A picture a card draws, by address in the app and by its bytes in the worker.
 * Satori reads an image's bytes from an ArrayBuffer source, which React's own image props do not type, so the element is made directly.
 */
export function CardImage({
  src,
  width,
  height,
  style,
}: {
  src: string | ArrayBuffer;
  width: number;
  height: number;
  style?: CSSProperties;
}) {
  return createElement('img', { alt: '', src, width, height, style });
}

/** Artwork a card can lie on, at the size it is drawn. */
export type CardBackdrop = { src: string | ArrayBuffer; width: number; height: number };

/**
 * The header band's desert, the poster of its video: drawn a little larger than the card from its top-left corner, so the poster's bottom-right corner, with its mark, falls outside.
 */
export const DESERT_BACKDROP = { src: '/video/band-poster.jpg', width: 1320, height: 743 } as const;

/* The artwork fills the card; a wash of the card's ground over it keeps the words and tokens on top readable. */
function Backdrop({ backdrop }: { backdrop: CardBackdrop }) {
  return (
    <>
      <CardImage
        src={backdrop.src}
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
  backdrop?: CardBackdrop | undefined;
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
      {backdrop && <Backdrop backdrop={backdrop} />}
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

/** A faction's token: its face when the card has one, otherwise a disc in the token's colours with the emblem on it. */
export function FactionDisc({ faction, size, turn = 0 }: { faction: PreviewFaction; size: number; turn?: number }) {
  const emblem = Math.round(size * 0.6);
  /* Satori rejects a transform key that holds nothing, so an unturned disc has none. */
  const rotate: CSSProperties = turn ? { transform: `rotate(${turn}deg)` } : {};
  if (faction.face || faction.image) {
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
          ...rotate,
        }}
      >
        {faction.face ? (
          <div style={{ display: 'flex', width: size, height: size }}>{faction.face}</div>
        ) : (
          <CardImage src={faction.image!} width={size} height={size} style={{ borderRadius: size / 2 }} />
        )}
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
        ...rotate,
      }}
    >
      {faction.emblem && <CardImage src={faction.emblem} width={emblem} height={emblem} />}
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
        ...(turn ? { transform: `rotate(${turn}deg)` } : {}),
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
