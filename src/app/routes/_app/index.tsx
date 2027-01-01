import { Anchor, Group, Stack, Text, Tooltip } from '@mantine/core';
import { publishedPath } from '@shared/asset-publishing/publicationTargets';
import { resolveAsset } from '@shared/media/resolveAsset';
import { PUBLIC_SITE_ORIGIN } from '@shared/publicDiscovery';
import { createFileRoute, Link } from '@tanstack/react-router';
import { PageTitle } from '@ui/block/PageTitle';
import { Section } from '@ui/block/Section';
import { PublishedImage } from '@ui/content/PublishedImage';
import { CallToAction } from '@ui/control/CallToAction';
import { LabeledAction } from '@ui/control/LabeledAction';
import { CanvasScale } from '@ui/layout/CanvasScale';
import { PageLayout } from '@ui/layout/PageLayout';
import type { RenderRoot } from '@ui/renderRoot';
import { Compass, GraduationCap, PenLine, Plus, UsersRound, Wrench } from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { CSSProperties } from 'react';

import { GF9_BOOKS } from '@app/routes/gf9Books';
import { publicPageHead } from '@app/routes/publicPage';
import { useMotionAllowed } from '@app/styles/motion';
import { AssetFace } from '@app/widgets/asset-face/AssetFace';
import { BASE_FACTION_TOKENS } from '@app/widgets/faction-token/baseFactionTokens';
import { AllianceCard } from '@game/assets/faction/alliance/Alliance';
import { LeaderToken } from '@game/assets/faction/leader/Leader';
import { Token } from '@game/assets/faction/token/Token';
import { TroopToken } from '@game/assets/faction/troop/Troop';
import { backgroundPresets } from '@game/data/backgrounds';
import { card as cardSize } from '@game/data/sizes';
import type { FactionTokenData } from '@game/fixtures/factionTokens';

import styles from './index.module.css';

export const Route = createFileRoute('/_app/')({
  ssr: true,
  /* The loader returns constants and imports nothing, so it stays in the route definition rather than costing a request. */
  codeSplitGroupings: [['component']],
  /*
   * The SPA shell every browser-only path is served from is prerendered at `/`, and it runs every matched head but no
   * loader below the root. So the homepage's identity comes from its loader, like every other public page's: the shell
   * then carries none, rather than telling crawlers that /glossary, /privacy and every unknown path are the homepage.
   */
  loader: () => ({
    page: {
      name: 'Play the Dune board game online',
      pathname: '/',
      description:
        'Play the classic Dune board game with friends in your browser. Share a table link, choose a faction and look up Gale Force Nine rules or try a homebrew ruleset.',
      image: '/social-preview/homepage.jpg',
      entity: { type: 'site' } as const,
      imageDetails: {
        alt: 'Dune Play is here. Make Dune yours: the six base faction tokens under a moonlit desert.',
        type: 'image/jpeg',
        width: 1200,
        height: 630,
      },
    },
  }),
  head: ({ loaderData }) => (loaderData ? publicPageHead(loaderData.page) : {}),
  component: IndexPage,
});

function IndexPage() {
  const root = useRef<HTMLDivElement>(null);
  const motionAllowed = useMotionAllowed();
  useEffect(() => {
    if (!motionAllowed || typeof IntersectionObserver === 'undefined') {
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.setAttribute('data-entered', 'true');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12 }
    );
    root.current
      ?.querySelectorAll('[data-marketing-arrival]:not([data-entered])')
      .forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [motionAllowed]);
  return (
    <PageLayout>
      <PageLayout.Header size="hero">
        <PlayHero />
      </PageLayout.Header>
      <PageLayout.Content>
        <div ref={root} className={styles.homepage} data-homepage-motion={motionAllowed ? 'on' : 'off'}>
          <HomepageChapters />
        </div>
      </PageLayout.Content>
    </PageLayout>
  );
}

const lobbyLink: RenderRoot = (props) => <Link {...props} to="/play" />;
const createGameLink: RenderRoot = (props) => <Link {...props} to="/play/create" />;
const tutorialLink: RenderRoot = (props) => <Link {...props} to="/tutorial" />;
const factionsLink: RenderRoot = (props) => <Link {...props} to="/factions" />;

/**
 * The way to the lobby.
 * A page with room says Play now;
 * a narrow one is offered the lobby, because the table needs a mouse and a keyboard.
 */
function PlayNowAction() {
  return (
    <>
      <span className={styles.wideOnly}>
        <CallToAction tone="artwork" direction="forward" renderRoot={lobbyLink}>
          Play now
        </CallToAction>
      </span>
      <span className={styles.narrowOnly}>
        <CallToAction tone="artwork" direction="forward" renderRoot={lobbyLink}>
          Open the lobby
        </CallToAction>
      </span>
    </>
  );
}

/** The homepage's header: the title, the way to the lobby, the way to a new game and the tutorials. */
function PlayHero() {
  return (
    <Stack align="center" ta="center" gap="lg" className={styles.playHero}>
      <PageTitle
        eyebrow="Make Dune yours"
        title="Play the classic Dune board game online"
        subtitle="Start a table in your browser and invite friends with a link."
      />
      <Group justify="center">
        <PlayNowAction />
        <LabeledAction icon={<Plus size={16} />} renderRoot={createGameLink}>
          Create a game
        </LabeledAction>
        <LabeledAction icon={<GraduationCap size={16} />} renderRoot={tutorialLink}>
          Learn to play
        </LabeledAction>
      </Group>
      {/* Said only where the page is narrow: where Play runs. */}
      <Text size="sm" fw={700} ta="center" className={styles.narrowOnly}>
        Dune Play runs on a computer, with a mouse and a keyboard.
      </Text>
    </Stack>
  );
}

/** A faction the page can name: one of the base six by its token, or the Space Orks shown further down the page. */
interface NamedToken {
  name: string;
  token: FactionTokenData;
  /** The faction's page in the catalogue, where the token leads when pressed. */
  factionSlug: string;
}

/* The published base factions each token links to. */
const BASE_FACTION_SLUGS: Record<(typeof BASE_FACTION_TOKENS)[number]['name'], string> = {
  Atreides: 'atreides-gf9',
  Harkonnen: 'harkonnen-gf9',
  Emperor: 'emperor-2-gf9',
  'Spacing Guild': 'spacing-guild-2-gf9',
  Fremen: 'fremen-2-gf9',
  'Bene Gesserit': 'bene-gesserit-1-gf9',
};

const TOKENS: readonly NamedToken[] = [
  ...BASE_FACTION_TOKENS.map((faction) => ({ ...faction, factionSlug: BASE_FACTION_SLUGS[faction.name] })),
  /* BigDave's Space Orks, in the colours their leaders wear in the page's community chapter. */
  {
    name: 'Space Orks, a community faction',
    factionSlug: 'space-orks-original',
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
  },
];

/*
 * The tokens are drawn at most ~100px wide, so the small texture tier is plenty: the first view loads ~350 kB less.
 * The renderer resolves every key at the large tier, but passes a published variant's address through unchanged,
 * so the page hands it the small tier's address in the key's place (baseFactionTokens.test.ts checks each texture). A size option in the renderer instead would
 * change the publisher's renderer identity and redraw every published asset for no visible change.
 */
const smallTexture = (background: FactionTokenData['background']): FactionTokenData['background'] => ({
  ...background,
  image: resolveAsset(background.image, 'small') as FactionTokenData['background']['image'],
});

/* The tokens and, after them, the place for the reader's own faction. */
const ARC_COUNT = TOKENS.length + 1;

const arcStyle = (index: number): CSSProperties => {
  const offset = index - (ARC_COUNT - 1) / 2;
  return {
    '--arc-lift': `${Math.round(offset * offset * 5)}%`,
    '--arc-turn': `${offset * 5}deg`,
    '--arrival-delay': `${index * 90}ms`,
  } as CSSProperties;
};

/**
 * A row of faction tokens on a shallow arc, each named on hover, ending on the dashed place for the faction the reader has not made yet.
 * Every token opens its faction's page.
 */
function TokenArc() {
  return (
    <div className={styles.tokenArc} style={{ '--arc-count': ARC_COUNT } as CSSProperties}>
      {TOKENS.map(({ name, token, factionSlug }, index) => (
        <div key={name} className={styles.arcPiece} style={arcStyle(index)}>
          <Tooltip label={name} withArrow>
            <Link
              to="/factions/$factionId"
              params={{ factionId: factionSlug }}
              className={styles.arcLink}
              aria-label={name}
            >
              <div className={styles.disc} role="img" aria-label={name}>
                <Token {...token} background={smallTexture(token.background)} />
              </div>
            </Link>
          </Tooltip>
        </div>
      ))}
      <div className={styles.arcPiece} style={arcStyle(ARC_COUNT - 1)}>
        <Tooltip label="Your own faction" withArrow>
          <Link to="/factions/create" className={styles.yourPlace} aria-label="Create your own faction">
            <Plus aria-hidden />
          </Link>
        </Tooltip>
      </div>
    </div>
  );
}

/** The Play chapter that opens the page: the question every game of Dune starts with, asked with the tokens themselves. */
function PlayOpening() {
  return (
    <>
      <TokenArc />
      <div className={styles.reading}>
        <Section alignment="center" eyebrow="Choose your side" title="Every faction can take a seat.">
          <Text size="lg">
            Atreides or Harkonnen. Fremen or the Emperor. Or something nobody at your table has faced before: any
            published faction in the catalogue can be drafted.
          </Text>
          <Group justify="center">
            <CallToAction size="sm" renderRoot={createGameLink}>
              Create a game
            </CallToAction>
            <LabeledAction icon={<Compass size={16} />} renderRoot={factionsLink}>
              Explore factions
            </LabeledAction>
          </Group>
        </Section>
      </div>
    </>
  );
}

function fanStyle(x: string, y: string, turn: string, delay: string): CSSProperties {
  return { '--fan-x': x, '--fan-y': y, '--fan-turn': turn, '--arrival-delay': delay } as CSSProperties;
}

const cloudArtwork = [
  { portrait: 'house-nereth/varda-nereth', troop: 'resonance-adept', x: 12, y: 23, size: 18 },
  { portrait: 'pale-chorus/nela', troop: 'blade-dancer', x: 35, y: 36, size: 22 },
  { portrait: 'korven-night/koraun', troop: 'suspensor-lancer', x: 62, y: 30, size: 18 },
  { portrait: 'calar-flint/sera', troop: 'water-keeper', x: 85, y: 42, size: 23 },
  { portrait: 'house-calven/maren-calven', troop: 'mantis-guard', x: 49, y: 67, size: 23 },
  { portrait: 'velnar-choir/vela', troop: 'juggernaut', x: 22, y: 77, size: 15 },
  { portrait: 'house-osem/senna-osem', troop: 'court-duelist', x: 71, y: 78, size: 18 },
  { portrait: 'talar-coil/tala', troop: 'needle-sniper', x: 8, y: 62, size: 12 },
  { portrait: 'avel-lattice/avela', troop: 'salvage-warden', x: 29, y: 10, size: 12 },
  { portrait: 'morrow-strain/nali', troop: 'veiled-adept', x: 51, y: 12, size: 15 },
  { portrait: 'house-ardent/kessa-ardent', troop: 'spice-driller', x: 76, y: 10, size: 13 },
  { portrait: 'kelor-mantle/kelor', troop: 'raptor-keeper', x: 92, y: 17, size: 10 },
  { portrait: 'seam-bound/mella', troop: 'masked-saboteur', x: 43, y: 91, size: 10 },
  { portrait: 'sere-reservoir/arel', troop: 'drum-herald', x: 91, y: 85, size: 13 },
  { portrait: 'khelt-dynasty/khelra', troop: 'furnace-bearer', x: 56, y: 47, size: 11 },
  { portrait: 'house-nereth/eren-nereth', troop: 'wire-hunter', x: 17, y: 48, size: 9 },
  { portrait: 'pale-chorus/vessa', troop: 'crescent-executioner', x: 71, y: 51, size: 14 },
  { portrait: 'calar-flint/hema', troop: 'ixian-engineer', x: 38, y: 64, size: 10 },
  { portrait: 'house-calven/tovan-calven', troop: 'void-walker', x: 10, y: 88, size: 9 },
  { portrait: 'velnar-choir/sorel', troop: 'hook-climber', x: 26, y: 54, size: 13 },
  { portrait: 'avel-lattice/orsa', troop: 'desert-pathfinder', x: 61, y: 92, size: 11 },
  { portrait: 'morrow-strain/tessa', troop: 'shield-rammer', x: 39, y: 17, size: 8 },
  { portrait: 'house-ardent/oren-ardent', troop: 'gene-forged-brute', x: 80, y: 65, size: 10 },
  { portrait: 'talar-coil/iva', troop: 'house-bulwark', x: 53, y: 33, size: 9 },
  { portrait: 'kelor-mantle/vaska', troop: 'banner-marshal', x: 7, y: 8, size: 8 },
  { portrait: 'seam-bound/verren', troop: 'siege-gunner', x: 94, y: 60, size: 9 },
  { portrait: 'sere-reservoir/sava', troop: undefined, x: 24, y: 29, size: 9 },
  { portrait: 'khelt-dynasty/nera', troop: undefined, x: 68, y: 6, size: 7 },
] as const;
const troopBackgrounds = [
  backgroundPresets.atreides,
  backgroundPresets.fremen,
  backgroundPresets.emperor,
  backgroundPresets.beneGesserit,
  backgroundPresets.ixian,
  backgroundPresets.guild,
  backgroundPresets.beneTleilaxu,
];
const showcaseCards = (
  [
    {
      name: 'Supplies!',
      type: 'card-treachery',
      slug: 'supplies',
      id: 'ns78nmym3qpth6sm9wsfj3ka9s8cw350',
      credit: 'Central',
    },
    {
      name: 'Trishula!',
      type: 'card-treachery',
      slug: 'trishula',
      id: 'ns7cgwf2xm2ppj3c5jtpnnehf98cxcbq',
      credit: 'Central',
    },
    {
      name: 'Arrakeen',
      type: 'card-custom',
      slug: 'arrakeen',
      id: 'ns74r72v6mdmnn8ahdmj27c8gs8cz5t6',
      credit: 'IHasPinecone',
    },
  ] as const
).map((card) => ({ ...card, imageHref: `${PUBLIC_SITE_ORIGIN}${publishedPath(card.type, card.id)}` }));

function AssetInvitation() {
  return (
    <Section className={styles.editorialCopy} title="One card can change the game" eyebrow="Cards, decks & tokens">
      <Text size="sm" c="dimmed">
        Make the small pieces that bring a big idea to the table.
      </Text>
      <Text>
        Design a deck, write a treachery card or give a new rule a token of its own. Preview your pieces as you build.
      </Text>
      <Group>
        <CallToAction size="sm" direction="forward" renderRoot={(props) => <Link {...props} to="/assets" />}>
          Browse Assets
        </CallToAction>
        <LabeledAction
          icon={<Plus size={16} />}
          renderRoot={(props) => <Link {...props} to="/assets/$type/create" params={{ type: 'card-treachery' }} />}
        >
          Create a card
        </LabeledAction>
      </Group>
    </Section>
  );
}

function OnlineRulebooks() {
  return (
    <Section alignment="center" eyebrow="Rulesets & Rulebooks" title="Your rules. Always within reach.">
      <Text size="lg">
        Playing Gale Force Nine's Dune? Open the{' '}
        <Anchor inherit renderRoot={(props) => <Link {...props} {...GF9_BOOKS.core} />}>
          2019 core rules
        </Anchor>{' '}
        or the{' '}
        <Anchor inherit renderRoot={(props) => <Link {...props} {...GF9_BOOKS.second} />}>
          second edition rulebook
        </Anchor>
        .
      </Text>
      <Text>
        Used to playing Basic or Advanced?{' '}
        <Anchor renderRoot={(props) => <Link {...props} {...GF9_BOOKS.changes} />}>
          See what changed in the second edition
        </Anchor>
        .
      </Text>
      <Group justify="center">
        <CallToAction size="sm" direction="forward" renderRoot={(props) => <Link {...props} to="/rulesets" />}>
          Read the Rulesets
        </CallToAction>
        <LabeledAction icon={<PenLine size={16} />} renderRoot={(props) => <Link {...props} to="/rulesets/create" />}>
          Write your own
        </LabeledAction>
      </Group>
      <Text size="sm">
        Try{' '}
        <Anchor
          renderRoot={(props) => <Link {...props} to="/rulesets/$rulesetSlug" params={{ rulesetSlug: 'dreamrules' }} />}
        >
          Dreamrules
        </Anchor>
        , maintained by Central and the dreamers Group.
      </Text>
    </Section>
  );
}

/*
 * Native image laziness can start downloads far below the viewport and compete with the opening scene.
 * The artwork also starts hidden on the server, so the server render and the first browser render agree.
 */
function useNearbyArtwork<Region extends HTMLElement = HTMLDivElement>() {
  const region = useRef<Region>(null);
  const [visible, setVisible] = useState(false);
  const noObserver = useSyncExternalStore(
    noArtworkSubscription,
    () => typeof IntersectionObserver === 'undefined',
    () => false
  );
  useEffect(() => {
    const element = region.current;
    if (!element) {
      return undefined;
    }
    if (typeof IntersectionObserver === 'undefined') {
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '200px' }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return { region, visible: visible || noObserver };
}

function BookCloud() {
  const { region, visible } = useNearbyArtwork<HTMLAnchorElement>();
  return (
    <Link ref={region} to="/rulesets" className={styles.newBookFan} aria-label="Browse Rulesets">
      {['map', 'factions', 'cover'].map((file, index) => (
        <div
          className={styles.fanPiece}
          key={file}
          style={fanStyle(
            `${(index === 2 ? 0 : index === 0 ? -1 : 1) * 40}%`,
            `${index === 2 ? -7 : 2}%`,
            `${index === 2 ? -3 : index === 0 ? -17 : 14}deg`,
            `${index * 120}ms`
          )}
        >
          {visible && (
            <PublishedImage
              src={resolveAsset(`/web/homepage/${file}.jpg`, 'large')}
              name={`Arrakis field guide demonstration ${file}`}
              aspect={1.414}
            />
          )}
        </div>
      ))}
    </Link>
  );
}

function ArtworkCloud({ vectors = false }: { vectors?: boolean }) {
  const { region, visible } = useNearbyArtwork<HTMLAnchorElement>();
  const entries = vectors ? cloudArtwork.filter((entry) => entry.troop) : cloudArtwork;
  return (
    <Link
      ref={region}
      to="/media"
      className={styles.artworkCloud}
      aria-label={`A cloud of ${entries.length} ${vectors ? 'new troop designs' : 'homebrew leader portraits'}`}
    >
      {entries.map(({ portrait, troop, x, y, size }, index) => {
        const key = vectors ? troop : portrait;
        if (!key) {
          return null;
        }
        const name = key.split('/').at(-1)!.replaceAll('-', ' ');
        return (
          <div
            className={styles.cloudPiece}
            key={key}
            style={
              {
                left: `${x}%`,
                top: `${y}%`,
                width: `${size}%`,
                '--cloud-turn': `${((index * 7) % 25) - 12}deg`,
                '--arrival-delay': `${(index % 8) * 70}ms`,
                zIndex: index < 7 ? 3 : 1,
              } as CSSProperties
            }
          >
            {visible &&
              (vectors ? (
                <div className={styles.vectorDisc} role="img" aria-label={name}>
                  <TroopToken
                    background={troopBackgrounds[index % troopBackgrounds.length]!}
                    image={`/vector/troop/${troop!}.svg`}
                    star={undefined}
                    hue={undefined}
                    striped={false}
                  />
                </div>
              ) : (
                <img
                  src={resolveAsset(`/image/leader/custom/${key}.png`, 'large')}
                  alt={`${name}, homebrew portrait`}
                  width={640}
                  height={640}
                />
              ))}
          </div>
        );
      })}
    </Link>
  );
}

function PortraitCopy() {
  return (
    <Section alignment="center" eyebrow="A whole new cast" title="So many faces. So many terrible plans.">
      <Text size="lg">
        Strange houses. Familiar schemers. People who definitely know something you don't. Our growing portrait library
        is ready for your homebrew.
      </Text>
      <Group justify="center">
        <CallToAction size="sm" direction="forward" renderRoot={(props) => <Link {...props} to="/media" />}>
          Meet the whole cast
        </CallToAction>
        <LabeledAction icon={<Plus size={16} />} renderRoot={(props) => <Link {...props} to="/factions/create" />}>
          Create a faction
        </LabeledAction>
      </Group>
    </Section>
  );
}

function VectorCopy() {
  return (
    <Section alignment="center" eyebrow="New vectors, ready to use" title="An army of possibilities.">
      <Text size="lg">
        Blade dancers, gene-forged brutes and water keepers. Pick the troops that belong in your world.
      </Text>
      <Text>Combine the artwork with your faction's colours to make tokens of your own.</Text>
      <Group className={styles.centerAction}>
        <CallToAction size="sm" direction="forward" renderRoot={(props) => <Link {...props} to="/media" />}>
          Explore the vector library
        </CallToAction>
      </Group>
    </Section>
  );
}

function QualityCards() {
  const { region, visible } = useNearbyArtwork();
  return (
    <div ref={region} className={styles.cardShowcase}>
      <div className={styles.qualityCardFan}>
        {showcaseCards.map((card, index) => (
          <Link
            key={card.id}
            to="/assets/$type/$slug"
            params={{ type: card.type, slug: card.slug }}
            tabIndex={-1}
            aria-hidden
            className={styles.showcaseCard}
            style={fanStyle(
              `${(index - 1) * 65}%`,
              `${index === 1 ? -8 : 7}%`,
              `${(index - 1) * 13}deg`,
              `${index * 150}ms`
            )}
          >
            {visible && <AssetFace href={card.imageHref} type={card.type} data={null} name={card.name} />}
          </Link>
        ))}
      </div>
      <Group justify="center" gap="xl" className={styles.cardCredits}>
        {showcaseCards.map((card) => (
          <div key={card.id} className={styles.cardCredit}>
            <Anchor
              renderRoot={(props) => (
                <Link {...props} to="/assets/$type/$slug" params={{ type: card.type, slug: card.slug }} />
              )}
              fw={700}
            >
              {card.name}
            </Anchor>
            <Text size="xs" c="dimmed">
              {card.credit}
            </Text>
          </div>
        ))}
      </Group>
    </div>
  );
}

function AllianceInvitation() {
  return (
    <Section className={styles.editorialCopy} eyebrow="Groups" title="Some alliances are worth keeping.">
      <Text size="lg">
        Find your allies. Form a Group to create and maintain Rulesets, factions and Assets together.
      </Text>
      <Text>Pool your ideas, debate the details, and make something worth bringing to the table.</Text>
      <Group>
        <CallToAction size="sm" renderRoot={(props) => <Link {...props} to="/groups/create" />}>
          Form an alliance
        </CallToAction>
        <LabeledAction
          icon={<UsersRound size={16} />}
          renderRoot={(props) => <Link {...props} to="/groups/$groupSlug" params={{ groupSlug: 'dreamers' }} />}
        >
          Meet the dreamers
        </LabeledAction>
      </Group>
    </Section>
  );
}

function GroupAllianceCard() {
  const { region, visible } = useNearbyArtwork<HTMLAnchorElement>();
  return (
    <Link
      ref={region}
      to="/groups/create"
      className={styles.allianceCard}
      aria-label="Create a group: an alliance card made for this invitation."
    >
      <div className={styles.allianceArt}>
        <CanvasScale canvasWidth={cardSize.width} canvasHeight={cardSize.height} rounded>
          {visible && (
            <AllianceCard
              background={backgroundPresets.atreides}
              emblem="/vector/generic/alliance.svg"
              title="Your Group"
              troop="/vector/troop/banner-marshal.svg"
              decals={[]}
              text={
                'Pool your ideas.\nBuild Rulesets, factions and Assets together.\n\nYour shared victory condition:\nmake the game you want to play.'
              }
            />
          )}
        </CanvasScale>
        <Text size="xs" ta="center" mt="md">
          An alliance card made for this invitation.
        </Text>
      </div>
    </Link>
  );
}

function OrkLeaders() {
  const { region, visible } = useNearbyArtwork<HTMLAnchorElement>();
  const leaders = [
    { image: '/image/leader/alien/buzcle.png', name: 'Mad Dok Grotsnik', strength: '2' },
    { image: '/image/leader/alien/eeloo.png', name: 'Ufthak Blackhawk', strength: '4' },
    { image: '/image/leader/alien/eeriva.png', name: 'Kaptin Badrukk', strength: '6' },
  ] as const;
  return (
    <Link
      ref={region}
      to="/factions/$factionId"
      params={{ factionId: 'space-orks' }}
      className={styles.orkLeaders}
      aria-label="Space Orks faction, with its leaders Mad Dok Grotsnik, Ufthak Blackhawk and Kaptin Badrukk"
    >
      {leaders.map((leader, index) => (
        <div
          className={styles.orkDisc}
          key={leader.name}
          style={fanStyle(
            `${(index - 1) * 79}%`,
            `${index === 1 ? -13 : 9}%`,
            `${(index - 1) * 12}deg`,
            `${index * 130}ms`
          )}
        >
          <div className={styles.vectorDisc}>
            {visible && (
              <LeaderToken
                {...leader}
                emblem="/vector/generic/axes.svg"
                background={{
                  colors: ['#52a32b', '#52a32b'],
                  definition: 0.5,
                  image: '/image/texture/021.jpg',
                  influence: 1,
                  invert: true,
                }}
              />
            )}
          </div>
        </div>
      ))}
    </Link>
  );
}

function SpiceDeckInvitation() {
  return (
    <Section
      className={styles.editorialCopy}
      eyebrow="Tools for your table"
      title="Leave the spice deck to your phone."
    >
      <Text size="lg">
        Playing on a real board? Tap a spice pile and the phone turns over its card, keeps the discard piles and tells
        you what Shai-Hulud devours.
      </Text>
      <Text size="sm" c="dimmed">
        Pick the spice deck of any Ruleset. It runs in your browser and works signed out.
      </Text>
      <Group>
        <CallToAction size="sm" direction="forward" renderRoot={(props) => <Link {...props} to="/tools/spice-deck" />}>
          Open the spice deck
        </CallToAction>
        <LabeledAction icon={<Wrench size={16} />} renderRoot={(props) => <Link {...props} to="/tools" />}>
          All tools
        </LabeledAction>
      </Group>
    </Section>
  );
}

function SpiceDeckPicture() {
  return (
    <Link to="/tools/spice-deck" className={styles.toolPicture} tabIndex={-1} aria-hidden>
      <img src="/tools/spice-deck-large.webp" alt="" width={1280} height={800} loading="lazy" decoding="async" />
    </Link>
  );
}

function CommunityCopy() {
  return (
    <Section className={styles.editorialCopy} eyebrow="Made by players" title="Yes, someone put Space Orks on Arrakis.">
      <Text size="lg">
        Dice-fuelled battles. Leaders who get stronger. BigDave's Space Orks take homebrew in a rather different
        direction.
      </Text>
      <Text size="sm" c="dimmed">
        A community faction in progress, maintained by BigDave.
      </Text>
      <Group>
        <CallToAction
          size="sm"
          direction="forward"
          renderRoot={(props) => (
            <Link {...props} to="/factions/$factionId" params={{ factionId: 'space-orks-original' }} />
          )}
        >
          Meet the Space Orks
        </CallToAction>
        <LabeledAction icon={<Compass size={16} />} renderRoot={(props) => <Link {...props} to="/factions" />}>
          Explore more factions
        </LabeledAction>
      </Group>
    </Section>
  );
}

function HomepageChapters() {
  return (
    <div className={styles.cinemaFlow}>
      <section className={styles.cinemaOpening} data-marketing-arrival>
        <PlayOpening />
      </section>
      <section id="make" className={styles.cinemaFeature} data-marketing-arrival>
        <div className={styles.centerCopy}>
          <OnlineRulebooks />
        </div>
        <BookCloud />
        <Text size="xs" c="dimmed" ta="center">
          A few pages from the demonstration Rulebook.
        </Text>
      </section>
      <section className={styles.editorialRow} data-marketing-arrival>
        <SpiceDeckInvitation />
        <SpiceDeckPicture />
      </section>
      <section className={styles.cinemaFeature} data-marketing-arrival>
        <div className={styles.centerCopy}>
          <PortraitCopy />
        </div>
        <ArtworkCloud />
      </section>
      <section className={styles.cinemaFeature} data-marketing-arrival>
        <div className={styles.centerCopy}>
          <VectorCopy />
        </div>
        <ArtworkCloud vectors />
      </section>
      <section className={styles.editorialRow} data-marketing-arrival>
        <AssetInvitation />
        <QualityCards />
      </section>
      <section className={styles.editorialRow} data-marketing-arrival>
        <OrkLeaders />
        <CommunityCopy />
      </section>
      <section className={styles.allianceRow} data-marketing-arrival>
        <GroupAllianceCard />
        <AllianceInvitation />
      </section>
    </div>
  );
}

const noArtworkSubscription = () => () => undefined;
