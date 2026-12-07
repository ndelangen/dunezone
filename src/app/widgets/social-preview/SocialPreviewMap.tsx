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
 * Direction E, the map: the Arrakis board fills the ground, with one strong title band across it. The seats are a row
 * of tokens under the band, standing on the map.
 */

const MAP_SIZE = 900;
const SEATS_TOP = 474;
const SEATS_SPAN = 860;

function MapCard({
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
  const gap = seats.length > 8 ? 8 : 18;
  const size = Math.min(100, Math.floor((SEATS_SPAN - gap * (seats.length - 1)) / seats.length));
  return (
    <CardGround label={label}>
      <img
        alt=""
        src="/page/map.svg"
        width={MAP_SIZE}
        height={MAP_SIZE}
        style={{ position: 'absolute', left: 420, top: (630 - MAP_SIZE) / 2 }}
      />
      {/* The ground comes back over the map's left half, so the brand and the seats keep their contrast. */}
      <div
        style={{
          ...at(0, 0),
          width: CARD_WIDTH,
          height: 630,
          backgroundImage: 'linear-gradient(90deg, #172e30 0%, #172e30f2 36%, #172e3099 70%, #172e3066 100%)',
        }}
      />
      <InsetFrame />
      <Brand />
      <div
        style={{
          ...at(0, 124),
          width: CARD_WIDTH,
          flexDirection: 'column',
          padding: '24px 60px 26px',
          backgroundColor: '#0f2022f0',
          borderTop: `2px solid ${GOLD}`,
          borderBottom: `2px solid ${GOLD}`,
        }}
      >
        <div style={{ color: MUTED, fontSize: 22, letterSpacing: 4 }}>{kicker.toUpperCase()}</div>
        <div style={{ ...titleText, fontSize, marginTop: 14 }}>{title}</div>
        <div style={{ fontSize: 30, lineHeight: 1.3, marginTop: 12, color: BODY }}>{text}</div>
      </div>
      <div style={{ ...at(60, SEATS_TOP), height: 100, alignItems: 'center', gap }}>
        {seats.map((seat, index) => (
          // oxlint-disable-next-line react/no-array-index-key -- seats have no identity on a card beyond their place
          <Seat key={index} seat={seat} size={size} />
        ))}
      </div>
      <div
        style={{
          ...at(CARD_WIDTH - 60 - 240, 540),
          width: 240,
          justifyContent: 'center',
          padding: '6px 0',
          fontSize: 24,
          color: GOLD,
          backgroundColor: '#0f2022f0',
          border: `1px solid ${GOLD}`,
        }}
      >
        {url}
      </div>
    </CardGround>
  );
}

/** The homepage's card on the map: the headline across Arrakis, the six factions and the reader's own place below. */
export function MapHomeCard() {
  return (
    <MapCard
      label="Homepage card, map style"
      kicker={HOME_COPY.kicker}
      title={HOME_COPY.title}
      fontSize={84}
      text={HOME_COPY.text}
      url={HOME_COPY.url}
      seats={[...ALL_FACTIONS, null]}
    />
  );
}

/** The lobby's card on the map: the invitation to sit across Arrakis, over a table half seated. */
export function MapLobbyCard() {
  return (
    <MapCard
      label="Lobby card, map style"
      kicker={LOBBY_COPY.kicker}
      title={LOBBY_COPY.title}
      fontSize={66}
      text={LOBBY_COPY.text}
      url={LOBBY_COPY.url}
      seats={LOBBY_SEATS}
    />
  );
}

/** A game's invite on the map: the game's name across Arrakis, its seats in a row below with the open ones dashed. */
export function MapInviteCard({ game }: { game: InviteGame }) {
  const copy = inviteCopy(game);
  return (
    <MapCard
      label={`Invite card for ${game.name}, map style`}
      kicker={copy.kicker}
      title={copy.title}
      fontSize={titleSize(game.name, [54, 62, 76])}
      text={[game.ruleset, copy.seatsTaken, copy.hostedBy].filter(Boolean).join(' · ')}
      url={copy.url}
      seats={game.seats}
    />
  );
}
