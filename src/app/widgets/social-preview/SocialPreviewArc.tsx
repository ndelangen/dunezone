import {
  ALL_FACTIONS,
  at,
  BODY,
  Brand,
  CARD_WIDTH,
  CardGround,
  GOLD,
  HOME_COPY,
  InsetFrame,
  inviteCopy,
  LOBBY_COPY,
  LOBBY_SEATS,
  MUTED,
  Seat,
  titleSize,
  titleText,
} from './socialPreviewShared';
import type { InviteGame, PreviewFaction } from './socialPreviewShared';

/*
 * Direction B, the token arc: the homepage's "Choose your side" row of tokens on a shallow arc, under one big centred
 * title. The arc is the table's seats, so an open seat is a dashed place in the row.
 */

const ARC_TOP = 404;
const ARC_SPAN = 1040;
const ARC_DROP = 58;
const ARC_TURN = 15;

function TokenArc({ seats }: { seats: readonly (PreviewFaction | null)[] }) {
  const count = seats.length;
  const gap = count > 8 ? 10 : 22;
  const size = Math.min(128, Math.floor((ARC_SPAN - gap * (count - 1)) / count));
  const half = Math.max(1, (count - 1) / 2);
  return (
    <>
      {seats.map((seat, index) => {
        /* Minus one at the row's left end, plus one at its right, so any seat count draws the same arc. */
        const offset = (index - (count - 1) / 2) / half;
        return (
          <div
            // oxlint-disable-next-line react/no-array-index-key -- seats have no identity on a card beyond their place
            key={index}
            style={at(
              CARD_WIDTH / 2 + (index - (count - 1) / 2) * (size + gap) - size / 2,
              ARC_TOP + (128 - size) / 2 + offset * offset * ARC_DROP
            )}
          >
            <Seat seat={seat} size={size} turn={Math.round(offset * ARC_TURN)} />
          </div>
        );
      })}
    </>
  );
}

function ArcCard({
  label,
  kicker,
  title,
  fontSize,
  text,
  url,
  seats,
}: {
  label: string;
  kicker: string;
  title: string;
  fontSize: number;
  text: string;
  url: string;
  seats: readonly (PreviewFaction | null)[];
}) {
  return (
    <CardGround label={label}>
      <InsetFrame />
      <Brand />
      <div style={{ ...at(0, 46), width: CARD_WIDTH - 60, justifyContent: 'flex-end', fontSize: 24, color: GOLD }}>
        {url}
      </div>
      <div
        style={{
          ...at(80, 96),
          width: CARD_WIDTH - 160,
          height: 300,
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
        }}
      >
        <div style={{ color: MUTED, fontSize: 24, letterSpacing: 5 }}>{kicker.toUpperCase()}</div>
        <div style={{ ...titleText, fontSize, marginTop: 14 }}>{title}</div>
        <div style={{ fontSize: 30, lineHeight: 1.3, marginTop: 16, color: BODY }}>{text}</div>
      </div>
      <TokenArc seats={seats} />
    </CardGround>
  );
}

/** The homepage's card as a token arc: the six factions and, after them, the place for the reader's own. */
export function ArcHomeCard() {
  return (
    <ArcCard
      label="Homepage card, token arc style"
      kicker={HOME_COPY.kicker}
      title={HOME_COPY.title}
      fontSize={88}
      text={HOME_COPY.text}
      url={HOME_COPY.url}
      seats={[...ALL_FACTIONS, null]}
    />
  );
}

/** The lobby's card as a token arc: a table half seated, its open places waiting. */
export function ArcLobbyCard() {
  return (
    <ArcCard
      label="Lobby card, token arc style"
      kicker={LOBBY_COPY.kicker}
      title={LOBBY_COPY.title}
      fontSize={68}
      text={LOBBY_COPY.text}
      url={LOBBY_COPY.url}
      seats={LOBBY_SEATS}
    />
  );
}

/** A game's invite as a token arc: the game's own seats in a row, each open one a dashed place. */
export function ArcInviteCard({ game }: { game: InviteGame }) {
  const copy = inviteCopy(game);
  return (
    <ArcCard
      label={`Invite card for ${game.name}, token arc style`}
      kicker={copy.kicker}
      title={copy.title}
      fontSize={titleSize(game.name, [54, 62, 76])}
      text={[game.ruleset, copy.seatsTaken, copy.hostedBy].filter(Boolean).join(' · ')}
      url={copy.url}
      seats={game.seats}
    />
  );
}
