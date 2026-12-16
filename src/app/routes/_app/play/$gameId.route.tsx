import { useConvexAuth } from '@convex-dev/auth/react';
import { Stack } from '@mantine/core';
import type { PlayDiscordMenu } from '@shared/play/discord';
import { GUEST_PASS } from '@shared/play/seatPass';
import { ClientOnly, createFileRoute, Link, redirect } from '@tanstack/react-router';
import { PageState } from '@ui/block/PageState';
import { PageTitle } from '@ui/block/PageTitle';
import { LabeledAction } from '@ui/control/LabeledAction';
import { PageLayout } from '@ui/layout/PageLayout';
import { ArrowLeft, Orbit } from 'lucide-react';
import { lazy, Suspense, useContext, useEffect, useMemo, useReducer, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { SiDiscord } from 'react-icons/si';

import { holdSeatPassesFor, rememberSeatPass, useGameAccess } from '@db/play';
import type { useGameAccess as GameAccessHook } from '@db/play';
import { forgetStoredPlayTable } from '@db/playTables';
import { useAccountBanState } from '@db/profiles';
import type { GameRuntime } from '@db/tabletop/gameRuntime';
import { GameRuntimeContext } from '@db/tabletop/gameRuntime';
import { pageHead } from '@app/routes/pageTitle';
import { LoginGate } from '@app/widgets/page-message/LoginGate';
import { PageMessage } from '@app/widgets/page-message/PageMessage';
import { TableWait } from '@app/widgets/tabletop/TableWait';

import { GameLink } from '../../../play/table/GameLink';
import { loadHostedTable } from './hostedTableChunk';
import { SERVER_UNREACHABLE, useServerUnreachable } from './useServerUnreachable';

const HostedTable = lazy(loadHostedTable);

/*
 * The retired Demo and Hosted pages (#1296) lived at these addresses. Old links and bookmarks land in the
 * lobby rather than on a game page that asks to sign in for a game that never existed.
 */
const RETIRED_PAGES: ReadonlySet<string> = new Set(['demo', 'hosted']);

export const Route = createFileRoute('/_app/play/$gameId')({
  beforeLoad: ({ params }) => {
    if (RETIRED_PAGES.has(params.gameId)) {
      throw redirect({ to: '/play', replace: true });
    }
  },
  /* Starts the table bundle with the route, and on an intent preload, so the frame never waits for it after the directory answers. */
  loader: () => {
    void loadHostedTable();
  },
  head: () => pageHead('Game', { noindex: true }),
  component: GamePage,
});

/*
 * A game's one route: the current stage in a persistent frame, whatever the stage.
 * The frame is there from the first render, while the directory is still answering, and the table chunk
 * and the connection are reported as text inside it. Before the socket opens the page says only what the
 * directory allows: a game the viewer may not enter is not found, a pending game is preparing, an
 * expired one could not be prepared, and each of those is its own page.
 */
function storedGameReader(tables: GameRuntime['tables'], address: string) {
  let found: string | null | undefined;
  return () => {
    if (found === undefined) {
      found = tables?.findGame(address) ?? null;
    }
    return found;
  };
}

function GamePage() {
  const { isAuthenticated, isLoading } = useConvexAuth();
  /*
   * Anyone may watch, signed out too (Norbert, 2026-12-14).
   * Signing in or out opens the table afresh with only the passes of the new state.
   * The page then takes only an answer made for that state, so a seated view held from before a sign-out never reopens.
   */
  const signedIn = isLoading || isAuthenticated;
  holdSeatPassesFor(signedIn);
  return <GameAccessPage key={signedIn ? 'signed-in' : 'signed-out'} signedIn={signedIn} />;
}

/*
 * The directory's answer as this page may use it.
 * An answer from before the session token reached Convex is no refusal and no guest pass; nor is a signed-in answer kept from before a sign-out.
 * Both read as no answer yet, and the page waits for the one made for its own state.
 */
function answerFor(answer: GameAccess | undefined, signedIn: boolean, accountPending: boolean) {
  if (accountPending && answer?.status === 'sign_in_required') {
    return undefined;
  }
  if (answer?.status === 'ready' && (answer.pass === GUEST_PASS) === signedIn) {
    return undefined;
  }
  return answer;
}

function GameLoginGate() {
  return (
    <PageMessage size="compact" title="Game">
      <LoginGate action="open a game" />
    </PageMessage>
  );
}

function GameAccessPage({ signedIn }: Readonly<{ signedIn: boolean }>) {
  const { gameId: address } = Route.useParams();
  const navigate = Route.useNavigate();
  const runtime = useContext(GameRuntimeContext);
  /* The root keeps the page up while a signed-in reload settles account access, so a kept table stays behind the wait until it has,
     and an answer given before the session's token reached Convex is not read as a refusal. */
  const accountPending = useAccountBanState().pending;
  const { data: answer } = useGameAccess(address);
  const data = answerFor(answer, signedIn, accountPending);
  const authorized = data && 'gameId' in data ? data : null;
  const current = useKnownGame(address, authorized);
  const unreachable = useServerUnreachable(data === undefined);
  /* Finding the kept table parses it from storage, so it is read once per address, misses included, rather than on every render. */
  const readStored = useMemo(() => storedGameReader(runtime.tables, address), [runtime, address]);
  const stored = useSyncExternalStore(noSubscription, readStored, () => null);
  const refused = data !== undefined && data.status !== 'ready' && data.status !== 'preparing';
  /* The game's seat pass rides on the access answer and renews with it. */
  const seatPass = data?.status === 'ready' ? data.pass : null;
  const passGameId = data?.status === 'ready' ? data.gameId : null;
  useEffect(() => {
    if (passGameId) {
      rememberSeatPass(passGameId, seatPass);
    }
  }, [passGameId, seatPass]);
  useEffect(() => {
    const forget = (gameId: string) => {
      forgetStoredPlayTable(gameId);
      runtime.tables?.clear(gameId);
    };
    if (stored && (refused || (authorized && authorized.gameId !== stored))) {
      forget(stored);
    }
    if (refused && current) {
      forget(current.gameId);
    }
  }, [refused, stored, authorized, current, runtime]);
  useEffect(() => {
    if (!authorized) {
      return;
    }
    runtime.tables?.rememberAddress(authorized.gameId, authorized.slug);
    if (address === authorized.slug) {
      return;
    }
    void navigate({
      to: '/play/$gameId',
      params: { gameId: authorized.slug },
      search: true,
      hash: true,
      replace: true,
      resetScroll: false,
    });
  }, [authorized, address, navigate, runtime]);
  const exit = (
    <LabeledAction icon={<ArrowLeft size={16} />} renderRoot={(props) => <Link {...props} to="/play" />}>
      Lobby
    </LabeledAction>
  );
  switch (data?.status) {
    case undefined:
      /* A reloaded tab that kept this table shows it, locked, while the directory has not answered (#1746). */
      if (current?.status === 'ready' || (stored && !accountPending)) {
        return (
          <TablePage
            key={current?.gameId ?? stored!}
            game={current ?? { gameId: stored!, name: 'Game', slug: address.toLowerCase() }}
            exit={exit}
          />
        );
      }
      return (
        <TableFrame title="Game">
          <TableWait status={unreachable ? SERVER_UNREACHABLE : 'Loading the game...'}>
            {exit}
            {/* Marks, for the hosted verifier, a kept table held back until account access is known. */}
            {stored && accountPending ? <span hidden data-account-access="pending" /> : null}
          </TableWait>
        </TableFrame>
      );
    case 'sign_in_required':
      return <GameLoginGate />;
    case 'not_found':
      return (
        <UnavailableTable title="This game is not available" exit={exit}>
          There is no game you can open at this address.
        </UnavailableTable>
      );
    case 'preparing':
      return (
        /* The same dark frame the table loads in, so the create page's fade to black opens straight onto it. */
        <TableFrame title={data.name}>
          <TableWait status="Preparing the table">
            <ClientOnly>
              <GameLink address={data.slug} />
            </ClientOnly>
            {exit}
          </TableWait>
        </TableFrame>
      );
    case 'unavailable':
      return (
        <UnavailableTable title="This game could not be prepared" exit={exit}>
          {data.reason ?? 'The table was not ready in time. Create the game again from the lobby.'}
        </UnavailableTable>
      );
    case 'ready':
      return <TablePage key={data.gameId} game={data} exit={exit} />;
  }
}

function UnavailableTable({ title, children, exit }: Readonly<{ title: string; children: string; exit: ReactNode }>) {
  return (
    <TableFrame title="Game">
      <TableWait
        status={
          <Stack gap="lg" align="center">
            <Orbit size={64} strokeWidth={1} aria-hidden style={{ color: 'var(--color-muted)' }} />
            <PageState kind="absent" title={title}>
              {children}
            </PageState>
          </Stack>
        }
      >
        {exit}
      </TableWait>
    </TableFrame>
  );
}

const noSubscription = () => () => {};
type GameAccess = NonNullable<ReturnType<typeof GameAccessHook>['data']>;
type KnownGame = Pick<Extract<GameAccess, { gameId: string }>, 'gameId' | 'slug' | 'name' | 'status'> & {
  ruleset?: Extract<GameAccess, { status: 'ready' }>['ruleset'];
  voice?: PlayDiscordMenu | null;
};
type GamePageEvent = { type: 'resolved'; game: KnownGame };

/* The game the directory resolved, or the one it last resolved at this address while it has not answered again. */
function useKnownGame(address: string, authorized: Extract<GameAccess, { gameId: string }> | null) {
  const [known, remember] = useReducer((_previous: KnownGame | null, event: GamePageEvent) => event.game, null);
  if (
    authorized &&
    (known?.gameId !== authorized.gameId ||
      known.slug !== authorized.slug ||
      known.name !== authorized.name ||
      known.status !== authorized.status ||
      known.voice?.url !== ('voice' in authorized ? authorized.voice?.url : undefined))
  ) {
    remember({
      type: 'resolved',
      game: {
        gameId: authorized.gameId,
        slug: authorized.slug,
        name: authorized.name,
        status: authorized.status,
        ruleset: 'ruleset' in authorized ? authorized.ruleset : undefined,
        /* Kept so the voice button stays in the game menu while the directory reconnects. */
        voice: 'voice' in authorized ? authorized.voice : undefined,
      },
    });
  }
  return authorized ?? (known && address.toLowerCase() === known.slug ? known : null);
}

/* The dark full-screen frame a game's table loads in, under the game's name. */
function TableFrame({ title, children }: Readonly<{ title: string; children: ReactNode }>) {
  return (
    <PageLayout height="fullscreen">
      <PageLayout.Header size="compact">
        <PageTitle title={title} />
      </PageLayout.Header>
      <PageLayout.Content width="viewport">{children}</PageLayout.Content>
    </PageLayout>
  );
}

/* One element for a ready game and for a kept table, so the table a reload restored stays mounted when the directory answers. */
function TablePage({
  game,
  exit,
}: Readonly<{ game: Omit<KnownGame, 'status' | 'gameId'> & { gameId: string }; exit: ReactNode }>) {
  const loading = <TableWait status="Opening the table...">{exit}</TableWait>;
  return (
    <TableFrame title={game.name}>
      <ClientOnly fallback={loading}>
        <Suspense fallback={loading}>
          <HostedTable
            voice={game.voice ? <DiscordVoiceAction menu={game.voice} /> : undefined}
            discordNudgesAvailable={Boolean(game.voice)}
            key={game.gameId}
            gameId={game.gameId}
            exitControl={exit}
            identity={{ rulesetName: game.ruleset?.name ?? null, rulesetSlug: game.ruleset?.slug, address: game.slug }}
          />
        </Suspense>
      </ClientOnly>
    </TableFrame>
  );
}

function DiscordVoiceAction({ menu }: Readonly<{ menu: PlayDiscordMenu }>) {
  return (
    <LabeledAction
      icon={<SiDiscord size={16} aria-hidden />}
      provider="discord"
      emphasis="strong"
      href={menu.url}
      target="_blank"
      rel="noopener noreferrer"
    >
      Join voice chat
    </LabeledAction>
  );
}
