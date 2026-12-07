import {
  ALL_FACTIONS,
  at,
  Brand,
  CARD_WIDTH,
  CardGround,
  GOLD,
  GROUND,
  GROUND_DEEP,
  HOME_COPY,
  INK,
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
 * Direction D, the boarding pass: the Create a game page's pass, sent on. The pass is the app's paper, where the game
 * is named, and its stub is already the table's dark ground, where the seats are counted.
 */

/* On a plain ground the pass fills the card; on artwork it is a smaller pass held over it, so the picture shows around it. */
const PLAIN = { left: 60, top: 100, height: 474, main: 730, stub: 350 };
const OVER_ART = { left: 60, top: 118, height: 430, main: 600, stub: 300 };
const NOTCH = 24;
const PAPER_MUTED = '#172e30b3';

type Fact = { label: string; value: string };

function StubSeats({ seats, stubWidth }: { seats: readonly (PreviewFaction | null)[]; stubWidth: number }) {
  const width = stubWidth - 64;
  let columns = 6;
  if (seats.length <= 6) {
    columns = 3;
  } else if (seats.length <= 12) {
    columns = 4;
  }
  const gap = columns === 3 ? 16 : 8;
  const size = Math.floor((width - gap * (columns - 1)) / columns);
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', width, gap }}>
      {seats.map((seat, index) => (
        // oxlint-disable-next-line react/no-array-index-key -- seats have no identity on a card beyond their place
        <Seat key={index} seat={seat} size={size} />
      ))}
    </div>
  );
}

function PassCard({
  label,
  kicker,
  title,
  fontSize,
  text,
  facts,
  url,
  stub,
  backdrop,
}: {
  backdrop?: BackdropName | undefined;
  label: string;
  kicker: string;
  title: string;
  fontSize: number;
  text?: string;
  facts: readonly Fact[];
  url: string;
  stub: { label: string; count: string; countSize: number; seats: readonly (PreviewFaction | null)[]; foot: string };
}) {
  const {
    left: PASS_LEFT,
    top: PASS_TOP,
    height: PASS_HEIGHT,
    main: MAIN_WIDTH,
    stub: STUB_WIDTH,
  } = backdrop ? OVER_ART : PLAIN;
  const scale = backdrop ? 0.88 : 1;
  const perforation = PASS_LEFT + MAIN_WIDTH;
  return (
    <CardGround label={label} backdrop={backdrop}>
      <Brand top={40} />
      <div style={{ ...at(0, 38), width: CARD_WIDTH - 60, justifyContent: 'flex-end', fontSize: 24, color: GOLD }}>
        {url}
      </div>
      <div
        style={{
          ...at(PASS_LEFT, PASS_TOP),
          width: MAIN_WIDTH,
          height: PASS_HEIGHT,
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '36px 44px',
          borderRadius: '26px 0 0 26px',
          backgroundColor: INK,
          color: GROUND_DEEP,
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ color: PAPER_MUTED, fontSize: 22, letterSpacing: 4 }}>{kicker.toUpperCase()}</div>
          <div style={{ ...titleText, fontSize: Math.round(fontSize * scale), marginTop: 16 }}>{title}</div>
          {text && <div style={{ fontSize: 28, lineHeight: 1.3, marginTop: 14 }}>{text}</div>}
        </div>
        <div
          style={{ display: 'flex', gap: backdrop ? 32 : 44, paddingTop: 16, borderTop: `2px solid ${PAPER_MUTED}` }}
        >
          {facts.map((fact) => (
            <div key={fact.label} style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ color: PAPER_MUTED, fontSize: 19, letterSpacing: 3 }}>{fact.label.toUpperCase()}</div>
              <div style={{ fontSize: backdrop ? 28 : 32, lineHeight: 1.2 }}>{fact.value}</div>
            </div>
          ))}
        </div>
      </div>
      <div
        style={{
          ...at(perforation, PASS_TOP),
          width: STUB_WIDTH,
          height: PASS_HEIGHT,
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '32px 30px 32px 32px',
          borderRadius: '0 26px 26px 0',
          border: `2px solid ${GOLD}`,
          borderLeft: `3px dashed ${GOLD}`,
          backgroundColor: GROUND_DEEP,
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ color: MUTED, fontSize: 19, letterSpacing: 3 }}>{stub.label.toUpperCase()}</div>
          <div style={{ ...titleText, fontSize: Math.round(stub.countSize * scale), marginTop: 6 }}>{stub.count}</div>
        </div>
        <StubSeats seats={stub.seats} stubWidth={STUB_WIDTH} />
        <div style={{ fontSize: 28, color: GOLD }}>{stub.foot}</div>
      </div>
      {/* The two notches a pass is torn along: discs of the card's ground over the perforation's ends. */}
      {[PASS_TOP - NOTCH, PASS_TOP + PASS_HEIGHT - NOTCH].map((top) => (
        <div
          key={top}
          style={{
            ...at(perforation - NOTCH, top),
            width: NOTCH * 2,
            height: NOTCH * 2,
            borderRadius: NOTCH,
            backgroundColor: backdrop ? GROUND_DEEP : GROUND,
            border: backdrop ? `2px solid ${GOLD}` : undefined,
          }}
        />
      ))}
    </CardGround>
  );
}

/** The homepage's card as a boarding pass: from the browser to Arrakis, any faction admitted. */
export function PassHomeCard() {
  return (
    <PassCard
      label="Homepage card, boarding pass style"
      kicker={HOME_COPY.kicker}
      title={HOME_COPY.title}
      fontSize={64}
      text={HOME_COPY.text}
      facts={[
        { label: 'From', value: 'Your browser' },
        { label: 'To', value: 'Arrakis' },
        { label: 'Fare', value: 'Free' },
      ]}
      url={HOME_COPY.url}
      stub={{ label: 'Admits', count: 'Any faction', countSize: 38, seats: ALL_FACTIONS, foot: 'Even your own' }}
    />
  );
}

/** The lobby's card as a boarding pass: a pass with seats still to be claimed. */
export function PassLobbyCard({ backdrop }: { backdrop?: BackdropName } = {}) {
  return (
    <PassCard
      backdrop={backdrop}
      label="Lobby card, boarding pass style"
      kicker={LOBBY_COPY.kicker}
      title={LOBBY_COPY.stacked}
      fontSize={60}
      text={LOBBY_COPY.text}
      facts={[
        { label: 'To', value: 'Arrakis' },
        { label: 'Boarding', value: 'Now' },
        { label: 'Gate', value: LOBBY_COPY.url },
      ]}
      url={LOBBY_COPY.url}
      stub={{ label: 'Seats', count: 'Open', countSize: 54, seats: LOBBY_SEATS, foot: 'Take yours' }}
    />
  );
}

/** A game's invite as a boarding pass: the game's name on the paper, its seats counted on the stub. */
export function PassInviteCard({ game, backdrop }: { game: InviteGame; backdrop?: BackdropName }) {
  const copy = inviteCopy(game);
  return (
    <PassCard
      backdrop={backdrop}
      label={`Invite card for ${game.name}, boarding pass style`}
      kicker={copy.kicker}
      title={copy.title}
      fontSize={titleSize(game.name, [54, 60, 68])}
      facts={[
        { label: 'Ruleset', value: game.ruleset },
        ...(game.host ? [{ label: 'Host', value: game.host }] : []),
        { label: 'To', value: 'Arrakis' },
      ]}
      url={copy.url}
      stub={{
        label: 'Seats taken',
        count: `${copy.taken} of ${copy.total}`,
        countSize: 54,
        seats: game.seats,
        foot: copy.full ? 'Come and watch' : 'Take one.',
      }}
    />
  );
}
