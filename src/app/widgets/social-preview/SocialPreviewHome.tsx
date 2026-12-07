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

/* The composition's own inks and faces, measured from the image, so the new words sit in it as if printed there. */
const BRONZE = '#665d44';
const HEADLINE_INK = '#212925';
const COPY_INK = '#4a493f';
const DISPLAY_FONT = '"C_Desdemona", Desdemona';
const KICKER_FONT = '"C_Copperplate_Gothic", Copperplate';

/* The paper darkens a little to the right, so a patch follows it rather than lying on it as one flat colour. */
const KICKER_PAPER = 'linear-gradient(90deg, #f0e9d6, #efe7d3 25%, #eee7d4 75%, #ede6d3)';
const HEADLINE_PAPER =
  'linear-gradient(90deg, #f0e9d4, #f0e9d5 15%, #ede9d7 30%, #e9e6d6 45%, #efe8d3 60%, #eee8d6 80%, #efe8d5)';
const COPY_PAPER = 'linear-gradient(90deg, #f0e9d6, #efe8d5 50%, #eee7d4)';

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

/* Paper laid over just the old words, never wider than their ink, with the new words set on it. */
function Patch({
  left,
  top,
  width,
  height,
  paper,
  children,
}: {
  left: number;
  top: number;
  width: number;
  height: number;
  paper: string;
  children: ReactNode;
}) {
  return (
    <div style={{ ...at(left, top), width, height, backgroundImage: paper, flexDirection: 'column' }}>{children}</div>
  );
}

/** The homepage's link card: the board, Rulebook pages and portraits it has always shown, now saying that Play is here. */
export function HomeAnnouncementCard({ announcement }: { announcement: HomeAnnouncement }) {
  return (
    <CardGround label={`Homepage card, announcement on the ${announcement}`}>
      <Composition />
      {/* "The next chapter / Dune Play / is coming soon." becomes "Now open / Dune Play / is here." */}
      <Patch left={56} top={156} width={240} height={25} paper={KICKER_PAPER}>
        <div
          style={{
            ...at(8, 4),
            color: BRONZE,
            fontFamily: KICKER_FONT,
            fontSize: 18,
            letterSpacing: 1.2,
            lineHeight: 1,
          }}
        >
          NOW OPEN
        </div>
      </Patch>
      <Patch left={56} top={323} width={328} height={43} paper={HEADLINE_PAPER}>
        <div
          style={{
            ...at(4, -1),
            color: HEADLINE_INK,
            fontFamily: DISPLAY_FONT,
            fontSize: 41.5,
            letterSpacing: 2.2,
            lineHeight: 1,
          }}
        >
          IS HERE.
        </div>
      </Patch>
      {announcement === 'headline-and-copy' && (
        <Patch left={58} top={396} width={384} height={76} paper={COPY_PAPER}>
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
