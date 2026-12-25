/**
 * The Asset detail page, one route for every Asset type.
 *
 * Addressability outranks content volume (Norbert, 2026-08-20): a sparse page is not an argument against a page, so a token with nothing but a face still gets a URL somebody can link to.
 * Only the column beside the face differs per type;
 * the frame, the toolbar and the rail are the same for a card, a token and a deck.
 *
 * A soft-deleted asset reads as absent here.
 * Its slug stays reserved so the address survives, but the page renders the same body a slug that never existed would get, matching the ruleset detail page.
 * That is deliberately not a claim that nothing was ever here, and nothing of the deleted row reaches the client to leak.
 */
import { Anchor, Group, Image, Stack, Text } from '@mantine/core';
import { ASSET_TYPES, assetTypeNoun, holdsDeckMembership, isAssetType } from '@shared/assets/types';
import { TERRAIN_TYPES } from '@shared/boards/skins/skinBasics';
import { RULESET_ASSET_SLOTS } from '@shared/rulesets/assetSlots';
import type { RulesetAssetSlot } from '@shared/rulesets/assetSlots';
import type { ErrorComponentProps } from '@tanstack/react-router';
import { createFileRoute, Link, notFound } from '@tanstack/react-router';
import { ActionError } from '@ui/block/ActionError';
import { LoadError } from '@ui/block/LoadError';
import { OpenableTile } from '@ui/block/OpenableTile';
import { PageIdentity } from '@ui/block/PageIdentity';
import { PageState } from '@ui/block/PageState';
import { Section } from '@ui/block/Section';
import { AssetLink } from '@ui/content/AssetLink';
import { Breadcrumb } from '@ui/content/Breadcrumb';
import { formatStableDate } from '@ui/content/dates';
import { EmptyNote } from '@ui/content/EmptyNote';
import { errorMessage } from '@ui/content/errorMessage';
import { Eyebrow } from '@ui/content/Eyebrow';
import { FormattedTextSource } from '@ui/content/FormattedText';
import { RulesetLink } from '@ui/content/RulesetLink';
import { TopicIcon } from '@ui/content/TopicIcon';
import { HoldAction } from '@ui/control/HoldAction';
import { IconAction } from '@ui/control/IconAction';
import { AsymmetricSplitLayout } from '@ui/layout/AsymmetricSplitLayout';
import { PageLayout } from '@ui/layout/PageLayout';
import { EntityLinkList } from '@ui/list/EntityLinkList';
import { TileGrid } from '@ui/list/TileGrid';
import { Surface } from '@ui/surface';
import { Card } from '@ui/surface/Card';
import { Toolbar } from '@ui/surface/Toolbar';
import { Boxes, CalendarPlus, Copy, Download, FlipHorizontal2, History, Layers3, Pencil, Replace } from 'lucide-react';
import { Fragment } from 'react';
import type { ReactNode } from 'react';

import { loadAssetDetailPage, useAssetDetailPage, useConvertTreacheryToCustom } from '@app/db/assets';
import type { AssetDetailInitialPage, AssetPageData } from '@app/db/assets';
import { isStaleClientData } from '@app/db/core/clientBoundary';
import { redirectFromFormerAddress } from '@app/routes/formerAddress';
import { GF9_BOOKS } from '@app/routes/gf9Books';
import { profileLink, publicDescription, publicPageHead, useLivePageTitle } from '@app/routes/publicPage';
import { AssetFace, skinFaceTextures } from '@app/widgets/asset-face/AssetFace';
import { SkinBoardPreview } from '@app/widgets/board-skin-editor/SkinBoardPreview';
import { NotFoundState } from '@app/widgets/page-message/NotFoundState';
import { PageMessage } from '@app/widgets/page-message/PageMessage';
import { RelatedFaq } from '@app/widgets/related-faq/RelatedFaq';
import { BackgroundLibrary } from '@game/assets/utils/BackgroundLibrary';

import { useAssetDeletion, useAssetGroupActions } from '../../assetActions';
import { assetPageName, cardTitle } from './cardTitle';
import { compositionTiles, DUPLICATED_TILE_CAP, omissionNote } from './composition';
import { assetFaceText } from './faceText';
import type { FaceTextEntry } from './faceText';
import styles from './index.module.css';

type AssetPage = NonNullable<AssetPageData>;
type AssetContext = AssetDetailInitialPage['context'];

export const Route = createFileRoute('/_app/assets/$type/$slug/')({
  ssr: true,
  codeSplitGroupings: [['loader'], ['component', 'pendingComponent', 'errorComponent']],
  /* The container grid's one view choice.
   * Absent is the default, every copy;
   * only the collapsed state reaches the URL, the browse page's absence-is-default rule. */
  validateSearch: (input: Record<string, unknown>): { copies?: 'once' } =>
    input.copies === 'once' ? { copies: 'once' } : {},
  loader: async ({ params, location }) => {
    if (!isAssetType(params.type)) {
      throw notFound();
    }
    const page = await loadAssetDetailPage(params.type, params.slug);
    if (!page) {
      await redirectFromFormerAddress({ kind: 'asset', type: params.type, slug: params.slug }, location);
      throw notFound();
    }
    return page;
  },
  pendingComponent: AssetDetailPending,
  errorComponent: AssetDetailError,
  head: ({ match, loaderData, params }) => {
    const noun = loaderData && isAssetType(params.type) ? assetTypeNoun(params.type) : undefined;
    return publicPageHead({
      name: loaderData ? assetPageName(loaderData.asset, loaderData.context) : 'Asset',
      kind: noun,
      pathname: `/assets/${encodeURIComponent(params.type)}/${encodeURIComponent(loaderData?.asset.slug ?? params.slug)}`,
      /* Most cards leave About empty, and then the printed rules are the best summary of the page. */
      description:
        publicDescription(loaderData?.asset.data.about) ||
        (loaderData && isAssetType(params.type)
          ? publicDescription(
              assetFaceText(params.type, loaderData.asset.data)
                .map((entry) => entry.source)
                .join('\n\n')
            )
          : ''),
      image: loaderData?.asset.previewHref,
      social: {
        shape:
          params.type === 'token-disc' ||
          params.type === 'token-leader' ||
          params.type === 'board' ||
          params.type === 'skin'
            ? 'round'
            : 'portrait',
      },
      trail: [
        { name: 'Assets', pathname: '/assets' },
        ...(isAssetType(params.type)
          ? [{ name: ASSET_TYPES[params.type].label, pathname: `/assets/${encodeURIComponent(params.type)}` }]
          : []),
      ],
      entity: { type: 'work', author: profileLink(loaderData?.asset.owner) },
      match,
    });
  },
  component: AssetDetailPage,
});

/**
 * The words `PageMessage` wears on this route: the asset type's own name, and a way back to that type's browse page.
 * A local component rather than a repeated prop because the type is a route param and every message on this page reads it.
 * An unknown type still gets a frame, since the loader's `notFound` throw has to land somewhere.
 */
function AssetDetailMessage({ children }: { children: ReactNode }) {
  const { type } = Route.useParams();
  const label = isAssetType(type) ? ASSET_TYPES[type].label : 'Assets';
  return (
    <PageMessage
      size="compact"
      title={label}
      back={
        <PageMessage.Back to="/assets/$type" params={{ type }}>
          {`Back to ${label.toLowerCase()}`}
        </PageMessage.Back>
      }
    >
      {children}
    </PageMessage>
  );
}

function AssetDetailPending() {
  return (
    <AssetDetailMessage>
      <PageState kind="pending" title="Loading">
        This asset is still loading.
      </PageState>
    </AssetDetailMessage>
  );
}

function AssetDetailError({ error }: ErrorComponentProps) {
  return (
    <AssetDetailMessage>
      <LoadError title="This asset could not be loaded" stale={isStaleClientData(error)}>
        {errorMessage(error)}
      </LoadError>
    </AssetDetailMessage>
  );
}

/** One face at reading size, captioned. Tokens use two of these; everything else uses one, captioned only when a deck wears another's cardback. */
function FaceStage({ children, caption }: { children: ReactNode; caption?: ReactNode }) {
  return (
    <Stack gap={6} align="center" className={styles.faceStage}>
      {children}
      {caption ? (
        <Text size="xs" c="dimmed">
          {caption}
        </Text>
      ) : null}
    </Stack>
  );
}

/**
 * The containers of one kind that hold this asset, or a line saying there are none.
 *
 * One component for decks and bundles, because "which containers hold this" is one question asked twice, and `containersHolding` already answers it with one query and a different kind literal.
 * A count above one is shown as a multiplier: a deck holding three copies of a card and a bundle holding twenty of a token are the same statement (see CONTEXT.md: Bundle).
 */
function ContainerSection({
  id,
  title,
  empty,
  containers,
  icon,
}: {
  id: string;
  title: string;
  empty: string;
  containers: AssetPage['inDecks'];
  icon: ReactNode;
}) {
  return (
    <Section id={id} icon={icon} title={title}>
      {containers.length === 0 ? (
        <EmptyNote>{empty}</EmptyNote>
      ) : (
        <EntityLinkList>
          {containers.map((container) => (
            <AssetLink
              key={container.id}
              type={container.type}
              slug={container.slug}
              name={container.count > 1 ? `${container.name} ×${container.count}` : container.name}
            />
          ))}
        </EntityLinkList>
      )}
    </Section>
  );
}

/**
 * What Primary holds.
 *
 * Tokens stack both faces, the shape the token editor's rail already settled on.
 * A *referenced* back draws the referenced token's own BACK face from its own row and links to it: picking a token picks its back, never its front («A referenced back shows the other token's back»).
 * That is the same payoff the "In decks" card has, one route per type turning a relation row into navigation.
 * A deck wearing another deck's cardback gets the same treatment: the target's composition drawn from its own row, attributed and linked.
 * A dangling reference acts double-sided and the note says so, because without it the state is undetectable rather than merely unexplained, and saying so beats a silently single-faced page.
 * A dangling *deck* also draws the deployed fallback image beside the note, the same wrongness signal the tiles show;
 * the stored-truth page has no presentation marker to key on, so the URL is drawn explicitly.
 */
function AssetFaces({ page }: { page: AssetPage }) {
  const { asset, backToken, backDeck } = page;
  /* The server's one answer to what the back is; dangling covers a deleted target and one that stopped qualifying alike. */
  const dangling = page.resolvedBack?.mode === 'dangling';
  const isToken = asset.type.startsWith('token-');
  if (!isToken) {
    const danglingDeck = asset.type === 'deck' && dangling;
    return (
      <Stack gap="sm" align="center" w="100%">
        {/* Still one stage: a single face needs the same reading-size cap, and only a worn cardback earns a caption. */}
        <FaceStage
          caption={
            backDeck ? (
              <>
                Cardback from <AssetLink type={backDeck.type} slug={backDeck.slug} name={backDeck.name} />
              </>
            ) : undefined
          }
        >
          {backDeck ? (
            <AssetFace priority href={backDeck.previewHref} type="deck" data={backDeck.data} name={backDeck.name} />
          ) : danglingDeck && page.resolvedBack?.href ? (
            /* The note below carries the words, so the image is decorative to a screen reader. */
            <img src={page.resolvedBack.href} alt="" className={styles.fallbackCardback} />
          ) : (
            /* A deck's cards reach `AssetFace` here too and are ignored, which is that prop's documented contract rather than an accident. */
            <AssetFace
              priority
              href={asset.previewHref}
              type={asset.type}
              data={asset.data}
              name={asset.name}
              members={page.members.map(({ member }) => member)}
            />
          )}
        </FaceStage>
        {danglingDeck ? (
          <Text size="sm" c="dimmed">
            The cardback this deck referenced is gone.
          </Text>
        ) : null}
      </Stack>
    );
  }

  const back = (asset.data as { back?: { mode?: string } } | null)?.back;
  /* One image, one caption: same-mode is double-sided by choice, a dangling reference by fallback, and stacking two identical renders said nothing twice (Norbert, 2026-08-21). */
  if (back?.mode === 'same' || dangling) {
    return (
      <Stack gap="sm" align="center">
        <FaceStage caption="Front & back">
          <AssetFace priority href={asset.previewHref} type={asset.type} data={asset.data} name={asset.name} />
        </FaceStage>
        {dangling ? (
          <Text size="sm" c="dimmed">
            The back this token referenced is gone, so it shows its front on both sides.
          </Text>
        ) : null}
      </Stack>
    );
  }
  return (
    <Stack gap="lg" align="center">
      <FaceStage caption="Front">
        <AssetFace priority href={asset.previewHref} type={asset.type} data={asset.data} name={asset.name} />
      </FaceStage>
      {back?.mode === 'reference' && backToken ? (
        <FaceStage
          caption={
            <>
              Back: <AssetLink type={backToken.type} slug={backToken.slug} name={backToken.name} />
            </>
          }
        >
          <AssetFace
            priority
            href={page.resolvedBack?.href ?? null}
            type={backToken.type}
            data={backToken.data}
            name={backToken.name}
          />
        </FaceStage>
      ) : (
        <FaceStage caption="Back">
          <AssetFace
            priority
            href={page.resolvedBack?.href ?? null}
            type={asset.type}
            data={asset.data}
            name={asset.name}
          />
        </FaceStage>
      )}
    </Stack>
  );
}

/**
 * The words printed on the face, as text: the face reaches the page as an image, and its rules should be readable, copyable and findable without it.
 * It renders nothing when the face prints nothing beyond its name, the Shipped-by rule: an empty heading would state no fact.
 * A face with several titled regions keeps their titles, the way the card prints them.
 */
function FaceTextSection({ type, entries }: { type: string; entries: FaceTextEntry[] }) {
  if (entries.length === 0) {
    return null;
  }
  return (
    <Section
      id="face-text"
      icon={<TopicIcon topic="text" size={20} />}
      title={type.startsWith('token-') ? 'Token text' : 'Card text'}
    >
      <Surface padding="lg">
        <Stack gap="md">
          {entries.map((entry, position) => {
            /* A token label is printed as typed, its line breaks kept; everything else is the formatted text the editor wrote. */
            const body = entry.plain ? (
              <Text className={styles.plainFaceText}>{entry.source}</Text>
            ) : (
              <FormattedTextSource source={entry.source} />
            );
            return entry.label ? (
              <Stack key={position} gap={4}>
                <Eyebrow>{entry.label}</Eyebrow>
                {body}
              </Stack>
            ) : (
              <Fragment key={position}>{body}</Fragment>
            );
          })}
        </Stack>
      </Surface>
    </Section>
  );
}

/** Prose the face cannot carry. An empty About says so rather than vanishing: the field is part of the page, and its absence was read as the page missing it (Norbert, 2026-08-21). */
function AboutSection({ about }: { about: string }) {
  return (
    <Section id="about" icon={<TopicIcon topic="about" size={20} />} title="About">
      {about.trim() ? (
        <Surface padding="lg">
          <FormattedTextSource source={about} />
        </Surface>
      ) : (
        <EmptyNote>Nothing written about this yet.</EmptyNote>
      )}
    </Section>
  );
}

/**
 * What a container holds, drawn rather than listed: a grid of member previews, each tile a link to the member's own page.
 * The container's matter is its members, not its band or back (Norbert, 2026-08-22).
 * Read-only here;
 * composition is managed in the container's editor.
 * One component for decks and bundles, because a deck's cards and a bundle's tokens are the same relation read.
 *
 * `duplicated` draws one tile per copy, the deck as it physically stacks, while the collapsed view draws each member once with its count on the caption.
 * The per-copy expansion is bounded, and the collapsed view never is: the arithmetic and its note live in the composition module, where they are testable without a mounted renderer.
 */

function Composition({
  members,
  truncated,
  noun,
  duplicated,
}: {
  members: AssetPage['members'];
  truncated: boolean;
  noun: string;
  duplicated: boolean;
}) {
  const { tiles, omittedCopies, omittedMembers } = compositionTiles(members, { duplicated });
  const note = omissionNote({
    duplicated,
    cap: DUPLICATED_TILE_CAP,
    omittedCopies,
    omittedMembers,
    serverTruncated: truncated,
    loadedMembers: members.length,
    noun,
  });
  return (
    <Section
      id="composition"
      icon={<TopicIcon topic="contents" size={20} />}
      title="Composition"
      help={`The ${noun} in here and how many of each.`}
    >
      {members.length === 0 ? (
        <EmptyNote>{`No ${noun} yet.`}</EmptyNote>
      ) : (
        <>
          <TileGrid>
            {tiles.map(({ member, key, count }) => (
              <OpenableTile
                key={key}
                caption={count > 1 ? `${member.name} ×${count}` : member.name}
                renderRoot={(rootProps) => (
                  <Link {...rootProps} to="/assets/$type/$slug" params={{ type: member.type, slug: member.slug }} />
                )}
              >
                <AssetFace href={member.previewHref} type={member.type} data={member.data} name={member.name} />
              </OpenableTile>
            ))}
          </TileGrid>
          {note ? (
            <Text size="sm" c="dimmed">
              {note}
            </Text>
          ) : null}
        </>
      )}
    </Section>
  );
}

/**
 * The rulesets that ship this container, and the slot each one puts it in: a rail card beside the preview (Norbert, 2026-08-22).
 *
 * Read-only here.
 * Slots are managed on the ruleset edit page, per «Ruleset deck-slot residual semantics», so this card links out rather than offering an action.
 * It renders nothing at all when there are none, the way About's old shape did: "no ruleset uses this yet" is not a fact worth a heading.
 */
function ShippedByCard({ rulesets, title = 'Shipped by' }: { rulesets: AssetPage['linkingRulesets']; title?: string }) {
  if (rulesets.length === 0) {
    return null;
  }
  return (
    <Card title={title} icon={<TopicIcon topic="rulesets" size={18} />}>
      <EntityLinkList>
        {rulesets.map((ruleset) => (
          <RulesetLink key={ruleset.id} slug={ruleset.slug} name={`${ruleset.name} · ${slotLabel(ruleset.slot)}`} />
        ))}
      </EntityLinkList>
    </Card>
  );
}

/** The slot's own label, falling back to the stored key so an unrecognised slot names itself rather than vanishing. */
function slotLabel(slot: string): string {
  return slot in RULESET_ASSET_SLOTS ? RULESET_ASSET_SLOTS[slot as RulesetAssetSlot].label : slot;
}

/**
 * The one region that is not the same for every Asset type.
 * A card or token is its face, so it gets About and nothing else;
 * a deck gets its composition first.
 * A board skin is its textures on a board, so it gets a large preview.
 * A lookup rather than a switch, so a new type is one entry and the route never learns about it.
 */
/* A type listed here leads with its own body, so it also gets the slim rail and the rail-side list of rulesets that use it. */
const PER_TYPE_BODY: Record<string, (page: AssetPage, duplicated: boolean) => ReactNode> = {
  /* Both container types lead with the grid; who ships them moved to the rail with the preview (Norbert, 2026-08-22). */
  deck: (page, duplicated) => (
    <Composition members={page.members} truncated={page.membersTruncated} noun="cards" duplicated={duplicated} />
  ),
  bundle: (page, duplicated) => (
    <Composition members={page.members} truncated={page.membersTruncated} noun="tokens" duplicated={duplicated} />
  ),
  skin: (page) => (
    <Surface padding="md" as="section" aria-label="Preview">
      <SkinBoardPreview name={page.asset.name} textures={skinFaceTextures(page.asset.data) ?? {}} />
    </Surface>
  ),
};

/** Which types hold members: these count them in the page head and may show every copy. */
function isContainerType(type: string): boolean {
  return type === 'deck' || type === 'bundle';
}

const TERRAIN_LABEL = { sand: 'Sand', rock: 'Rock', stronghold: 'Stronghold', polar: 'Polar' };

/**
 * A board skin's rail: the image each terrain is painted with, small, beside its size.
 * The large preview already shows them on the board, so this names which is which.
 */
function SkinTexturesCard({ data }: { data: unknown }) {
  const textures = (
    data as { textures?: Partial<Record<string, { url: string; width: number; height: number }>> } | null
  )?.textures;
  return (
    <Card title="Textures" icon={<TopicIcon topic="board" size={18} />}>
      <Stack gap="sm">
        {TERRAIN_TYPES.map((terrain) => {
          const texture = textures?.[terrain];
          return (
            <Group key={terrain} gap="sm" wrap="nowrap" align="center">
              {texture ? <Image src={texture.url} alt="" w={40} h={40} radius="xs" flex="none" /> : null}
              <Stack gap={2}>
                <Text size="sm" fw={700}>
                  {TERRAIN_LABEL[terrain]}
                </Text>
                <Text size="xs" c="dimmed">
                  {texture ? `${texture.width} × ${texture.height} pixels` : 'Uses the sand texture'}
                </Text>
              </Stack>
            </Group>
          );
        })}
      </Stack>
    </Card>
  );
}

function OtherCards({ page, context }: { page: AssetPage; context: AssetContext }) {
  const { name, slug, type } = page.asset;
  const variants = context?.variants ?? [];
  const others = variants.filter((variant) => variant.slug !== slug);
  if (!others.length) {
    return null;
  }

  return (
    <Section id="other-cards" title={`Compare ${name} cards`} icon={<TopicIcon topic="cards" size={20} />}>
      <Surface padding="lg">
        <Stack gap="md">
          {others.map((other) => (
            <Stack key={other.slug} gap="xs">
              <AssetLink type={type} slug={other.slug} name={cardTitle(name, other.slug, variants)} />
              {other.text && variants.length <= 4 ? <FormattedTextSource source={other.text} size="sm" /> : null}
            </Stack>
          ))}
        </Stack>
      </Surface>
    </Section>
  );
}

function TableLinks({ page, context }: { page: AssetPage; context: AssetContext }) {
  const { type } = page.asset;
  const treachery = type === 'card-treachery';
  const battle = type === 'card-leaderability' || type === 'token-leader';
  const spice = type === 'card-spice';
  const rulesets = context?.rulesets ?? [];
  const hasRules = (slug: string) => rulesets.some((ruleset) => ruleset.slug === slug);
  if (!treachery && !battle && !spice && !rulesets.length) {
    return null;
  }
  return (
    <Section title="At the table" icon={<TopicIcon topic="game" size={20} />}>
      <Surface padding="md">
        <Group gap="md">
          {rulesets.map(({ slug, name }) => (
            <RulesetLink key={slug} slug={slug} name={name} />
          ))}
          {hasRules(GF9_BOOKS.core.params.rulesetSlug) ? (
            <Anchor renderRoot={(props) => <Link {...props} {...GF9_BOOKS.core} />}>Dune core rules</Anchor>
          ) : null}
          {hasRules(GF9_BOOKS.second.params.rulesetSlug) ? (
            <Anchor renderRoot={(props) => <Link {...props} {...GF9_BOOKS.second} />}>Second edition rulebook</Anchor>
          ) : null}
          {treachery ? (
            <>
              <Anchor renderRoot={(props) => <Link {...props} to="/tools/atreides-treachery-tracker" />}>
                Treachery tracker
              </Anchor>
              <Anchor
                renderRoot={(props) => <Link {...props} to="/tutorial/$chapter" params={{ chapter: 'bidding' }} />}
              >
                Practice bidding
              </Anchor>
            </>
          ) : null}
          {battle ? (
            <>
              <Anchor renderRoot={(props) => <Link {...props} to="/tools/battle-wheel" />}>Battle wheel</Anchor>
              <Anchor
                renderRoot={(props) => <Link {...props} to="/tutorial/$chapter" params={{ chapter: 'battle' }} />}
              >
                Practice a battle
              </Anchor>
            </>
          ) : null}
          {spice ? (
            <Anchor renderRoot={(props) => <Link {...props} to="/tools/spice-deck" />}>Run the spice deck</Anchor>
          ) : null}
        </Group>
      </Surface>
    </Section>
  );
}

/** What the page leads with beside the render: a container's grid, or the words printed on a face. */
function AssetDetailLead({
  page,
  duplicated,
  faceText,
}: {
  page: AssetPage;
  duplicated: boolean;
  faceText: FaceTextEntry[];
}) {
  return (
    <>
      {PER_TYPE_BODY[page.asset.type]?.(page, duplicated)}
      <FaceTextSection type={page.asset.type} entries={faceText} />
    </>
  );
}

/** The facts about an asset rather than its face: which containers hold it, and its About. */
function AssetDetailFacts({ page }: { page: AssetPage }) {
  const about =
    typeof (page.asset.data as { about?: unknown })?.about === 'string'
      ? (page.asset.data as { about: string }).about
      : '';
  return (
    <>
      {holdsDeckMembership(page.asset.type) ? (
        <ContainerSection
          id="in-decks"
          title="In decks"
          empty="Not in any deck yet."
          containers={page.inDecks}
          icon={<Layers3 size={20} aria-hidden />}
        />
      ) : null}
      {page.asset.type.startsWith('token-') ? (
        <ContainerSection
          id="in-bundles"
          title="In bundles"
          empty="Not in any bundle yet."
          containers={page.inBundles}
          icon={<Boxes size={20} aria-hidden />}
        />
      ) : null}
      {/* A board skin stores a name and its textures, with no About to show. */}
      {page.asset.type === 'skin' ? null : <AboutSection about={about} />}
    </>
  );
}

function AssetDetailPage() {
  const { type, slug } = Route.useParams();
  const loaderData = Route.useLoaderData();
  const live = useAssetDetailPage(type, slug, { initialData: loaderData });
  const page = live.data;
  useLivePageTitle(
    page ? assetPageName(page.asset, live.context) : page === null ? 'Asset not found' : undefined,
    page && isAssetType(type) ? assetTypeNoun(type) : undefined
  );

  if (!page) {
    return (
      <AssetDetailMessage>
        <NotFoundState noun="asset" renamed />
      </AssetDetailMessage>
    );
  }

  return (
    <BackgroundLibrary presets={page.backgrounds ?? []} fronts={page.cardFrontPresets}>
      <LoadedAssetDetail page={page} pending={live.isPending || !page.viewerResolved} detail={live} />
    </BackgroundLibrary>
  );
}

/**
 * The page below the not-found guard.
 * Its own component so the management hooks can take a definite asset, which the route component cannot promise before the guard runs.
 */
function LoadedAssetDetail({
  page,
  pending,
  detail,
}: {
  page: AssetPage;
  pending: boolean;
  detail: ReturnType<typeof useAssetDetailPage>;
}) {
  const { asset, viewerAccess, assignableGroups, inDecks, assetPublishing, backPublishing } = page;
  const groupActions = useAssetGroupActions({ asset, access: { viewerAccess, assignableGroups } });
  const deletion = useAssetDeletion(asset);
  const conversion = useConvertTreacheryToCustom();
  const { copies } = Route.useSearch();
  const navigate = Route.useNavigate();
  const container = isContainerType(asset.type);
  const skin = asset.type === 'skin';
  const duplicated = copies !== 'once';
  const faceText = assetFaceText(asset.type, asset.data);
  const factsBelow = !container && faceText.length > 0;
  /* Only a container holding an actual multiple offers the toggle: with every count at one, the two views are the same picture. */
  const hasCopies = container && page.members.some(({ count }) => count > 1);
  const memberNoun = asset.type === 'deck' ? 'card' : 'token';
  const memberTotal = page.members.reduce((total, { count }) => total + count, 0);
  const assignedGroup = viewerAccess.assignedGroup;
  const capabilities = {
    ...viewerAccess.capabilities,
    edit: !pending && viewerAccess.capabilities.edit,
    delete: !pending && viewerAccess.capabilities.delete,
  };
  const definition = isAssetType(asset.type) ? ASSET_TYPES[asset.type] : undefined;
  const collectionLabel = definition?.label ?? 'Assets';
  return (
    <PageLayout>
      <PageLayout.Header size="compact">
        {/* The identity pattern the faction and ruleset detail pages use: the media sits in its own column, so the breadcrumb, the title and the meta line share one left edge. */}
        <PageIdentity
          title={assetPageName(asset, detail.context)}
          media={
            <div role="img" aria-label={`${asset.name} face`} className={styles.pageHeadFace}>
              <AssetFace href={asset.previewHref} type={asset.type} data={asset.data} name={asset.name} />
            </div>
          }
          breadcrumb={
            <Breadcrumb to="/assets/$type" params={{ type: asset.type }}>
              {collectionLabel}
            </Breadcrumb>
          }
          maintainers={{
            owner: asset.owner
              ? { slug: asset.owner.slug, name: asset.owner.username, image: asset.owner.avatar_url }
              : null,
            group: assignedGroup ? { slug: assignedGroup.slug, name: assignedGroup.name } : null,
          }}
          stats={[
            {
              key: 'created',
              icon: <CalendarPlus size={17} aria-hidden />,
              value: formatStableDate(asset.created_at),
              label: `Created ${formatStableDate(asset.created_at)}`,
            },
            {
              key: 'updated',
              icon: <History size={17} aria-hidden />,
              value: formatStableDate(asset.updated_at),
              label: `Updated ${formatStableDate(asset.updated_at)}`,
            },
            /* A container's size, counting every copy, so the Composition heading need not say it. */
            ...(container
              ? [
                  {
                    key: 'members',
                    icon: <TopicIcon topic="contents" size={17} />,
                    value: memberTotal,
                    label: `${memberTotal} ${memberNoun}${memberTotal === 1 ? '' : 's'}${page.membersTruncated ? ' or more' : ''}`,
                  },
                ]
              : []),
            /* Only for types a deck can hold; the payload already carries the list for the In-decks section. */
            ...(holdsDeckMembership(asset.type)
              ? [
                  {
                    key: 'decks',
                    icon: <Layers3 size={17} aria-hidden />,
                    value: inDecks.length,
                    label: `In ${inDecks.length} ${inDecks.length === 1 ? 'deck' : 'decks'}`,
                  },
                ]
              : []),
          ]}
        />
      </PageLayout.Header>

      <PageLayout.Toolbar>
        <Toolbar>
          <Toolbar.Left label="Navigation">
            {capabilities.edit ? (
              <IconAction
                label={`Edit ${asset.name}`}
                emphasis="standard"
                intent="neutral"
                size="lg"
                icon={<Pencil size={17} aria-hidden />}
                renderRoot={(rootProps) => (
                  <Link {...rootProps} to="/assets/$type/$slug/edit" params={{ type: asset.type, slug: asset.slug }} />
                )}
              />
            ) : null}
          </Toolbar.Left>
          {/* The management actions the map's standing rule puts on the detail page as well as the edit page, each gated on the viewer's real capabilities. */}
          <Toolbar.Right label={`${collectionLabel} actions`}>
            <Toolbar.Cluster kind="content">
              {/* Every copy or each once: the grid's one view choice, for decks stacking multiples (Norbert, 2026-08-22). A toggle: pressed and filled while every copy shows. */}
              {hasCopies ? (
                <IconAction
                  label="Show every copy"
                  emphasis="standard"
                  pressed={duplicated}
                  intent="neutral"
                  size="lg"
                  icon={<Copy size={17} aria-hidden />}
                  onClick={() =>
                    void navigate({
                      /* Functional, the browse controls' shape: a future search param must survive the toggle, and an undefined value is how absence-is-default is spelled. */
                      search: (previous) => ({ ...previous, copies: duplicated ? ('once' as const) : undefined }),
                      replace: true,
                    })
                  }
                />
              ) : null}
              {assetPublishing?.publicationHref ? (
                <IconAction
                  /* Named by face only when there are two of them, so a card keeps the plain label it already had. */
                  label={backPublishing?.publicationHref ? 'Open published front' : 'Open published image'}
                  emphasis="standard"
                  intent="export"
                  size="lg"
                  href={assetPublishing.publicationHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  icon={<Download size={17} aria-hidden />}
                />
              ) : null}
              {/* A second published artifact rather than a second link to the first. A referenced back reaches here as null, so it offers nothing. */}
              {backPublishing?.publicationHref ? (
                <IconAction
                  label="Open published back"
                  emphasis="standard"
                  intent="export"
                  size="lg"
                  href={backPublishing.publicationHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  icon={<FlipHorizontal2 size={17} aria-hidden />}
                />
              ) : null}
            </Toolbar.Cluster>
            <Toolbar.Cluster kind="access">{!pending && groupActions.accessActions}</Toolbar.Cluster>
            <Toolbar.Cluster kind="discard">
              {asset.type === 'card-custom' && capabilities.edit ? (
                <IconAction
                  label="Prepare spice card conversion"
                  emphasis="standard"
                  intent="neutral"
                  size="lg"
                  renderRoot={(props) => (
                    <Link
                      {...props}
                      to="/assets/$type/$slug/convert-to-spice"
                      params={{ type: asset.type, slug: asset.slug }}
                    />
                  )}
                  icon={<Replace size={17} aria-hidden />}
                />
              ) : null}
              {page.canConvertToCustom ? (
                <HoldAction
                  verb="convert"
                  label="Convert to custom card"
                  hint="Hold to convert to a custom card. Keeps its decks and owner. This cannot be reversed."
                  pending={conversion.isPending}
                  disabled={pending}
                  onConfirm={() =>
                    conversion.mutate(
                      { id: asset.id },
                      {
                        onSuccess: ({ slug }) =>
                          void navigate({
                            to: viewerAccess.capabilities.edit ? '/assets/$type/$slug/edit' : '/assets/$type/$slug',
                            params: { type: 'card-custom', slug },
                          }),
                      }
                    )
                  }
                />
              ) : null}
              {capabilities.delete ? (
                <HoldAction label={`Delete ${asset.name}`} pending={deletion.pending} onConfirm={deletion.confirm} />
              ) : null}
            </Toolbar.Cluster>
          </Toolbar.Right>
        </Toolbar>
      </PageLayout.Toolbar>

      <PageLayout.Content>
        <Stack gap="xl">
          {groupActions.error}
          <ActionError subject="Card" verb="convert" error={conversion.error} />
          <ActionError subject="Asset" verb="delete" error={deletion.error} />
          {/* The reading matter leads and the render stands in a rail beside it, the edit pages' arrangement (Norbert, 2026-08-21).
          A container's rail slims to a band: its matter is the member grid, and the preview keeps the rail company with Shipped by (Norbert, 2026-08-22). */}
          <AsymmetricSplitLayout rail={container || skin ? 'slim' : 'reading'}>
            <AsymmetricSplitLayout.Wide>
              <Stack gap="lg">
                <AssetDetailLead page={page} duplicated={duplicated} faceText={faceText} />
                <TableLinks page={page} context={detail.context} />
                <OtherCards page={page} context={detail.context} />
                {/* Without printed words the facts keep the column beside the render, so it is never left empty. */}
                {factsBelow ? null : <AssetDetailFacts page={page} />}
              </Stack>
            </AsymmetricSplitLayout.Wide>

            <AsymmetricSplitLayout.Narrow>
              <Stack gap="lg">
                {skin ? <SkinTexturesCard data={asset.data} /> : <AssetFaces page={page} />}
                {container || skin ? (
                  <ShippedByCard title={skin ? 'Offered by' : undefined} rulesets={page.linkingRulesets} />
                ) : null}
              </Stack>
            </AsymmetricSplitLayout.Narrow>
          </AsymmetricSplitLayout>
          {/* A face's printed words sit beside the render; the facts follow below at full width (Norbert, 2026-11-05). */}
          {factsBelow ? <AssetDetailFacts page={page} /> : null}
          <RelatedFaq
            items={detail.relatedFaq}
            status={detail.faqStatus}
            onLoadMore={detail.loadMoreFaq}
            onOpenQuestion={(questionSlug, rulesetSlug) => {
              void navigate({
                to: '/rulesets/$rulesetSlug/faq/$questionSlug',
                params: { questionSlug, rulesetSlug },
              });
            }}
          />
        </Stack>
      </PageLayout.Content>
    </PageLayout>
  );
}
