import { publishedPath } from '@shared/asset-publishing/publicationTargets';
import { resolveAsset } from '@shared/media/resolveAsset';
import { PUBLIC_SITE_ORIGIN } from '@shared/publicDiscovery';
import type { ComponentProps, CSSProperties, ReactNode } from 'react';

import { AllianceCard } from '@game/assets/faction/alliance/Alliance';
import { TroopToken } from '@game/assets/faction/troop/Troop';
import { backgroundPresets } from '@game/data/backgrounds';
import { card as cardSize } from '@game/data/sizes';

import {
  ALL_FACTIONS,
  at,
  BACKDROPS,
  BASE_FACTIONS,
  BODY,
  BODY_FONT,
  CARD_HEIGHT,
  CARD_WIDTH,
  CardGround,
  FactionDisc,
  GOLD,
  GOLD_FAINT,
  GROUND,
  GROUND_DEEP,
  GROUND_LIFT,
  INK,
  MUTED,
  OpenSeat,
  TITLE_FONT,
} from './socialPreviewShared';
import type { PreviewFaction } from './socialPreviewShared';

/*
 * Ten directions for the homepage's link card, each announcing that Dune Play is here. They keep to what Satori lays
 * out (see socialPreviewShared.tsx) and to art the site already shows: the header's desert, the homepage's board,
 * Rulebook pages and portraits, the page vectors, the troop vectors and the real faction tokens.
 */

/* The old homepage card's paper and inks, measured from its composition (SocialPreviewHome.tsx). */
const PAPER = '#f0e9d6';
const BRONZE = '#665d44';
const HEADLINE_INK = '#212925';
const COPY_INK = '#4a493f';
const RULE_GOLD = '#9c8553';

/* The paper a little darker, where a picture is still to arrive. */
const ART_BACKING = `${RULE_GOLD}40`;

const DISPLAY_FONT = '"C_Desdemona", Desdemona';

const PLAY_IS_HERE = 'DUNE PLAY IS HERE';
const MAKE_DUNE_YOURS = 'MAKE DUNE YOURS';
const PLAY_ONLINE = 'Play the Dune board game online, with homebrew.';

/* A line of the Dune display face, which is drawn in capitals. */
const display = (fontSize: number, color: string): CSSProperties => ({
  fontFamily: DISPLAY_FONT,
  fontSize,
  lineHeight: 1,
  letterSpacing: Math.round(fontSize * 0.04),
  color,
  whiteSpace: 'nowrap',
});

/* A tracked line of small capitals, as the old card sets its kicker. */
const kicker = (color: string, fontSize = 22, letterSpacing = 4): CSSProperties => ({
  fontFamily: TITLE_FONT,
  fontSize,
  lineHeight: 1,
  letterSpacing,
  color,
  whiteSpace: 'nowrap',
});

const copy = (color: string, fontSize = 28): CSSProperties => ({
  fontFamily: BODY_FONT,
  fontSize,
  lineHeight: 1.35,
  color,
});

/* A row across the card with its content centred, for the cards that set their words on the middle axis. */
const centred = (top: number): CSSProperties => ({ ...at(0, top), width: CARD_WIDTH, justifyContent: 'center' });

/* A sized picture in a box of its own, which stands in for the picture where the artwork has not arrived. */
function Art({
  src,
  left,
  top,
  width,
  height,
  turn = 0,
  radius = 0,
  backing = ART_BACKING,
  border,
  shadow = true,
}: {
  src: string;
  left: number;
  top: number;
  width: number;
  height: number;
  turn?: number;
  radius?: number;
  backing?: string;
  border?: string;
  shadow?: boolean;
}) {
  return (
    <div
      style={{
        ...at(left, top),
        width,
        height,
        overflow: 'hidden',
        borderRadius: radius,
        backgroundColor: backing,
        border,
        boxShadow: shadow ? '0 10px 24px #00000059' : undefined,
        transform: turn ? `rotate(${turn}deg)` : undefined,
      }}
    >
      <img alt="" src={src} width={width} height={height} style={{ width, height, objectFit: 'cover' }} />
    </div>
  );
}

const portrait = (key: string) => resolveAsset(`/image/leader/custom/${key}.png`, 'large');

/* BigDave's Space Orks, as the homepage's token arc draws them. */
const SPACE_ORKS: PreviewFaction = {
  name: 'Space Orks',
  colors: ['#52a32b', '#52a32b'],
  emblem: '/vector/generic/axes.svg',
  token: {
    emblem: '/vector/generic/axes.svg',
    background: {
      colors: ['#52a32b', '#52a32b'],
      definition: 0.5,
      image: '/image/texture/021.jpg',
      influence: 1,
      invert: true,
    },
  },
};

/* The homepage's arc: the six base factions, the Space Orks and the place for the reader's own faction. */
const LINEUP: readonly PreviewFaction[] = [...ALL_FACTIONS, SPACE_ORKS];

/* A token placed by its centre, so pieces can be set down where the board has a place for them. */
function Piece({ x, y, size, children }: { x: number; y: number; size: number; children: ReactNode }) {
  return <div style={at(Math.round(x - size / 2), Math.round(y - size / 2))}>{children}</div>;
}

type TroopImage = ComponentProps<typeof TroopToken>['image'];

function TroopDisc({
  troop,
  background,
  size,
}: {
  troop: TroopImage;
  background: keyof typeof backgroundPresets;
  size: number;
}) {
  return (
    <div
      style={{
        display: 'flex',
        flexShrink: 0,
        width: size,
        height: size,
        borderRadius: size / 2,
        overflow: 'hidden',
        boxShadow: '0 3px 6px #00000066',
      }}
    >
      <TroopToken
        background={backgroundPresets[background]}
        image={troop}
        star={undefined}
        hue={undefined}
        striped={false}
      />
    </div>
  );
}

/** 01, the poster: the old editorial paper card, its headline now the announcement, with the factions taking their seats under the artwork. */
export function HomePosterCard() {
  return (
    <CardGround label="Homepage card, poster" background={PAPER}>
      <Art
        src={resolveAsset('/web/homepage/factions.jpg', 'large')}
        left={668}
        top={44}
        width={236}
        height={334}
        turn={-8}
      />
      <Art
        src={resolveAsset('/web/homepage/cover.jpg', 'large')}
        left={892}
        top={30}
        width={250}
        height={354}
        turn={5}
      />
      <Art
        src={portrait('pale-chorus/nela')}
        left={596}
        top={296}
        width={136}
        height={136}
        radius={68}
        border={`4px solid ${PAPER}`}
      />
      <Art
        src={portrait('korven-night/koraun')}
        left={800}
        top={330}
        width={120}
        height={120}
        radius={60}
        border={`4px solid ${PAPER}`}
      />
      <Art
        src={portrait('house-nereth/varda-nereth')}
        left={1012}
        top={318}
        width={136}
        height={136}
        radius={68}
        border={`4px solid ${PAPER}`}
      />
      <div style={{ ...at(604, 506), gap: 14, alignItems: 'center' }}>
        {LINEUP.map((faction) => (
          <FactionDisc key={faction.name} faction={faction} size={62} />
        ))}
        <OpenSeat size={62} ink={PAPER} fill={`${PAPER}26`} />
      </div>
      <div style={{ ...at(64, 56), ...kicker(HEADLINE_INK, 26, 5) }}>DUNE ZONE</div>
      <div style={{ ...at(64, 168), ...kicker(BRONZE, 21, 3) }}>{PLAY_IS_HERE}</div>
      <div style={{ ...at(62, 208), ...display(104, HEADLINE_INK) }}>MAKE DUNE</div>
      <div style={{ ...at(62, 308), ...display(104, HEADLINE_INK) }}>YOURS.</div>
      <div style={{ ...at(64, 434), ...copy(COPY_INK, 27), flexDirection: 'column' }}>
        <div>Play the Dune board game online,</div>
        <div>with homebrew.</div>
      </div>
      <div style={{ ...at(64, 538), width: 72, height: 3, backgroundColor: RULE_GOLD }} />
      <div style={{ ...at(64, 556), ...kicker(BRONZE, 18, 3) }}>DUNE.ZONE</div>
    </CardGround>
  );
}

/* The board's places for pieces, as fractions of the map's width and height. */
const TABLE_BOARD = { left: 600, top: 25, size: 580 };
const onBoard = (x: number, y: number) => ({
  x: TABLE_BOARD.left + x * TABLE_BOARD.size,
  y: TABLE_BOARD.top + y * TABLE_BOARD.size,
});

/** 02, the tabletop: Arrakis from above with a game in progress, tokens and troops on the board, under one paper title band. */
export function HomeTabletopCard() {
  const tokens = [
    { faction: BASE_FACTIONS.atreides, ...onBoard(0.5, 0.22) },
    { faction: BASE_FACTIONS.harkonnen, ...onBoard(0.69, 0.2) },
    { faction: BASE_FACTIONS.fremen, ...onBoard(0.16, 0.37) },
    { faction: BASE_FACTIONS.emperor, ...onBoard(0.2, 0.78) },
    { faction: BASE_FACTIONS.guild, ...onBoard(0.86, 0.75) },
    { faction: BASE_FACTIONS.beneGesserit, ...onBoard(0.53, 0.57) },
    { faction: SPACE_ORKS, ...onBoard(0.82, 0.45) },
  ];
  const troops = [
    { troop: '/vector/troop/blade-dancer.svg', background: 'atreides', ...onBoard(0.4, 0.33) },
    { troop: '/vector/troop/mantis-guard.svg', background: 'atreides', ...onBoard(0.47, 0.37) },
    { troop: '/vector/troop/juggernaut.svg', background: 'harkonnen', ...onBoard(0.66, 0.33) },
    { troop: '/vector/troop/desert-pathfinder.svg', background: 'fremen', ...onBoard(0.27, 0.48) },
    { troop: '/vector/troop/hook-climber.svg', background: 'fremen', ...onBoard(0.33, 0.55) },
    { troop: '/vector/troop/court-duelist.svg', background: 'emperor', ...onBoard(0.33, 0.82) },
    { troop: '/vector/troop/suspensor-lancer.svg', background: 'guild', ...onBoard(0.73, 0.69) },
    { troop: '/vector/troop/water-keeper.svg', background: 'beneGesserit', ...onBoard(0.44, 0.66) },
  ] as const;
  return (
    <CardGround label="Homepage card, tabletop" background={GROUND_DEEP}>
      <div
        style={{
          ...at(0, 0),
          width: CARD_WIDTH,
          height: CARD_HEIGHT,
          backgroundImage: `radial-gradient(circle at 890px 315px, ${GROUND_LIFT} 0%, ${GROUND} 45%, ${GROUND_DEEP} 100%)`,
        }}
      />
      <div
        style={{
          ...at(TABLE_BOARD.left - 10, TABLE_BOARD.top - 10),
          width: TABLE_BOARD.size + 20,
          height: TABLE_BOARD.size + 20,
          borderRadius: TABLE_BOARD.size / 2 + 10,
          backgroundColor: GROUND_DEEP,
          border: `2px solid ${GOLD}`,
          boxShadow: '0 12px 30px #00000080',
        }}
      />
      <img
        alt=""
        src="/page/map.svg"
        width={TABLE_BOARD.size}
        height={TABLE_BOARD.size}
        style={{ position: 'absolute', left: TABLE_BOARD.left, top: TABLE_BOARD.top }}
      />
      <img
        alt=""
        src="/page/storm.svg"
        width={210}
        height={105}
        style={{ position: 'absolute', left: 910, top: 478, transform: 'rotate(-30deg)' }}
      />
      {troops.map(({ troop, background, x, y }) => (
        <Piece key={troop} x={x} y={y} size={44}>
          <TroopDisc troop={troop} background={background} size={44} />
        </Piece>
      ))}
      {tokens.map(({ faction, x, y }) => (
        <Piece key={faction.name} x={x} y={y} size={76}>
          <FactionDisc faction={faction} size={76} />
        </Piece>
      ))}
      <div style={{ ...at(60, 52), ...kicker(GOLD, 25, 3) }}>DUNE ZONE</div>
      <div
        style={{
          ...at(0, 196),
          width: 640,
          flexDirection: 'column',
          padding: '30px 0 30px 60px',
          backgroundColor: PAPER,
          borderTop: `3px solid ${RULE_GOLD}`,
          borderBottom: `3px solid ${RULE_GOLD}`,
          boxShadow: '0 10px 24px #00000066',
        }}
      >
        <div style={kicker(BRONZE, 21, 3)}>{PLAY_IS_HERE}</div>
        <div style={{ ...display(66, HEADLINE_INK), marginTop: 16 }}>{MAKE_DUNE_YOURS}</div>
      </div>
      <div style={{ ...at(60, 404), ...copy(BODY, 28), flexDirection: 'column' }}>
        <div>Play the Dune board game online,</div>
        <div>with homebrew.</div>
      </div>
    </CardGround>
  );
}

const PLANET = { size: 1100, left: 50, top: -730 };
const STARS = [
  [70, 250, 4],
  [150, 420, 3],
  [118, 560, 5],
  [262, 372, 3],
  [330, 590, 3],
  [1010, 382, 4],
  [1090, 250, 3],
  [1130, 470, 5],
  [1062, 574, 3],
  [930, 596, 3],
  [40, 110, 3],
  [1160, 96, 4],
] as const;

/** 03, the map: Arrakis hangs over the card like a planet seen from orbit, the storm on its rim, the title set in the night below. */
export function HomeMapCard() {
  const onPlanet = (x: number, y: number) => ({ x: PLANET.left + x * PLANET.size, y: PLANET.top + y * PLANET.size });
  return (
    <CardGround label="Homepage card, map" background={GROUND_DEEP}>
      <div
        style={{
          ...at(0, 0),
          width: CARD_WIDTH,
          height: CARD_HEIGHT,
          backgroundImage: `linear-gradient(180deg, ${GROUND_LIFT} 0%, ${GROUND} 50%, ${GROUND_DEEP} 100%)`,
        }}
      />
      {STARS.map(([left, top, size]) => (
        <div
          key={`${left}-${top}`}
          style={{ ...at(left, top), width: size, height: size, borderRadius: size, backgroundColor: GOLD }}
        />
      ))}
      <div
        style={{
          ...at(PLANET.left - 14, PLANET.top - 14),
          width: PLANET.size + 28,
          height: PLANET.size + 28,
          borderRadius: PLANET.size / 2 + 14,
          backgroundColor: `${GOLD}2e`,
        }}
      />
      <img
        alt=""
        src="/page/map.svg"
        width={PLANET.size}
        height={PLANET.size}
        style={{ position: 'absolute', left: PLANET.left, top: PLANET.top }}
      />
      <img
        alt=""
        src="/page/storm.svg"
        width={300}
        height={150}
        style={{ position: 'absolute', left: 585, top: 224, transform: 'rotate(-14deg)' }}
      />
      <Piece {...onPlanet(0.19, 0.775)} size={92}>
        <FactionDisc faction={BASE_FACTIONS.fremen} size={92} />
      </Piece>
      <Piece {...onPlanet(0.44, 0.9)} size={92}>
        <FactionDisc faction={BASE_FACTIONS.atreides} size={92} />
      </Piece>
      <Piece {...onPlanet(0.875, 0.76)} size={92}>
        <FactionDisc faction={BASE_FACTIONS.harkonnen} size={92} />
      </Piece>
      <div style={{ ...centred(410), ...kicker(GOLD, 22, 6) }}>{MAKE_DUNE_YOURS}</div>
      <div style={{ ...centred(448), ...display(112, INK) }}>{PLAY_IS_HERE}</div>
      <div style={{ ...centred(572), ...copy(BODY, 27) }}>{PLAY_ONLINE}</div>
    </CardGround>
  );
}

const LINEUP_SIZE = 126;
const LINEUP_GAP = 16;
const LINEUP_SEAM = 418;

/** 04, the faction lineup: every seat of the homepage's arc in one confident row, standing on the seam between paper and night. */
export function HomeLineupCard() {
  const span = (LINEUP.length + 1) * LINEUP_SIZE + LINEUP.length * LINEUP_GAP;
  return (
    <CardGround label="Homepage card, faction lineup" background={PAPER}>
      <div
        style={{
          ...at(0, LINEUP_SEAM),
          width: CARD_WIDTH,
          height: CARD_HEIGHT - LINEUP_SEAM,
          backgroundColor: GROUND_DEEP,
          borderTop: `4px solid ${RULE_GOLD}`,
        }}
      />
      <div style={{ ...centred(76), ...kicker(BRONZE, 23, 6) }}>{PLAY_IS_HERE}</div>
      <div style={{ ...centred(132), ...display(132, HEADLINE_INK) }}>{MAKE_DUNE_YOURS}</div>
      <div
        style={{
          ...at((CARD_WIDTH - span) / 2, LINEUP_SEAM - LINEUP_SIZE / 2),
          gap: LINEUP_GAP,
          alignItems: 'center',
        }}
      >
        {LINEUP.map((faction) => (
          <FactionDisc key={faction.name} faction={faction} size={LINEUP_SIZE} />
        ))}
        <OpenSeat size={LINEUP_SIZE} fill={GROUND_DEEP} />
      </div>
      <div style={{ ...centred(532), ...copy(BODY, 30) }}>{PLAY_ONLINE}</div>
    </CardGround>
  );
}

const CAST_TOP = [
  'house-nereth/varda-nereth',
  'pale-chorus/nela',
  'korven-night/koraun',
  'calar-flint/sera',
  'house-calven/maren-calven',
  'velnar-choir/vela',
  'house-osem/senna-osem',
  'talar-coil/tala',
] as const;
const CAST_BOTTOM = [
  'avel-lattice/avela',
  'morrow-strain/nali',
  'house-ardent/kessa-ardent',
  'kelor-mantle/kelor',
  'seam-bound/mella',
  'sere-reservoir/arel',
  'khelt-dynasty/khelra',
  'house-nereth/eren-nereth',
  'velnar-choir/sorel',
] as const;
const CAST_CELL = 150;

/* A strip of portraits edge to edge, each in a frame that holds its place. */
function CastRow({ cast, left, top }: { cast: readonly string[]; left: number; top: number }) {
  return (
    <div style={{ ...at(left, top), height: CAST_CELL }}>
      {cast.map((key, index) => (
        <div
          key={key}
          style={{
            display: 'flex',
            boxSizing: 'border-box',
            flexShrink: 0,
            width: CAST_CELL,
            height: CAST_CELL,
            overflow: 'hidden',
            border: `3px solid ${GROUND_DEEP}`,
            backgroundColor: index % 2 ? GROUND : GROUND_LIFT,
          }}
        >
          <img
            alt=""
            src={portrait(key)}
            width={CAST_CELL - 6}
            height={CAST_CELL - 6}
            style={{ width: CAST_CELL - 6, height: CAST_CELL - 6, objectFit: 'cover' }}
          />
        </div>
      ))}
    </div>
  );
}

/** 05, the leader gallery: two strips of homebrew portraits like a film's cast, with the title billed between them. */
export function HomeGalleryCard() {
  return (
    <CardGround label="Homepage card, leader gallery" background={GROUND_DEEP}>
      <CastRow cast={CAST_TOP} left={0} top={0} />
      <CastRow cast={CAST_BOTTOM} left={-75} top={CARD_HEIGHT - CAST_CELL} />
      <div style={{ ...at(0, CAST_CELL), width: CARD_WIDTH, height: 2, backgroundColor: GOLD }} />
      <div style={{ ...at(0, CARD_HEIGHT - CAST_CELL - 2), width: CARD_WIDTH, height: 2, backgroundColor: GOLD }} />
      <div style={{ ...centred(204), ...kicker(GOLD, 23, 6) }}>{PLAY_IS_HERE}</div>
      <div style={{ ...centred(250), ...display(132, INK) }}>{MAKE_DUNE_YOURS}</div>
      <div style={{ ...centred(398), ...copy(BODY, 28) }}>{PLAY_ONLINE}</div>
    </CardGround>
  );
}

/* The homepage's showcase cards, by their published faces. */
const SHOWCASE = [
  { name: 'Supplies!', type: 'card-treachery', id: 'ns78nmym3qpth6sm9wsfj3ka9s8cw350' },
  { name: 'Trishula!', type: 'card-treachery', id: 'ns7cgwf2xm2ppj3c5jtpnnehf98cxcbq' },
  { name: 'Arrakeen', type: 'card-custom', id: 'ns74r72v6mdmnn8ahdmj27c8gs8cz5t6' },
] as const;

const FAN_CARD = { width: 236, height: Math.round((236 * cardSize.height) / cardSize.width) };
const FAN_PIVOT = { x: 862, y: 800, radius: 450 };
const FAN_TURNS = [-24, -8, 8, 24] as const;

/* One card of the hand, turned about a point under the card's bottom edge. */
function FanCard({ turn, children }: { turn: number; children: ReactNode }) {
  const angle = (turn * Math.PI) / 180;
  const x = FAN_PIVOT.x + Math.sin(angle) * FAN_PIVOT.radius;
  const y = FAN_PIVOT.y - Math.cos(angle) * FAN_PIVOT.radius;
  return (
    <div
      style={{
        ...at(Math.round(x - FAN_CARD.width / 2), Math.round(y - FAN_CARD.height / 2)),
        width: FAN_CARD.width,
        height: FAN_CARD.height,
        overflow: 'hidden',
        borderRadius: 12,
        backgroundColor: PAPER,
        border: `1px solid ${GOLD}`,
        boxShadow: '0 10px 24px #00000080',
        transform: `rotate(${turn}deg)`,
      }}
    >
      {children}
    </div>
  );
}

/** 06, the card fan: a hand of the homepage's own cards held out, three published faces and the alliance card made for the page. */
export function HomeCardFanCard() {
  const scale = FAN_CARD.width / cardSize.width;
  return (
    <CardGround label="Homepage card, card fan" background={GROUND}>
      <div
        style={{
          ...at(0, 0),
          width: CARD_WIDTH,
          height: CARD_HEIGHT,
          backgroundImage: `radial-gradient(circle at 862px 380px, ${GROUND_LIFT} 0%, ${GROUND} 50%, ${GROUND_DEEP} 100%)`,
        }}
      />
      {SHOWCASE.map((card, index) => (
        <FanCard key={card.id} turn={FAN_TURNS[index]!}>
          <img
            alt=""
            src={`${PUBLIC_SITE_ORIGIN}${publishedPath(card.type, card.id)}`}
            width={FAN_CARD.width}
            height={FAN_CARD.height}
            style={{ width: FAN_CARD.width, height: FAN_CARD.height, objectFit: 'cover' }}
          />
        </FanCard>
      ))}
      <FanCard turn={FAN_TURNS[3]}>
        <div
          style={{
            display: 'flex',
            flexShrink: 0,
            width: cardSize.width,
            height: cardSize.height,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
          }}
        >
          <AllianceCard
            background={backgroundPresets.atreides}
            emblem="/vector/generic/alliance.svg"
            title="Dune Play"
            troop="/vector/troop/banner-marshal.svg"
            decals={[]}
            text={
              'Gather your table.\nDraft any faction, even your own.\n\nYour shared victory condition:\nplay Dune tonight.'
            }
          />
        </div>
      </FanCard>
      <div style={{ ...at(60, 52), ...kicker(GOLD, 25, 3) }}>DUNE ZONE</div>
      <div style={{ ...at(60, 204), ...kicker(MUTED, 21, 4) }}>{MAKE_DUNE_YOURS}</div>
      <div style={{ ...at(58, 244), ...display(92, INK) }}>DUNE PLAY</div>
      <div style={{ ...at(58, 334), ...display(92, INK) }}>IS HERE.</div>
      <div style={{ ...at(60, 452), ...copy(BODY, 27), flexDirection: 'column' }}>
        <div>Play the Dune board game online,</div>
        <div>with homebrew.</div>
      </div>
    </CardGround>
  );
}

const PAGE_LEFT = CARD_HEIGHT;
const PAGE_WIDTH = CARD_WIDTH - PAGE_LEFT;

/** 07, the Rulebook cover: the Rulebook's own cover art and logo on the left, and the announcement set as the book's title page. */
export function HomeRulebookCard() {
  const row = (top: number): CSSProperties => ({ ...at(PAGE_LEFT, top), width: PAGE_WIDTH, justifyContent: 'center' });
  return (
    <CardGround label="Homepage card, Rulebook cover" background={PAPER}>
      <img
        alt=""
        src="/page/cover-a.svg"
        width={CARD_HEIGHT}
        height={CARD_HEIGHT}
        style={{ position: 'absolute', left: 0, top: 0 }}
      />
      <img
        alt=""
        src="/page/dune_logo.svg"
        width={336}
        height={74}
        style={{ position: 'absolute', left: 108, top: 44 }}
      />
      {/* The book's spine: the page's edge darkens where it meets the cover. */}
      <div
        style={{
          ...at(PAGE_LEFT, 0),
          width: 26,
          height: CARD_HEIGHT,
          backgroundImage: `linear-gradient(90deg, ${BRONZE}73, ${BRONZE}00)`,
        }}
      />
      <div
        style={{
          ...at(PAGE_LEFT + 34, 30),
          width: PAGE_WIDTH - 64,
          height: CARD_HEIGHT - 60,
          border: `3px solid ${RULE_GOLD}`,
        }}
      />
      <div
        style={{
          ...at(PAGE_LEFT + 43, 39),
          width: PAGE_WIDTH - 82,
          height: CARD_HEIGHT - 78,
          border: `1px solid ${RULE_GOLD}`,
        }}
      />
      <div style={{ ...row(104), ...kicker(BRONZE, 22, 6) }}>DUNE ZONE</div>
      <div style={{ ...row(170), ...display(92, HEADLINE_INK) }}>DUNE PLAY</div>
      <div style={{ ...row(262), ...display(92, HEADLINE_INK) }}>IS HERE</div>
      <div style={{ ...row(388), alignItems: 'center', gap: 14 }}>
        <div style={{ display: 'flex', width: 64, height: 2, backgroundColor: RULE_GOLD }} />
        <div
          style={{
            display: 'flex',
            width: 12,
            height: 12,
            backgroundColor: RULE_GOLD,
            transform: 'rotate(45deg)',
          }}
        />
        <div style={{ display: 'flex', width: 64, height: 2, backgroundColor: RULE_GOLD }} />
      </div>
      <div style={{ ...row(424), ...copy(COPY_INK, 34) }}>Make Dune yours</div>
      <div style={{ ...row(512), ...kicker(BRONZE, 20, 5) }}>DUNE.ZONE</div>
    </CardGround>
  );
}

/** 08, typographic: nothing but the words, the headline as large as the card can hold it between two gold rules. */
export function HomeTypographicCard() {
  return (
    <CardGround label="Homepage card, typographic" background={GROUND_DEEP}>
      <div style={{ ...at(60, 72), width: 1080, alignItems: 'center', gap: 28 }}>
        <div style={{ display: 'flex', flexGrow: 1, height: 2, backgroundColor: GOLD }} />
        <div style={kicker(GOLD, 26, 9)}>{PLAY_IS_HERE}</div>
        <div style={{ display: 'flex', flexGrow: 1, height: 2, backgroundColor: GOLD }} />
      </div>
      <div style={{ ...centred(128), ...display(208, INK) }}>MAKE DUNE</div>
      <div style={{ ...centred(326), ...display(208, GOLD) }}>YOURS</div>
      <div style={{ ...at(60, 552), width: 1080, alignItems: 'center', gap: 28 }}>
        <div style={{ display: 'flex', flexGrow: 1, height: 2, backgroundColor: GOLD_FAINT }} />
        <div style={copy(BODY, 27)}>{PLAY_ONLINE}</div>
        <div style={{ display: 'flex', flexGrow: 1, height: 2, backgroundColor: GOLD_FAINT }} />
      </div>
    </CardGround>
  );
}

/** 09, minimal: one real token on the old card's paper, a great deal of air and one line. */
export function HomeMinimalCard() {
  return (
    <CardGround label="Homepage card, minimal" background={PAPER}>
      <div style={centred(96)}>
        <FactionDisc faction={BASE_FACTIONS.atreides} size={216} />
      </div>
      <div style={{ ...centred(370), ...display(84, HEADLINE_INK) }}>{PLAY_IS_HERE}</div>
      <div style={centred(478)}>
        <div style={{ display: 'flex', width: 72, height: 3, backgroundColor: RULE_GOLD }} />
      </div>
      <div style={{ ...centred(508), ...kicker(BRONZE, 22, 6) }}>DUNE.ZONE</div>
    </CardGround>
  );
}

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

/** Where the night desert's faction tokens go: none, lying in the sand before the troops, risen into the sky by the moon, or in a row under the words. */
export type NightTokens = 'none' | 'sand' | 'sky' | 'row';

const SIX = [
  BASE_FACTIONS.atreides,
  BASE_FACTIONS.harkonnen,
  BASE_FACTIONS.emperor,
  BASE_FACTIONS.guild,
  BASE_FACTIONS.fremen,
  BASE_FACTIONS.beneGesserit,
];
/* Each placement as left, top, size and turn per token. */
const NIGHT_TOKENS: Record<Exclude<NightTokens, 'none'>, readonly (readonly [number, number, number, number])[]> = {
  sand: [
    [452, 512, 88, -12],
    [566, 532, 74, 9],
    [668, 506, 92, -4],
    [790, 536, 70, 14],
    [892, 514, 86, -9],
    [1010, 530, 78, 6],
  ],
  sky: [
    [770, 46, 56, -8],
    [800, 160, 64, 6],
    [868, 262, 58, -4],
    [1000, 250, 66, 10],
    [1118, 196, 54, -6],
    [1124, 52, 48, 4],
  ],
  row: [
    [64, 522, 70, 0],
    [146, 522, 70, 0],
    [228, 522, 70, 0],
    [310, 522, 70, 0],
    [392, 522, 70, 0],
    [474, 522, 70, 0],
  ],
};

/** 10, the night desert: the header's desert after dark, the moon up and a column of troops crossing the dunes in silhouette. */
export function HomeNightDesertCard({ tokens = 'none' }: { tokens?: NightTokens } = {}) {
  const desert = BACKDROPS.desert;
  const copyTop = tokens === 'row' ? 428 : 440;
  return (
    <CardGround
      label={
        tokens === 'none' ? 'Homepage card, night desert' : `Homepage card, night desert with tokens in the ${tokens}`
      }
      background={GROUND_DEEP}
    >
      <img
        alt=""
        src={resolveAsset(desert.src, 'large')}
        width={desert.width}
        height={desert.height}
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: desert.width,
          height: desert.height,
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
        <img alt="" src="/page/moon.svg" width={MOON.size} height={MOON.size} />
      </div>
      {MARCH.map(({ troop, left, height, ratio }) => (
        <img
          key={troop}
          alt=""
          src={`/vector/troop/${troop}.svg`}
          width={Math.round(height * ratio)}
          height={height}
          style={{ position: 'absolute', left, top: MARCH_GROUND - height }}
        />
      ))}
      <div style={{ ...at(64, 76), ...kicker(GOLD, 23, 5) }}>{PLAY_IS_HERE}</div>
      <div style={{ ...at(62, 118), ...display(136, INK) }}>MAKE DUNE</div>
      <div style={{ ...at(62, 246), ...display(136, INK) }}>YOURS.</div>
      <div style={{ ...at(64, copyTop - 28), width: 72, height: 3, backgroundColor: GOLD }} />
      <div style={{ ...at(64, copyTop), ...copy(BODY, 27), flexDirection: 'column' }}>
        <div>Play the Dune board game</div>
        <div>online, with homebrew.</div>
      </div>
      {tokens !== 'none' &&
        NIGHT_TOKENS[tokens].map(([left, top, size, turn], index) => (
          <div key={SIX[index]!.name} style={at(left, top)}>
            <FactionDisc faction={SIX[index]!} size={size} turn={turn} />
          </div>
        ))}
    </CardGround>
  );
}
