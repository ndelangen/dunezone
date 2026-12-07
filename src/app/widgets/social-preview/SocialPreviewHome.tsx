import { resolveAsset } from '@shared/media/resolveAsset';
import type { ReactNode } from 'react';

import { at, CARD_HEIGHT, CARD_WIDTH, CardGround } from './socialPreviewShared';

/*
 * The homepage keeps a card of its own: the approved composition of the board, Rulebook pages and homebrew portraits
 * (media/web/homepage-social-play.jpg, docs/technical/homepage.md), now carrying the news that Play is here.
 */

const COMPOSITION = '/web/homepage-social-play.jpg';

/** How much of the composition's old announcement is rewritten: the headline alone, or the copy beneath it too. */
export type HomeAnnouncement = 'headline' | 'headline-and-copy';

/* The composition's own paper and inks, measured from the image, so the new words sit in it as if printed there. */
const PAPER = '#f0e9d6';
const BRONZE = '#665d44';
const HEADLINE_INK = '#212925';
const COPY_INK = '#4a493f';
const DISPLAY_FONT = '"C_Orthodox_Herbertarian", "Orthodox Herbertarian"';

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

/* Paper laid over a part of the old print, with new words set on it. */
function Patch({
  left,
  top,
  width,
  height,
  children,
}: {
  left: number;
  top: number;
  width: number;
  height: number;
  children: ReactNode;
}) {
  return (
    <div style={{ ...at(left, top), width, height, backgroundColor: PAPER, flexDirection: 'column' }}>{children}</div>
  );
}

/** The homepage's link card: the board, Rulebook pages and portraits it has always shown, now saying that Play is here. */
export function HomeAnnouncementCard({ announcement }: { announcement: HomeAnnouncement }) {
  return (
    <CardGround label={`Homepage card, announcement on the ${announcement}`}>
      <Composition />
      {/* "The next chapter / Dune Play / is coming soon." becomes "Now open / Dune Play / is here." */}
      <Patch left={54} top={154} width={390} height={28}>
        <div style={{ marginTop: 3, marginLeft: 10, color: BRONZE, fontSize: 18, letterSpacing: 3.6 }}>NOW OPEN</div>
      </Patch>
      <Patch left={54} top={318} width={390} height={52}>
        <div style={{ marginLeft: 8, color: HEADLINE_INK, fontFamily: DISPLAY_FONT, fontSize: 45, lineHeight: 1.1 }}>
          IS HERE.
        </div>
      </Patch>
      {announcement === 'headline-and-copy' && (
        <Patch left={58} top={396} width={384} height={76}>
          <div style={{ marginLeft: 8, color: COPY_INK, fontSize: 24, lineHeight: 1.5 }}>
            Play the Dune board game online.
          </div>
          <div style={{ marginLeft: 8, color: COPY_INK, fontSize: 24, lineHeight: 1.5 }}>
            With homebrew, in your browser.
          </div>
        </Patch>
      )}
    </CardGround>
  );
}
