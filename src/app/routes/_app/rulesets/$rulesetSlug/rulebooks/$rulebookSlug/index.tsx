import { Anchor, Group, Menu, Stack, Text, VisuallyHidden } from '@mantine/core';
import { projectRulebookRenderDocument } from '@shared/rulebooks/projectRenderDocument';
import { createFileRoute, Link, notFound, useRouter } from '@tanstack/react-router';
import type { ErrorComponentProps } from '@tanstack/react-router';
import { ActionError } from '@ui/block/ActionError';
import { FormError } from '@ui/block/FormError';
import { Notice } from '@ui/block/Notice';
import { PageIdentity } from '@ui/block/PageIdentity';
import { Breadcrumb } from '@ui/content/Breadcrumb';
import { formatStableDate } from '@ui/content/dates';
import { EditionArtifactLink } from '@ui/content/EditionArtifactLink';
import { InlineFormattedTextSource } from '@ui/content/FormattedText';
import { StatusBadge } from '@ui/content/StatusBadge';
import { HoldAction } from '@ui/control/HoldAction';
import { IconAction } from '@ui/control/IconAction';
import { PageLayout } from '@ui/layout/PageLayout';
import type { StatsItem } from '@ui/list/Stats';
import { Surface } from '@ui/surface';
import { Toolbar } from '@ui/surface/Toolbar';
import { CalendarPlus, Check, FileText, History, Link2, Pencil, Pin, PinOff } from 'lucide-react';
import { use, useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';

import { useRulebookReader, useSoftDeleteRulebook } from '@db/rulebooks';
import { redirectFromFormerAddress } from '@app/routes/formerAddress';
import { GF9_BOOKS } from '@app/routes/gf9Books';
import { publicPageHead, useLivePageTitle } from '@app/routes/publicPage';
import { RouteLoadError, RouteNotFound } from '@app/routes/routeStates';
import { PageMessage } from '@app/widgets/page-message/PageMessage';
import { RoutePending } from '@app/widgets/page-message/RoutePending';
import { RulebookDocumentRenderer } from '@game/rulebook/RulebookRenderer';

import { FactionHeadingHints } from './FactionHeadingHints';
import styles from './index.module.css';
import {
  loadReaderView,
  loadPublishedRulebook,
  resolvePublishedAnchor,
  resolvePublishedLocator,
} from './publishedReader';
import type { PublishedRulebook } from './publishedReader';
import { createReaderAddressWriter } from './readerAddressWriter';
import { readerPublication } from './readerHydration';
import { parseReaderSearch } from './readerSearch';
import {
  RULEBOOK_TARGET_RECOVERY_MS,
  findRulebookLocatorTarget,
  revealRulebookLocatorTarget,
} from './rulebookClipping';
import {
  buildRulebookTextShareUrl,
  locatorFromRulebookSelection,
  parseRulebookTextLocator,
  publicAnchorFromUrl,
  resolvePublicAnchor,
  resolveRulebookTextLocator,
} from './rulebookReaderLinks';

declare module '@tanstack/react-router' {
  interface HistoryState {
    rulebookTracking?: boolean;
  }
}

export const Route = createFileRoute('/_app/rulesets/$rulesetSlug/rulebooks/$rulebookSlug/')({
  ssr: true,
  /* The loader parses published HTML with linkedom; split, it stays out of the entry chunk every page loads. */
  codeSplitGroupings: [['loader'], ['component'], ['pendingComponent', 'errorComponent']],
  validateSearch: parseReaderSearch,
  loaderDeps: ({ search }) => ({ editionNumber: search.edition }),
  loader: async ({ params, deps, location }) => {
    const view = await loadReaderView({ ...params, editionNumber: deps.editionNumber });
    const page = view.page;
    if (!page) {
      await redirectFromFormerAddress(
        { kind: 'rulebook', ruleset_slug: params.rulesetSlug, rulebook_slug: params.rulebookSlug },
        location
      );
      throw notFound();
    }
    return view;
  },
  head: ({ loaderData: view, params, match }) => {
    const loaderData = view?.page;
    const editionNumber = match.loaderDeps.editionNumber;
    /* The current Edition asked for by number is the bare page, so it shares the bare page's canonical. */
    const historical = editionNumber !== undefined && editionNumber !== loaderData?.rulebook.current_edition_number;
    const editionSearch = historical ? '?edition=' + editionNumber : '';
    return publicPageHead({
      name: loaderData?.rulebook.name ?? 'Rulebook',
      noindex: loaderData?.noindex,
      kind: loaderData ? 'Rulebook' : undefined,
      pathname: `/rulesets/${encodeURIComponent(loaderData?.ruleset.slug ?? params.rulesetSlug)}/rulebooks/${encodeURIComponent(loaderData?.rulebook.slug ?? params.rulebookSlug)}${editionSearch}`,
      description: loaderData
        ? `${loaderData.ruleset.name}. Edition ${loaderData.edition.edition_number}. Read the published Rulebook on Dune Zone.`
        : '',
      image: loaderData?.edition.first_page_image_url,
      social: { shape: 'portrait' },
      trail: [
        { name: 'Rulesets', pathname: '/rulesets' },
        ...(loaderData
          ? [{ name: loaderData.ruleset.name, pathname: `/rulesets/${encodeURIComponent(loaderData.ruleset.slug)}` }]
          : []),
      ],
      match,
    });
  },
  pendingComponent: () => (
    <RoutePending title="Rulebook" loading="Loading Rulebook">
      Loading the selected Edition.
    </RoutePending>
  ),
  errorComponent: RulebookReaderError,
  component: RulebookReaderPage,
});

function RulebookReaderError({ error }: ErrorComponentProps) {
  const { rulesetSlug } = Route.useParams();
  return (
    <RouteLoadError
      title="Rulebook"
      back={
        <PageMessage.Back to="/rulesets/$rulesetSlug" params={{ rulesetSlug }}>
          Back to ruleset
        </PageMessage.Back>
      }
      what="Rulebook could not be loaded"
      error={error}
    />
  );
}

type ReaderData = NonNullable<ReturnType<typeof useRulebookReader>['data']>;

type ReaderViewState = {
  activePageId: string | undefined;
  locatorParam: string | undefined;
  pinned: boolean;
  selectionMessage: string | undefined;
  announcementId: number;
};

type ReaderViewEvent =
  | { kind: 'sync-locator'; locatorParam: string | undefined }
  | { kind: 'resolve-locator'; pageId: string | undefined; firstPageId: string | undefined }
  | { kind: 'change-edition'; pageId: string | undefined; firstPageId: string | undefined; pinned: boolean }
  | { kind: 'external-anchor'; pageId: string }
  | { kind: 'navigate-page'; pageId: string }
  | { kind: 'track-page'; pageId: string }
  | { kind: 'unpin' }
  | { kind: 'announce'; message: string }
  | { kind: 'clear-message' };

function syncReaderLocator(state: ReaderViewState, locatorParam: string | undefined): ReaderViewState {
  return state.locatorParam === locatorParam ? state : { ...state, locatorParam, selectionMessage: undefined };
}

function settleReaderPage(state: ReaderViewState, activePageId: string | undefined, pinned: boolean) {
  return state.activePageId === activePageId && state.pinned === pinned && state.selectionMessage === undefined
    ? state
    : { ...state, activePageId, pinned, selectionMessage: undefined };
}

function trackReaderPage(state: ReaderViewState, activePageId: string): ReaderViewState {
  return state.activePageId === activePageId ? state : { ...state, activePageId, selectionMessage: undefined };
}

function unpinReaderTarget(state: ReaderViewState): ReaderViewState {
  return !state.pinned && state.locatorParam === undefined && state.selectionMessage === undefined
    ? state
    : { ...state, locatorParam: undefined, pinned: false, selectionMessage: undefined };
}

function clearReaderMessage(state: ReaderViewState): ReaderViewState {
  return state.selectionMessage === undefined ? state : { ...state, selectionMessage: undefined };
}

function readerViewReducer(state: ReaderViewState, event: ReaderViewEvent): ReaderViewState {
  switch (event.kind) {
    case 'sync-locator':
      return syncReaderLocator(state, event.locatorParam);
    case 'resolve-locator':
      return settleReaderPage(state, event.pageId ?? event.firstPageId, event.pageId !== undefined);
    case 'change-edition':
      return settleReaderPage(state, event.pageId ?? event.firstPageId, event.pinned);
    case 'external-anchor':
      return settleReaderPage(state, event.pageId, true);
    case 'navigate-page':
      return {
        ...state,
        activePageId: event.pageId,
        pinned: true,
        selectionMessage: undefined,
      };
    case 'track-page':
      return trackReaderPage(state, event.pageId);
    case 'unpin':
      return unpinReaderTarget(state);
    case 'announce':
      return { ...state, selectionMessage: event.message, announcementId: state.announcementId + 1 };
    case 'clear-message':
      return clearReaderMessage(state);
  }
}

function editionLabel(edition: ReaderData['editions'][number]) {
  return `Edition ${edition.edition_number}, ${formatStableDate(edition.created_at)}`;
}

function useReaderLocation() {
  const [location, setLocation] = useState<{ anchor?: string; externalNavigation: number }>({
    anchor: undefined,
    externalNavigation: 0,
  });
  useEffect(() => {
    const update = () =>
      setLocation((current) => ({
        anchor: publicAnchorFromUrl(window.location.href),
        externalNavigation: current.externalNavigation + 1,
      }));
    update();
    window.addEventListener('hashchange', update);
    window.addEventListener('popstate', update);
    return () => {
      window.removeEventListener('hashchange', update);
      window.removeEventListener('popstate', update);
    };
  }, []);
  const setAnchor = useCallback(
    (anchor: string | undefined) =>
      setLocation((current) => (current.anchor === anchor ? current : { ...current, anchor })),
    []
  );
  return { ...location, setAnchor };
}

function ReaderStatus({
  locatorStatus,
  targetMissing,
}: Readonly<{
  locatorStatus: ReturnType<typeof parseRulebookTextLocator>['status'] | 'stale';
  targetMissing: boolean;
}>) {
  if (locatorStatus === 'invalid') {
    return (
      <FormError title="Selected-text link rejected">
        The link contains an invalid or oversized locator. Its decoded value was not rendered or used as a selector.
      </FormError>
    );
  }
  if (targetMissing) {
    return (
      <Notice tone="caution" title="Linked target unavailable" live>
        The linked target does not exist in this Edition. The Rulebook starts at its first Page.
      </Notice>
    );
  }
  if (locatorStatus === 'stale') {
    return (
      <Notice tone="caution" title="Selected words changed" live>
        The words changed, but the stable Page or Block link still identifies the intended part of the Rulebook.
      </Notice>
    );
  }
  return null;
}

type ReaderDeliveryFailure = { href: string; editionNumber: number; selectedEdition: number | undefined };
type ReaderDeliveryState = { published: PublishedRulebook | null; failure: ReaderDeliveryFailure | null };
type ReaderDeliveryEvent =
  | { kind: 'loaded'; published: PublishedRulebook }
  | { kind: 'failed'; failure: ReaderDeliveryFailure };
function readerDeliveryReducer(state: ReaderDeliveryState, event: ReaderDeliveryEvent): ReaderDeliveryState {
  return event.kind === 'loaded' ? { published: event.published, failure: null } : { ...state, failure: event.failure };
}

function RulebookReaderPage() {
  const params = Route.useParams();
  const initial = Route.useLoaderData();
  return <RulebookReaderDelivery key={`${params.rulesetSlug}/${params.rulebookSlug}`} initial={initial} />;
}

function RulebookReaderDelivery({ initial }: { initial: Awaited<ReturnType<typeof loadReaderView>> }) {
  const params = Route.useParams();
  const search = Route.useSearch();
  const publication = readerPublication(initial.published);
  const initialBook = publication instanceof Promise ? use(publication) : publication;
  const [delivery, sendDelivery] = useReducer(readerDeliveryReducer, {
    published: initialBook,
    failure:
      initial.renderEdition !== null && initial.page?.edition.html.href
        ? {
            href: initial.page.edition.html.href,
            editionNumber: initial.renderEdition,
            selectedEdition: search.edition,
          }
        : null,
  });
  const forceRender = Boolean(
    delivery.failure &&
    delivery.failure.selectedEdition === search.edition &&
    delivery.failure.editionNumber >= (initial.page?.edition.edition_number ?? 0)
  );
  const { data } = useRulebookReader({
    ...params,
    editionNumber: search.edition,
    initialData: initial.page,
    renderContents: forceRender,
  });
  const htmlHref = data?.edition.html.status === 'ready' ? data.edition.html.href : null;
  useEffect(() => {
    if (
      !htmlHref ||
      initialBook?.href === htmlHref ||
      delivery.published?.href === htmlHref ||
      (forceRender && delivery.failure?.href === htmlHref)
    ) {
      return;
    }
    const controller = new AbortController();
    let active = true;
    const timeout = window.setTimeout(() => controller.abort(), 10_000);
    void loadPublishedRulebook(htmlHref, controller.signal)
      .then(
        (published) => {
          if (active) {
            sendDelivery({ kind: 'loaded', published });
          }
        },
        () => {
          if (active) {
            sendDelivery({
              kind: 'failed',
              failure: { href: htmlHref, editionNumber: data!.edition.edition_number, selectedEdition: search.edition },
            });
          }
        }
      )
      .finally(() => window.clearTimeout(timeout));
    return () => {
      active = false;
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [
    htmlHref,
    forceRender,
    initialBook?.href,
    delivery.published?.href,
    delivery.failure?.href,
    data?.edition.edition_number,
    search.edition,
  ]);
  useLivePageTitle(data?.rulebook.name, 'Rulebook');
  if (!data) {
    return (
      <RouteNotFound
        title="Rulebook"
        back={
          <PageMessage.Back to="/rulesets/$rulesetSlug" params={{ rulesetSlug: params.rulesetSlug }}>
            Back to ruleset
          </PageMessage.Back>
        }
        noun="Rulebook"
      />
    );
  }
  const loadedPublication = initialBook?.href === htmlHref ? initialBook : delivery.published;
  const published = data.body.kind === 'html' && loadedPublication?.href === data.body.href ? loadedPublication : null;
  if (data.body.kind === 'html' && !published) {
    return (
      <RoutePending title={data.rulebook.name} loading="Loading Rulebook">
        Loading the selected Edition.
      </RoutePending>
    );
  }
  return <RulebookReader data={data} published={published} />;
}

function RelatedBooks({ data }: { data: ReaderData }) {
  const rulesetSlug = data.ruleset.slug;
  const first = rulesetSlug === GF9_BOOKS.core.params.rulesetSlug;
  const second = rulesetSlug === GF9_BOOKS.second.params.rulesetSlug;
  if (!first && !second && !data.relatedBooks.length) {
    return null;
  }

  return (
    <nav aria-label="Related rulebooks" className={styles.related}>
      <Group gap="md">
        <Text fw={700} size="sm">
          Other rulebooks
        </Text>
        {data.relatedBooks.map((book) => (
          <Anchor
            size="sm"
            key={book.slug}
            renderRoot={(props) => (
              <Link
                {...props}
                to="/rulesets/$rulesetSlug/rulebooks/$rulebookSlug"
                params={{ rulesetSlug, rulebookSlug: book.slug }}
              />
            )}
          >
            {book.name}
          </Anchor>
        ))}
        {first ? (
          <>
            <Anchor size="sm" renderRoot={(props) => <Link {...props} {...GF9_BOOKS.second} />}>
              GF9 second edition
            </Anchor>
            <Anchor size="sm" renderRoot={(props) => <Link {...props} {...GF9_BOOKS.changes} />}>
              What changed since 2019?
            </Anchor>
          </>
        ) : null}
        {second ? (
          <Anchor size="sm" renderRoot={(props) => <Link {...props} {...GF9_BOOKS.core} />}>
            GF9 2019 core rules
          </Anchor>
        ) : null}
      </Group>
    </nav>
  );
}

function TableReferences({ data }: { data: ReaderData }) {
  return (
    <nav aria-label="At the table" className={styles.related}>
      <Stack gap="xs" mt="lg">
        {data.discussions.length ? <Text fw={700}>{data.ruleset.name} questions</Text> : null}
        {data.discussions.map((entry) => (
          <Anchor
            key={entry.slug}
            size="sm"
            renderRoot={(props) => (
              <Link
                {...props}
                to="/rulesets/$rulesetSlug/faq/$questionSlug"
                params={{ rulesetSlug: data.ruleset.slug, questionSlug: entry.slug }}
              />
            )}
          >
            <InlineFormattedTextSource source={entry.question} />
          </Anchor>
        ))}
        <Text fw={700}>At the table</Text>
        <Anchor
          size="sm"
          renderRoot={(props) => <Link {...props} to="/tutorial/$chapter" params={{ chapter: 'bidding' }} />}
        >
          Practice bidding
        </Anchor>
        <Anchor
          size="sm"
          renderRoot={(props) => <Link {...props} to="/tutorial/$chapter" params={{ chapter: 'battle' }} />}
        >
          Play through a battle
        </Anchor>
        <Anchor size="sm" renderRoot={(props) => <Link {...props} to="/tools/battle-wheel" />}>
          Open the battle wheel
        </Anchor>
      </Stack>
    </nav>
  );
}

function RulebookReader({ data, published }: Readonly<{ data: ReaderData; published: PublishedRulebook | null }>) {
  const remove = useSoftDeleteRulebook();
  const params = Route.useParams();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const router = useRouter();
  const renderBody = data.body.kind === 'render' ? data.body : undefined;
  const renderDocument = useMemo(
    () =>
      renderBody
        ? projectRulebookRenderDocument(
            renderBody.contents,
            renderBody.assetsById,
            renderBody.settings,
            renderBody.factionsById
          )
        : undefined,
    [renderBody]
  );
  const pagesById = published?.pagesById ?? renderDocument!.pagesById;
  const pageOrder = published?.pageOrder ?? renderDocument!.pageOrder;
  const { anchor: hashAnchor, externalNavigation, setAnchor: setHashAnchor } = useReaderLocation();
  const [view, sendView] = useReducer(readerViewReducer, {
    activePageId: undefined,
    locatorParam: search.loc,
    pinned: false,
    selectionMessage: undefined,
    announcementId: 0,
  });
  const parsedLocator = useMemo(() => parseRulebookTextLocator(view.locatorParam), [view.locatorParam]);
  const locatorResolution = useMemo(
    () =>
      published
        ? resolvePublishedLocator(published, parsedLocator)
        : resolveRulebookTextLocator(renderBody!.contents, renderDocument!, parsedLocator),
    [published, renderBody, parsedLocator, renderDocument]
  );
  const anchorResolution = useMemo(
    () =>
      published ? resolvePublishedAnchor(published, hashAnchor) : resolvePublicAnchor(renderBody!.contents, hashAnchor),
    [published, renderBody, hashAnchor]
  );
  const locatorTarget =
    locatorResolution.status === 'matched' || locatorResolution.status === 'stale' ? locatorResolution : undefined;
  const locatedTarget = locatorTarget ?? anchorResolution;
  const targetMissing =
    locatorResolution.status === 'unresolved' ||
    (parsedLocator.status === 'missing' && hashAnchor !== undefined && anchorResolution === undefined);
  const firstPageId = pageOrder[0];
  const readerRef = useRef<HTMLDivElement>(null);
  const meaningfulScroll = useRef(false);
  const ignoredRecoveryScroll = useRef(false);
  const handledExternalNavigation = useRef(externalNavigation);
  const renderedEdition = useRef(data.edition.edition_number);
  const recoveryTimer = useRef<number | undefined>(undefined);
  const cancelRecovery = useCallback(() => {
    if (recoveryTimer.current !== undefined) {
      window.clearTimeout(recoveryTimer.current);
      recoveryTimer.current = undefined;
    }
  }, []);
  const replaceTrackedAnchor = useCallback(
    (anchor: string | undefined) => {
      const url = new URL(window.location.href);
      if (publicAnchorFromUrl(url.href) === anchor && !url.searchParams.has('loc')) {
        setHashAnchor(anchor);
        return;
      }
      /* Tracking changes the address without asking the router to scroll to the new hash. */
      void navigate({
        hash: anchor ?? '',
        search: (previous) => ({ ...previous, loc: undefined }),
        /* A later click on this same Page must count as navigation even though its URL is already current. */
        state: (previous) => ({ ...previous, rulebookTracking: true }),
        replace: true,
        resetScroll: false,
        hashScrollIntoView: false,
      });
      setHashAnchor(anchor);
    },
    [navigate, setHashAnchor]
  );
  /* Scroll tracking goes through a paced writer so fast scrolling cannot trip the browser's history rate limit. */
  const trackedAddress = useMemo(() => createReaderAddressWriter(replaceTrackedAnchor), [replaceTrackedAnchor]);

  useEffect(() => {
    sendView({ kind: 'sync-locator', locatorParam: search.loc });
  }, [search.loc]);

  useEffect(() => {
    if (view.locatorParam) {
      sendView({ kind: 'resolve-locator', pageId: locatorTarget?.pageId, firstPageId });
    }
  }, [firstPageId, locatorTarget?.pageId, view.locatorParam]);

  useEffect(() => {
    if (renderedEdition.current === data.edition.edition_number) {
      return;
    }
    renderedEdition.current = data.edition.edition_number;
    meaningfulScroll.current = false;
    sendView({
      kind: 'change-edition',
      pageId: view.locatorParam ? locatorTarget?.pageId : undefined,
      firstPageId,
      pinned: Boolean(view.locatorParam && locatorTarget),
    });
  }, [data.edition.edition_number, firstPageId, locatorTarget, view.locatorParam]);

  useEffect(() => {
    if (externalNavigation === handledExternalNavigation.current) {
      return;
    }
    handledExternalNavigation.current = externalNavigation;
    if (anchorResolution) {
      meaningfulScroll.current = false;
      sendView({ kind: 'external-anchor', pageId: anchorResolution.pageId });
    }
  }, [anchorResolution, externalNavigation]);

  useEffect(() => {
    const root = readerRef.current;
    if (!root) {
      return;
    }
    const pages = [...root.querySelectorAll<HTMLElement>('[data-rulebook-page-id]')];
    let frame = 0;
    const markMeaningfulScroll = () => {
      meaningfulScroll.current = true;
      cancelRecovery();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      const controlHasKey =
        target instanceof HTMLElement &&
        (target.isContentEditable || ['BUTTON', 'INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName));
      const unmodified = !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey;
      if (
        !event.defaultPrevented &&
        unmodified &&
        !controlHasKey &&
        ['ArrowDown', 'ArrowUp', 'End', 'Home', 'PageDown', 'PageUp', ' '].includes(event.key)
      ) {
        markMeaningfulScroll();
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      const documentElement = document.documentElement;
      if (event.clientX >= documentElement.clientWidth || event.clientY >= documentElement.clientHeight) {
        markMeaningfulScroll();
      }
    };
    const update = () => {
      frame = 0;
      const next = pages.reduce<HTMLElement | undefined>((closest, page) => {
        if (!closest) {
          return page;
        }
        return Math.abs(page.getBoundingClientRect().top - 96) < Math.abs(closest.getBoundingClientRect().top - 96)
          ? page
          : closest;
      }, undefined);
      const pageId = next?.dataset.rulebookPageId;
      if (!pageId) {
        return;
      }
      sendView({ kind: 'track-page', pageId });
      if (!view.pinned && meaningfulScroll.current) {
        const page = pagesById[pageId];
        if (page) {
          trackedAddress.request(page.anchor);
        }
      }
    };
    const onScroll = () => {
      if (recoveryTimer.current !== undefined && !meaningfulScroll.current) {
        if (ignoredRecoveryScroll.current) {
          markMeaningfulScroll();
        } else {
          ignoredRecoveryScroll.current = true;
        }
      }
      if (!frame) {
        frame = requestAnimationFrame(update);
      }
    };
    window.addEventListener('wheel', markMeaningfulScroll, { passive: true });
    window.addEventListener('touchmove', markMeaningfulScroll, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('scroll', onScroll, { passive: true });
    /* A held write belongs to the address the reader scrolled on; Back, Forward or a typed hash replaces that address. */
    window.addEventListener('popstate', trackedAddress.cancel);
    window.addEventListener('hashchange', trackedAddress.cancel);
    /* A link to another page starts loading while the reader is still mounted; its held write must not pull the address back. */
    const stopRouterWatch = router.subscribe('onBeforeNavigate', ({ pathChanged }) => {
      if (pathChanged) {
        trackedAddress.cancel();
      }
    });
    update();
    return () => {
      window.removeEventListener('wheel', markMeaningfulScroll);
      window.removeEventListener('touchmove', markMeaningfulScroll);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('popstate', trackedAddress.cancel);
      window.removeEventListener('hashchange', trackedAddress.cancel);
      stopRouterWatch();
      trackedAddress.cancel();
      if (frame) {
        cancelAnimationFrame(frame);
      }
    };
  }, [cancelRecovery, pagesById, router, trackedAddress, view.pinned]);

  useEffect(() => {
    cancelRecovery();
    ignoredRecoveryScroll.current = false;
    const targetResolution = view.pinned ? locatedTarget : undefined;
    const target =
      targetResolution && readerRef.current ? findRulebookLocatorTarget(readerRef.current, targetResolution) : null;
    if (target) {
      target.setAttribute('data-rulebook-locator-target', 'true');
    }
    recoveryTimer.current = window.setTimeout(() => {
      recoveryTimer.current = undefined;
      if (meaningfulScroll.current) {
        return;
      }
      if (target) {
        revealRulebookLocatorTarget(target);
        return;
      }
      if (targetMissing && firstPageId) {
        readerRef.current?.querySelector<HTMLElement>(`[data-rulebook-page-id="${firstPageId}"]`)?.scrollIntoView({
          block: 'start',
        });
      }
    }, RULEBOOK_TARGET_RECOVERY_MS);
    return () => {
      cancelRecovery();
      target?.removeAttribute('data-rulebook-locator-target');
    };
  }, [cancelRecovery, firstPageId, locatedTarget, targetMissing, view.pinned]);

  const chooseEdition = (value: string) => {
    const edition = Number(value);
    sendView({ kind: 'clear-message' });
    trackedAddress.cancel();
    void navigate({
      search: {
        ...(edition === data.rulebook.current_edition_number ? {} : { edition }),
        ...(view.locatorParam ? { loc: view.locatorParam } : {}),
      },
      resetScroll: false,
    });
  };
  const unpin = () => {
    sendView({ kind: 'unpin' });
    const active = view.activePageId ? pagesById[view.activePageId] : undefined;
    trackedAddress.cancel();
    replaceTrackedAnchor(active?.anchor);
  };
  const createSelectionLink = async () => {
    const result = locatorFromRulebookSelection(window.getSelection());
    if (!result.ok) {
      sendView({ kind: 'announce', message: result.message });
      return;
    }
    const parsed = { status: 'valid' as const, locator: result.locator };
    const resolution = published
      ? resolvePublishedLocator(published, parsed)
      : resolveRulebookTextLocator(renderBody!.contents, renderDocument!, parsed);
    if (resolution.status !== 'matched' && resolution.status !== 'stale') {
      sendView({ kind: 'announce', message: 'The selected text could not be tied to this Edition.' });
      return;
    }
    const url = buildRulebookTextShareUrl(window.location.href, result, resolution.anchorId);
    try {
      await navigator.clipboard.writeText(url);
      sendView({ kind: 'announce', message: 'Selected-text link copied.' });
    } catch {
      sendView({
        kind: 'announce',
        message: "The link could not be copied. Check this browser's clipboard permission.",
      });
    }
  };
  const locatorStatus = locatorResolution.status === 'stale' ? ('stale' as const) : parsedLocator.status;
  const historical = data.edition.edition_number !== data.rulebook.current_edition_number;
  const headerStats: StatsItem[] = [
    {
      key: 'published',
      icon: <CalendarPlus size={17} aria-hidden />,
      value: formatStableDate(data.edition.created_at),
      label: `Published ${formatStableDate(data.edition.created_at)}`,
    },
    {
      key: 'pages',
      icon: <FileText size={17} aria-hidden />,
      value: pageOrder.length,
      label: `${pageOrder.length} ${pageOrder.length === 1 ? 'Page' : 'Pages'}`,
    },
  ];

  return (
    <PageLayout>
      <PageLayout.Header size="compact">
        <PageIdentity
          title={data.rulebook.name}
          breadcrumb={
            <Breadcrumb to="/rulesets/$rulesetSlug" params={{ rulesetSlug: data.ruleset.slug }}>
              {data.ruleset.name}
            </Breadcrumb>
          }
          stats={headerStats}
        >
          <StatusBadge tone="neutral">Edition {data.edition.edition_number}</StatusBadge>
          {historical ? <StatusBadge tone="pending">Historical</StatusBadge> : null}
        </PageIdentity>
      </PageLayout.Header>
      <PageLayout.Toolbar>
        <Toolbar>
          <Toolbar.Left label="Navigation">
            {data.canEdit ? (
              <IconAction
                label="Edit Rulebook"
                emphasis="standard"
                intent="neutral"
                size="lg"
                icon={<Pencil size={17} aria-hidden />}
                renderRoot={(rootProps) => (
                  <Link {...rootProps} to="/rulesets/$rulesetSlug/rulebooks/$rulebookSlug/edit" params={params} />
                )}
              />
            ) : null}
          </Toolbar.Left>
          <Toolbar.Right label="Rulebook actions">
            {/* A menu behind a glyph rather than a worded select: the header already names the Edition on screen, so the toolbar only offers the change. */}
            <Menu position="bottom-end" shadow="md" withinPortal>
              <Menu.Target>
                <IconAction
                  label="Choose Edition"
                  emphasis="standard"
                  intent="neutral"
                  size="lg"
                  disabled={data.editions.length < 2}
                  icon={<History size={17} aria-hidden />}
                />
              </Menu.Target>
              <Menu.Dropdown>
                {data.editions.map((edition) => {
                  const selected = edition.edition_number === data.edition.edition_number;
                  return (
                    <Menu.Item
                      key={edition.edition_number}
                      /* Mantine pins every entry's role to `menuitem`, so the open Edition is marked as current rather than checked. */
                      aria-current={selected ? 'true' : undefined}
                      leftSection={
                        <Check size={15} aria-hidden style={{ visibility: selected ? undefined : 'hidden' }} />
                      }
                      onClick={() => chooseEdition(String(edition.edition_number))}
                    >
                      {editionLabel(edition)}
                    </Menu.Item>
                  );
                })}
              </Menu.Dropdown>
            </Menu>
            <EditionArtifactLink kind="html" artifact={data.edition.html} size="lg" />
            <EditionArtifactLink kind="pdf" artifact={data.edition.pdf} size="lg" />
            <IconAction
              label="Copy link to selected text"
              emphasis="standard"
              intent="neutral"
              size="lg"
              icon={<Link2 size={17} aria-hidden />}
              onClick={() => void createSelectionLink()}
            />
            {data.canDelete ? (
              <Toolbar.Cluster kind="discard">
                <HoldAction
                  label="Delete Rulebook"
                  pending={remove.isPending}
                  onConfirm={() =>
                    remove.mutate(
                      { rulebookId: data.rulebook._id },
                      {
                        onSuccess: () => {
                          void navigate({
                            to: '/rulesets/$rulesetSlug',
                            params: { rulesetSlug: params.rulesetSlug },
                          });
                        },
                      }
                    )
                  }
                />
              </Toolbar.Cluster>
            ) : null}
          </Toolbar.Right>
        </Toolbar>
      </PageLayout.Toolbar>
      <PageLayout.Content>
        <div className={styles.readerContent}>
          <VisuallyHidden role="status" aria-live="polite" aria-atomic="true">
            {view.selectionMessage ? <span key={view.announcementId}>{view.selectionMessage}</span> : null}
          </VisuallyHidden>
          <Stack gap="sm" className={styles.statuses}>
            <ReaderStatus locatorStatus={locatorStatus} targetMissing={targetMissing} />
            <ActionError subject="Rulebook" verb="delete" error={remove.error} />
            {view.selectionMessage ? (
              <Text size="sm" aria-hidden="true">
                {view.selectionMessage}
              </Text>
            ) : null}
          </Stack>
          <RelatedBooks data={data} />
          <div className={styles.readerGrid}>
            <Surface as="aside" padding="md" className={styles.contents}>
              <nav aria-label="Rulebook Pages">
                <Stack gap="sm">
                  <Group justify="space-between" wrap="nowrap">
                    <Text fw={700}>Pages</Text>
                    {view.pinned ? (
                      <IconAction
                        label="Unpin linked target"
                        tooltip="Let scrolling update the Page link"
                        emphasis="quiet"
                        intent="neutral"
                        icon={<PinOff size={16} aria-hidden />}
                        onClick={unpin}
                      />
                    ) : (
                      <StatusBadge icon={<Pin size={12} aria-hidden />}>Tracking</StatusBadge>
                    )}
                  </Group>
                  <ol className={styles.pageLinks}>
                    {pageOrder.flatMap((pageId, index) => {
                      const page = pagesById[pageId];
                      return page
                        ? [
                            <li key={page.id}>
                              <Link
                                from={Route.fullPath}
                                to="/rulesets/$rulesetSlug/rulebooks/$rulebookSlug"
                                params={params}
                                search={(previous) => previous}
                                hash={page.anchor}
                                resetScroll={false}
                                activeOptions={{ includeHash: true }}
                                aria-current={page.id === view.activePageId ? 'page' : undefined}
                                data-active={page.id === view.activePageId ? 'true' : undefined}
                                onClick={() => {
                                  meaningfulScroll.current = false;
                                  sendView({ kind: 'navigate-page', pageId: page.id });
                                  setHashAnchor(page.anchor);
                                }}
                              >
                                <span>{index + 1}</span>
                                {page.title}
                              </Link>
                            </li>,
                          ]
                        : [];
                    })}
                  </ol>
                </Stack>
              </nav>
              <TableReferences data={data} />
            </Surface>
            <FactionHeadingHints
              key={published?.href ?? data.edition.edition_number}
              root={readerRef}
              content={published ?? renderDocument}
            />
            <div ref={readerRef} className={styles.readerDocument} data-rulebook-reader-document>
              {published ? (
                <div data-published-rulebook={published.href}>
                  <style>{published.css}</style>
                  {/* Only publisher-generated artifacts parsed by parsePublishedRulebook reach this sink. */}
                  {/* nosemgrep: typescript.react.security.audit.react-dangerouslysetinnerhtml.react-dangerouslysetinnerhtml */}
                  <div data-rulebook-markup dangerouslySetInnerHTML={{ __html: published.markup }} />
                </div>
              ) : (
                <RulebookDocumentRenderer
                  document={renderDocument!}
                  as="section"
                  label={`${data.rulebook.name} contents`}
                />
              )}
            </div>
          </div>
        </div>
      </PageLayout.Content>
    </PageLayout>
  );
}
