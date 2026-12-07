import type { ReactNode } from 'react';

import {
  at,
  BODY,
  Brand,
  CardGround,
  GOLD,
  HOME_COPY,
  InsetFrame,
  inviteCopy,
  LOBBY_COPY,
  MUTED,
  Seat,
  titleSize,
  titleText,
} from './socialPreviewShared';
import type { InviteGame } from './socialPreviewShared';

/*
 * Direction A, the evolved catalogue card: the frame, the text column on the left and the artwork slot on the right are
 * the ones every catalogue page's card already has, so these three sit in a feed beside a faction's or a card's link
 * without looking like another site.
 */

const ART_LEFT = 730;
const ART_SIZE = 400;

function CatalogueCard({
  label,
  kicker,
  title,
  fontSize,
  text,
  url,
  art,
}: {
  label: string;
  kicker: string;
  title: string;
  fontSize: number;
  text: string;
  url: string;
  art: ReactNode;
}) {
  return (
    <CardGround label={label}>
      <InsetFrame />
      <Brand />
      <div style={{ ...at(60, 138), width: 620, flexDirection: 'column' }}>
        <div style={{ color: MUTED, fontSize: 22, letterSpacing: 4 }}>{kicker.toUpperCase()}</div>
        <div style={{ ...titleText, fontSize, marginTop: 20 }}>{title}</div>
        <div style={{ fontSize: 30, lineHeight: 1.3, marginTop: 22, color: BODY }}>{text}</div>
      </div>
      <div
        style={{
          ...at(ART_LEFT, 115),
          width: ART_SIZE,
          height: ART_SIZE,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {art}
      </div>
      <div style={{ ...at(60, 552), fontSize: 24, color: GOLD }}>{url}</div>
    </CardGround>
  );
}

/** The homepage's card in the catalogue style: the headline beside the cover painting. */
export function CatalogueHomeCard() {
  return (
    <CatalogueCard
      label="Homepage card, catalogue style"
      kicker={HOME_COPY.kicker}
      title={HOME_COPY.title}
      fontSize={68}
      text={HOME_COPY.text}
      url={HOME_COPY.url}
      art={
        <div
          style={{
            display: 'flex',
            boxSizing: 'border-box',
            width: ART_SIZE,
            height: ART_SIZE,
            border: `2px solid ${GOLD}`,
          }}
        >
          <img alt="" src="/page/cover-a.svg" width={ART_SIZE - 4} height={ART_SIZE - 4} />
        </div>
      }
    />
  );
}

/** The lobby's card in the catalogue style: the invitation to sit beside the board everyone plays on. */
export function CatalogueLobbyCard() {
  return (
    <CatalogueCard
      label="Lobby card, catalogue style"
      kicker={LOBBY_COPY.kicker}
      title={LOBBY_COPY.stacked}
      fontSize={62}
      text={LOBBY_COPY.text}
      url={LOBBY_COPY.url}
      art={<img alt="" src="/page/map.svg" width={ART_SIZE} height={ART_SIZE} />}
    />
  );
}

/** A game's invite in the catalogue style: the game's name beside its seats, the open ones left as dashed places. */
export function CatalogueInviteCard({ game }: { game: InviteGame }) {
  const copy = inviteCopy(game);
  let columns = 6;
  if (copy.total <= 9) {
    columns = 3;
  } else if (copy.total <= 16) {
    columns = 4;
  }
  const gap = columns === 3 ? 26 : 14;
  const size = Math.floor((ART_SIZE - gap * (columns - 1)) / columns);
  return (
    <CatalogueCard
      label={`Invite card for ${game.name}, catalogue style`}
      kicker={copy.kicker}
      title={copy.title}
      fontSize={titleSize(game.name, [54, 58, 66])}
      text={[game.ruleset, copy.seatsTaken, copy.hostedBy].filter(Boolean).join(' · ')}
      url={copy.url}
      art={
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            alignContent: 'center',
            width: ART_SIZE,
            gap,
          }}
        >
          {game.seats.map((seat, index) => (
            // oxlint-disable-next-line react/no-array-index-key -- seats have no identity on a card beyond their place
            <Seat key={index} seat={seat} size={size} />
          ))}
        </div>
      }
    />
  );
}
