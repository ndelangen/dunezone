import {
  ALL_FACTIONS,
  at,
  BODY,
  Brand,
  CardGround,
  GOLD,
  GROUND_DEEP,
  GROUND_LIFT,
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
import type { BackdropName, InviteGame, PreviewFaction } from './socialPreviewShared';

/*
 * Direction C, the seat ring: the table seen from above, the Arrakis board in its middle and the seats around it. An
 * invite shows the game's own table, so the open seats are the picture's subject.
 */

const TABLE_X = 905;
const TABLE_Y = 315;
const TABLE_RADIUS = 160;
const BOARD_SIZE = 280;
const SEAT_RADIUS = 212;

function SeatRing({ seats }: { seats: readonly (PreviewFaction | null)[] }) {
  const count = seats.length;
  const size = Math.min(96, Math.floor((2 * Math.PI * SEAT_RADIUS) / count) - 12);
  return (
    <>
      <div
        style={{
          ...at(TABLE_X - TABLE_RADIUS, TABLE_Y - TABLE_RADIUS),
          width: TABLE_RADIUS * 2,
          height: TABLE_RADIUS * 2,
          borderRadius: TABLE_RADIUS,
          border: `2px solid ${GOLD}`,
          backgroundImage: `radial-gradient(circle, ${GROUND_LIFT}, ${GROUND_DEEP})`,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <img alt="" src="/page/map.svg" width={BOARD_SIZE} height={BOARD_SIZE} />
      </div>
      {seats.map((seat, index) => {
        /* The first seat sits at the top of the table and the rest follow clockwise. */
        const angle = (index / count) * 2 * Math.PI - Math.PI / 2;
        return (
          <div
            // oxlint-disable-next-line react/no-array-index-key -- seats have no identity on a card beyond their place
            key={index}
            style={at(
              Math.round(TABLE_X + Math.cos(angle) * SEAT_RADIUS - size / 2),
              Math.round(TABLE_Y + Math.sin(angle) * SEAT_RADIUS - size / 2)
            )}
          >
            <Seat seat={seat} size={size} />
          </div>
        );
      })}
    </>
  );
}

function RingCard({
  label,
  kicker,
  title,
  fontSize,
  text,
  url,
  seats,
  backdrop,
}: {
  backdrop?: BackdropName | undefined;
  label: string;
  kicker: string;
  title: string;
  fontSize: number;
  text: string;
  url: string;
  seats: readonly (PreviewFaction | null)[];
}) {
  return (
    <CardGround label={label} backdrop={backdrop}>
      <InsetFrame />
      <Brand />
      <div style={{ ...at(60, 132), width: 570, flexDirection: 'column' }}>
        <div style={{ color: MUTED, fontSize: 22, letterSpacing: 4 }}>{kicker.toUpperCase()}</div>
        <div style={{ ...titleText, fontSize, marginTop: 20 }}>{title}</div>
        <div style={{ fontSize: 30, lineHeight: 1.3, marginTop: 22, color: BODY, whiteSpace: 'pre-wrap' }}>{text}</div>
      </div>
      <SeatRing seats={seats} />
      <div style={{ ...at(60, 552), fontSize: 24, color: GOLD }}>{url}</div>
    </CardGround>
  );
}

/** The homepage's card as a seat ring: the six factions seated around the board. */
export function RingHomeCard() {
  return (
    <RingCard
      label="Homepage card, seat ring style"
      kicker={HOME_COPY.kicker}
      title={HOME_COPY.title}
      fontSize={68}
      text={HOME_COPY.text}
      url={HOME_COPY.url}
      seats={ALL_FACTIONS}
    />
  );
}

/** The lobby's card as a seat ring: a table with every other seat still open. */
export function RingLobbyCard() {
  return (
    <RingCard
      label="Lobby card, seat ring style"
      kicker={LOBBY_COPY.kicker}
      title={LOBBY_COPY.stacked}
      fontSize={62}
      text={LOBBY_COPY.text}
      url={LOBBY_COPY.url}
      seats={LOBBY_SEATS}
    />
  );
}

/** A game's invite as a seat ring: the game's table from above, with the seats that are still open left empty. */
export function RingInviteCard({ game, backdrop }: { game: InviteGame; backdrop?: BackdropName }) {
  const copy = inviteCopy(game);
  return (
    <RingCard
      backdrop={backdrop}
      label={`Invite card for ${game.name}, seat ring style`}
      kicker={copy.kicker}
      title={copy.title}
      fontSize={titleSize(game.name, [54, 56, 62])}
      text={[`${game.ruleset} · ${copy.seatsTaken}`, copy.hostedBy].filter(Boolean).join('\n')}
      url={copy.url}
      seats={game.seats}
    />
  );
}
