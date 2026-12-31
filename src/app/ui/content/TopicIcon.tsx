import {
  BookOpen,
  Brush,
  Dices,
  EyeOff,
  Globe2,
  Hand,
  House,
  Heading1,
  CircleHelp,
  CircleStar,
  CircleDot,
  Stamp,
  Handshake,
  ScrollText,
  ShieldCheck,
  ShieldOff,
  TriangleAlert,
  Trophy,
  Zap,
  Boxes,
  Image as ImageIcon,
  Info,
  Keyboard,
  MessageSquareHeart,
  Signature,
  SlidersHorizontal,
  Type,
  UsersRound,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

const TOPIC_ICON_DEFINITIONS = {
  log: { kind: 'component', component: ScrollText },
  /* The log's two halves: what happened on the table, and who sat where and how votes ended. */
  game: { kind: 'component', component: Dices },
  audit: { kind: 'component', component: ShieldCheck },
  battle: { kind: 'mask', src: '/vector/icon/combat.svg' },
  flip: { kind: 'mask', src: '/vector/icon/flip.svg' },
  strength: { kind: 'component', component: Zap },
  cannotBattle: { kind: 'component', component: ShieldOff },
  battleUnknown: { kind: 'component', component: TriangleAlert },
  /* Every authoring surface opens on an Identity chapter: what a thing is called, and what it fundamentally is. */
  identity: { kind: 'component', component: Signature },
  /* Off-face prose (CONTEXT.md: About), on every asset editor and every detail page. */
  about: { kind: 'component', component: Info },
  /* What a container holds. A deck's cards and a bundle's tokens are the same idea at the same place in the tabs. */
  contents: { kind: 'component', component: Boxes },
  /* What a face is composed of, before anything is written on it. */
  face: { kind: 'component', component: ImageIcon },
  /* Words on an artifact: a card's text layers and the text an asset's page prints. */
  text: { kind: 'component', component: Type },
  head: { kind: 'component', component: Heading1 },
  symbol: { kind: 'component', component: CircleStar },
  token: { kind: 'component', component: CircleDot },
  planets: { kind: 'component', component: Globe2 },
  factionLeader: { kind: 'mask', src: '/vector/generic/laurel-star.svg' },
  leaders: { kind: 'mask', src: '/vector/icon/traitor.svg' },
  alliance: { kind: 'mask', src: '/vector/icon/alliance.svg' },
  decals: { kind: 'component', component: Stamp },
  troops: { kind: 'mask', src: '/vector/troop/atreides.svg' },
  rules: { kind: 'mask', src: '/vector/icon/balance.svg' },
  advantages: { kind: 'mask', src: '/vector/icon/kwisatz.svg' },
  spice: { kind: 'mask', src: '/vector/icon/spice.svg' },
  storm: { kind: 'mask', src: '/vector/icon/storm_disc.svg' },
  complexityNovice: { kind: 'mask', src: '/vector/icon/faction-complexity-1.svg' },
  complexityIntermediate: { kind: 'mask', src: '/vector/icon/faction-complexity-2.svg' },
  complexityExpert: { kind: 'mask', src: '/vector/icon/faction-complexity-3.svg' },
  complexityMaster: { kind: 'mask', src: '/vector/icon/faction-complexity-4.svg' },
  setup: { kind: 'component', component: BookOpen },
  hand: { kind: 'component', component: Hand },
  hiddenZone: { kind: 'component', component: EyeOff },
  karama: { kind: 'mask', src: '/vector/icon/karama.svg' },
  rulesets: { kind: 'component', component: BookOpen },
  fate: { kind: 'mask', src: '/vector/icon/fate.svg' },
  /* The end of a game: who is determining the winner, and who won. */
  result: { kind: 'component', component: Trophy },
  /* The entity-kind glyphs the mention chips wear. Factions reuse the Faction leader pictogram and assets
     reuse the contents glyph, the way decals reuses alliance: one drawing, two topics. */
  factions: { kind: 'mask', src: '/vector/generic/laurel-star.svg' },
  groups: { kind: 'component', component: UsersRound },
  /* Community questions: a ruleset's FAQ, a related FAQ list, a profile's questions asked. */
  faq: { kind: 'component', component: CircleHelp },
  /* The site's front page, as the way out of a page that has nowhere else to go back to. */
  home: { kind: 'component', component: House },
  assets: { kind: 'component', component: Boxes },
  /* The play table's own controls: trackers, the storm, the selected piece. The Table tab of the play panel. */
  controls: { kind: 'component', component: SlidersHorizontal },
  /* The keys that play the table, listed in its keyboard shortcuts cheat sheet. */
  keyboard: { kind: 'component', component: Keyboard },
  /* What a player tells the developer about Play, apart from a bug report. */
  feedback: { kind: 'component', component: MessageSquareHeart },
  /* The glossary's topics that no editor had named yet: the turn's phases, the map, and the decks. */
  turn: { kind: 'mask', src: '/vector/icon/turn.svg' },
  board: { kind: 'mask', src: '/vector/icon/landscape.svg' },
  /* The whole table's conversation in Play: the planet everyone at the table plays on. */
  planet: { kind: 'mask', src: '/vector/generic/ringworld.svg' },
  cards: { kind: 'mask', src: '/vector/icon/treachery.svg' },
  deals: { kind: 'component', component: Handshake },
  /* Colours the table lays over territories in Play, painted on with a brush. */
  tints: { kind: 'component', component: Brush },
  /* Glossary terms with a symbol of their own on the cards and board: three phases, places, cards and the Kwisatz Haderach. */
  bidding: { kind: 'mask', src: '/vector/icon/bidding_standalone.svg' },
  revival: { kind: 'mask', src: '/vector/icon/revival_standalone.svg' },
  spiceCollection: { kind: 'mask', src: '/vector/icon/collection_standalone.svg' },
  stronghold: { kind: 'mask', src: '/vector/icon/stronghold.svg' },
  ornithopter: { kind: 'mask', src: '/vector/icon/ornithopter.svg' },
  spiceBlow: { kind: 'mask', src: '/vector/icon/spice-blow_standalone.svg' },
  shaiHulud: { kind: 'mask', src: '/vector/icon/shai-hulud.svg' },
  kwisatz: { kind: 'mask', src: '/vector/icon/kwisatz.svg' },
} as const satisfies Record<string, { kind: 'mask'; src: string } | { kind: 'component'; component: LucideIcon }>;

export type TopicIconTopic = keyof typeof TOPIC_ICON_DEFINITIONS;

export const TOPIC_ICON_TOPICS = Object.keys(TOPIC_ICON_DEFINITIONS) as TopicIconTopic[];

export interface TopicIconProps {
  topic: TopicIconTopic;
  size?: number;
  className?: string;
}

/**
 * The canonical, decorative icon for a recurring application topic.
 * The surrounding heading or label owns the accessible name.
 */
export function TopicIcon({ topic, size = 16, className }: TopicIconProps) {
  const definition = TOPIC_ICON_DEFINITIONS[topic];

  if (definition.kind === 'component') {
    const Icon = definition.component;
    return <Icon className={className} size={size} aria-hidden />;
  }

  return (
    <span
      className={className}
      aria-hidden
      style={{
        display: 'block',
        flex: '0 0 auto',
        width: size,
        height: size,
        backgroundColor: 'currentColor',
        maskImage: `url(${definition.src})`,
        maskPosition: 'center',
        maskRepeat: 'no-repeat',
        maskSize: 'contain',
        WebkitMaskImage: `url(${definition.src})`,
        WebkitMaskPosition: 'center',
        WebkitMaskRepeat: 'no-repeat',
        WebkitMaskSize: 'contain',
      }}
    />
  );
}
