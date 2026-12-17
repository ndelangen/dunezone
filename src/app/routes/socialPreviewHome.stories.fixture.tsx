import {
  at,
  BODY,
  BODY_FONT,
  CARD_HEIGHT,
  CARD_WIDTH,
  CardGround,
  CardImage,
  DESERT_BACKDROP,
  FactionDisc,
  GOLD,
  GROUND,
  GROUND_DEEP,
  INK,
  TITLE_FONT,
} from '@shared/socialPreview/cardKit';
import type { CSSProperties } from 'react';

import { ALL_FACTIONS } from './socialPreviewFactions.stories.fixture';

/*
 * The homepage's link preview (Norbert's pick "10d", 2026-12-07): the header's desert after dark, the moon up, a
 * column of troops crossing the dunes in silhouette, and the six base factions' tokens in a row under the words.
 * It is rendered once to public/social-preview/homepage.jpg (docs/technical/homepage.md).
 */

const DISPLAY_FONT = '"C_Desdemona", Desdemona';

/* A line of the Dune display face, which is drawn in capitals. */
const display = (fontSize: number, color: string): CSSProperties => ({
  fontFamily: DISPLAY_FONT,
  fontSize,
  lineHeight: 1,
  letterSpacing: Math.round(fontSize * 0.04),
  color,
  whiteSpace: 'nowrap',
});

/* Troops crossing the dunes, by their vector's own proportions; drawn in the vector's black, they stand as silhouettes. */
const MARCH = [
  { troop: 'banner-marshal', left: 470, height: 232, ratio: 1024 / 1536 },
  { troop: 'blade-dancer', left: 622, height: 176, ratio: 1047 / 1221 },
  { troop: 'drum-herald', left: 776, height: 224, ratio: 611 / 1332 },
  { troop: 'hook-climber', left: 868, height: 172, ratio: 818 / 1236 },
  { troop: 'mantis-guard', left: 986, height: 184, ratio: 750 / 1107 },
  { troop: 'raptor-keeper', left: 1084, height: 150, ratio: 993 / 1248 },
] as const;
const MARCH_GROUND = 612;
const MOON = { left: 936, top: 52, size: 150 };
const TOKEN_ROW = { left: 64, top: 522, size: 70, step: 82 };
const COPY_TOP = 428;

/** The homepage's 1200 by 630 link picture; callers own where it is captured, this owns the whole composition. */
export function HomeCard() {
  return (
    <CardGround label="Homepage card: Dune Play is here. Make Dune yours." background={GROUND_DEEP}>
      <CardImage
        src={DESERT_BACKDROP.src}
        width={DESERT_BACKDROP.width}
        height={DESERT_BACKDROP.height}
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: DESERT_BACKDROP.width,
          height: DESERT_BACKDROP.height,
          objectFit: 'cover',
        }}
      />
      {/* Night falls from the top: the sky goes dark and the sand keeps enough light to carry the silhouettes. */}
      <div
        style={{
          ...at(0, 0),
          width: CARD_WIDTH,
          height: CARD_HEIGHT,
          backgroundImage: `linear-gradient(180deg, ${GROUND_DEEP}f2 0%, ${GROUND_DEEP}d9 50%, ${GROUND}8c 100%)`,
        }}
      />
      <div
        style={{
          ...at(MOON.left - 16, MOON.top - 16),
          width: MOON.size + 32,
          height: MOON.size + 32,
          borderRadius: MOON.size / 2 + 16,
          backgroundColor: `${GOLD}26`,
        }}
      />
      <div
        style={{
          ...at(MOON.left, MOON.top),
          width: MOON.size,
          height: MOON.size,
          borderRadius: MOON.size / 2,
          overflow: 'hidden',
        }}
      >
        <CardImage src="/page/moon.svg" width={MOON.size} height={MOON.size} />
      </div>
      {MARCH.map(({ troop, left, height, ratio }) => (
        <CardImage
          key={troop}
          src={`/vector/troop/${troop}.svg`}
          width={Math.round(height * ratio)}
          height={height}
          style={{ position: 'absolute', left, top: MARCH_GROUND - height }}
        />
      ))}
      <div
        style={{
          ...at(64, 76),
          fontFamily: TITLE_FONT,
          fontSize: 23,
          lineHeight: 1,
          letterSpacing: 5,
          color: GOLD,
          whiteSpace: 'nowrap',
        }}
      >
        DUNE PLAY IS HERE
      </div>
      <div style={{ ...at(62, 118), ...display(136, INK) }}>MAKE DUNE</div>
      <div style={{ ...at(62, 246), ...display(136, INK) }}>YOURS.</div>
      <div style={{ ...at(64, COPY_TOP - 28), width: 72, height: 3, backgroundColor: GOLD }} />
      <div
        style={{
          ...at(64, COPY_TOP),
          fontFamily: BODY_FONT,
          fontSize: 27,
          lineHeight: 1.35,
          color: BODY,
          flexDirection: 'column',
        }}
      >
        <div>Play the Dune board game</div>
        <div>online, with homebrew.</div>
      </div>
      {ALL_FACTIONS.map((faction, index) => (
        <div key={faction.name} style={at(TOKEN_ROW.left + index * TOKEN_ROW.step, TOKEN_ROW.top)}>
          <FactionDisc faction={faction} size={TOKEN_ROW.size} />
        </div>
      ))}
    </CardGround>
  );
}
