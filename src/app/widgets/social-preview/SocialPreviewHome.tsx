import { resolveAsset } from '@shared/media/resolveAsset';

import { at, CARD_HEIGHT, CARD_WIDTH, CardGround, GOLD, GROUND_DEEP, INK, titleText } from './socialPreviewShared';

/*
 * The homepage keeps a card of its own: the approved composition of the board, Rulebook pages and homebrew portraits
 * (media/web/homepage-social-play.jpg, docs/technical/homepage.md), now carrying the news that Play is here.
 */

const COMPOSITION = '/web/homepage-social-play.jpg';

/** Which way the announcement is set on the composition: a stamp in a corner, or a band along the foot. */
export type HomeAnnouncement = 'stamp' | 'band';

function Composition() {
  return (
    <img
      alt=""
      src={resolveAsset(COMPOSITION, 'large')}
      width={CARD_WIDTH}
      height={CARD_HEIGHT}
      style={{ position: 'absolute', left: 0, top: 0, width: CARD_WIDTH, height: CARD_HEIGHT, objectFit: 'cover' }}
    />
  );
}

/* A round seal pressed onto the corner of the picture, turned a little, like a release stamp. */
function Stamp() {
  const size = 230;
  return (
    <div
      style={{
        ...at(CARD_WIDTH - size - 36, 30),
        width: size,
        height: size,
        borderRadius: size / 2,
        border: `4px solid ${GOLD}`,
        backgroundColor: GROUND_DEEP,
        alignItems: 'center',
        justifyContent: 'center',
        transform: 'rotate(-10deg)',
        boxShadow: '0 10px 24px #00000080',
      }}
    >
      <div
        style={{
          display: 'flex',
          boxSizing: 'border-box',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          width: size - 22,
          height: size - 22,
          borderRadius: (size - 22) / 2,
          border: `1px dashed ${GOLD}`,
        }}
      >
        <div style={{ color: GOLD, fontSize: 20, letterSpacing: 4 }}>NOW OPEN</div>
        <div style={{ ...titleText, color: INK, fontSize: 40, textAlign: 'center', marginTop: 6 }}>{'Dune\nPlay'}</div>
        <div style={{ color: GOLD, fontSize: 20, letterSpacing: 2, marginTop: 8 }}>is here</div>
      </div>
    </div>
  );
}

/* A dark band across the foot of the picture, with the announcement and where to play. */
function Band() {
  const height = 120;
  return (
    <div
      style={{
        ...at(0, CARD_HEIGHT - height),
        width: CARD_WIDTH,
        height,
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 56px',
        backgroundImage: `linear-gradient(90deg, ${GROUND_DEEP}f5, ${GROUND_DEEP}e0)`,
        borderTop: `3px solid ${GOLD}`,
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <div style={{ color: GOLD, fontSize: 22, letterSpacing: 4 }}>NOW OPEN</div>
        <div style={{ ...titleText, color: INK, fontSize: 48 }}>Dune Play is here</div>
      </div>
      <div
        style={{
          display: 'flex',
          padding: '12px 26px',
          borderRadius: 40,
          backgroundColor: GOLD,
          color: GROUND_DEEP,
          fontSize: 30,
        }}
      >
        Play at dune.zone
      </div>
    </div>
  );
}

/** The homepage's link card: the board, Rulebook pages and portraits it has always shown, with Play's release announced on it. */
export function HomeAnnouncementCard({ announcement }: { announcement: HomeAnnouncement }) {
  return (
    <CardGround label={`Homepage card, announcement as a ${announcement}`}>
      <Composition />
      {announcement === 'stamp' ? <Stamp /> : <Band />}
    </CardGround>
  );
}
