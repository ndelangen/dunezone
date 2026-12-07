/* oxlint-disable-next-line no-restricted-imports -- Avatar.Group stacks the lobby's NameDiscs, and its "+N" overflow disc is a count, not a name. */
import { Avatar, Group, Select, Stack, Text, Tooltip } from '@mantine/core';
import type { playLobbyEntrySchema } from '@shared/play/directory';
import { phaseAt, STANDARD_PHASES, tableProgressFor } from '@shared/play/phases';
import { EmptyResults } from '@ui/block/EmptyResults';
import { PageTitle } from '@ui/block/PageTitle';
import { formatRelativeDate } from '@ui/content/dates';
import { NameDisc, nameDiscColor } from '@ui/content/NameDisc';
import { SeatedTable } from '@ui/content/SeatedTable';
import type { TableCentre, TableSeat } from '@ui/content/SeatedTable';
import { StatusBadge } from '@ui/content/StatusBadge';
import { CallToAction } from '@ui/control/CallToAction';
import { ControlBlock } from '@ui/control/ControlBlock';
import type { ControlBlockField } from '@ui/control/ControlBlock';
import { IconAction } from '@ui/control/IconAction';
import { LabeledAction } from '@ui/control/LabeledAction';
import { SearchRefine } from '@ui/control/SearchRefine';
import { FigureCaptionLayout } from '@ui/layout/FigureCaptionLayout';
import { TileGrid } from '@ui/list/TileGrid';
import { Card } from '@ui/surface/Card';
import { Toolbar } from '@ui/surface/Toolbar';
import { ArrowRight, Clock, GraduationCap, ListFilter, Plus, Trophy } from 'lucide-react';
import type { ReactNode } from 'react';
import type { z } from 'zod';

import { Token as FactionToken } from '@game/assets/faction/token/Token';

/*
 * The lobby page's body, for the Play lobby and for the tutorial chapter that teaches it: the games as tables, their search, and the ways on.
 * Every game is a table with its seats drawn round it (direction C of #1739), so a glance tells who sits where, which seats are free and how far the game has come.
 * Its header leads to the tutorial (Norbert, 2026-10-23), the one place that links there.
 */

/** A link the lobby leads on with, as a button's root. */
type RootLink = (rootProps: object) => ReactNode;

/** Where the lobby leads: creating a game, the tutorial, and each listed game by its address. */
export type PlayLobbyLinks = Readonly<{
  createLink: RootLink;
  /** Why creating a game is not open yet, when it is not; the create buttons show disabled and say why. */
  createDisabledReason?: string | undefined;
  tutorialLink: RootLink;
  gameLink: (address: string) => RootLink;
}>;

type LobbyEntry = z.infer<typeof playLobbyEntrySchema>;
type Player = LobbyEntry['players'][number];
/** Which games the lobby lists: those under way, the viewer's own, or the finished ones. */
export type LobbyView = 'ongoing' | 'yours' | 'finished';
/** The games the lobby lists, under way and past. */
export type LobbyGames = Readonly<{ ongoing: LobbyEntry[]; past: LobbyEntry[] }>;

const STAGE_WORDS: Record<LobbyEntry['stage'], string> = {
  drafting: 'Drafting',
  swapping: 'Swapping',
  setup: 'Setup',
  play: 'In play',
  finished: 'Finished',
  discarded: 'Discarded',
};

/* The turn tracker's ten sectors: the table's arc fills towards the last of them. */
const TURNS = 10;

const turnOf = (entry: LobbyEntry) =>
  entry.stage === 'play' && entry.phase !== null ? tableProgressFor(entry.phase).turn : null;

function resultWords(result: LobbyEntry['result']): string | null {
  switch (result?.kind) {
    case undefined:
      return null;
    case 'none':
      return 'No winner';
    case 'faction':
      return `${result.factions.join(', ')} won`;
    case 'alliance':
      return `${result.factions.join(' and ')} won together`;
  }
}

/** Where a game stands, in words: the phase in play, the result once finished, the stage and its free seats before. */
function whereWords(entry: LobbyEntry): string {
  if (entry.stage === 'play' && entry.phase !== null) {
    return `Turn ${turnOf(entry)} · ${phaseAt(entry.phase).label}`;
  }
  if (entry.stage === 'finished') {
    return resultWords(entry.result) ?? STAGE_WORDS.finished;
  }
  const open = entry.seatCount - entry.seatsFilled;
  return open > 0
    ? `${STAGE_WORDS[entry.stage]}, ${open} ${open === 1 ? 'seat' : 'seats'} open`
    : STAGE_WORDS[entry.stage];
}

function gamesFor(view: LobbyView, ongoing: LobbyEntry[], past: LobbyEntry[]): LobbyEntry[] {
  switch (view) {
    case 'ongoing':
      /* Your own games first; the directory already sorts by activity within each. */
      return [...ongoing.filter((entry) => entry.viewerSeated), ...ongoing.filter((entry) => !entry.viewerSeated)];
    case 'yours':
      return ongoing.filter((entry) => entry.viewerSeated);
    case 'finished':
      return past;
  }
}

function matches(entry: LobbyEntry, query: string): boolean {
  const needle = query.trim().toLowerCase();
  return (
    needle.length === 0 ||
    [entry.name, entry.rulesetName ?? '', ...entry.players.map((player) => player.displayName)].some((words) =>
      words.toLowerCase().includes(needle)
    )
  );
}

/*
 * Ring geometry, in the 100-unit box the table is drawn in.
 * Seats sit on the outer circle; a disc grows to the gap between neighbours and never past a comfortable size.
 */
function seatWords(player: Player, won: boolean): string {
  const who = player.viewer ? `${player.displayName} (you)` : player.displayName;
  const faction = player.faction ? player.faction.name : 'no faction yet';
  return `${who}, ${faction}${won ? ', a winner' : ''}`;
}

/* A dealt seat shows its faction token; hover reveals the player's portrait. */
function tableSeat(player: Player): TableSeat {
  const won = player.faction?.won ?? false;
  return {
    label: seatWords(player, won),
    fill: nameDiscColor(player.displayName),
    edge: player.faction?.color ?? null,
    image: player.avatarUrl ?? null,
    initial: player.displayName.trim().charAt(0).toUpperCase(),
    token: player.faction?.token ? (
      <FactionToken emblem={player.faction.token.emblem} background={player.faction.token.background} />
    ) : null,
    crowned: won,
    highlighted: player.viewer,
  };
}

function TableRing({ entry }: Readonly<{ entry: LobbyEntry }>) {
  const seats = Math.max(entry.seatCount, entry.players.length);
  const progress =
    entry.stage === 'play' && entry.phase !== null
      ? Math.min(1, (entry.phase + 1) / (TURNS * STANDARD_PHASES.length))
      : null;
  return (
    <SeatedTable
      label={`Seats at ${entry.name}, ${entry.seatsFilled} of ${entry.seatCount} taken`}
      seats={Array.from({ length: seats }, (_, index) => {
        const player = entry.players[index];
        return player ? tableSeat(player) : null;
      })}
      progress={progress}
      turns={TURNS}
      centre={ringCentre(entry)}
    />
  );
}

/* What sits in the middle of the table: the turn in play, the stage before play, a trophy once it is over. */
function ringCentre(entry: LobbyEntry): TableCentre {
  const turn = turnOf(entry);
  if (entry.stage === 'finished') {
    return entry.result?.kind === 'none' ? { word: STAGE_WORDS.finished } : { glyph: <Trophy aria-hidden /> };
  }
  if (turn !== null) {
    return { above: 'Turn', number: turn, below: turn <= TURNS ? `of ${TURNS}` : undefined };
  }
  return { word: STAGE_WORDS[entry.stage], below: `${entry.seatsFilled} of ${entry.seatCount}` };
}

/** A game still under way with a seat nobody holds. */
function hasFreeSeat(entry: LobbyEntry): boolean {
  return entry.stage !== 'finished' && entry.stage !== 'discarded' && entry.seatsFilled < entry.seatCount;
}

function cardBadge(entry: LobbyEntry): ReactNode {
  if (entry.viewerSeated) {
    return <StatusBadge tone="brand">{entry.stage === 'finished' ? 'You played' : 'Your seat'}</StatusBadge>;
  }
  if (hasFreeSeat(entry)) {
    return <StatusBadge tone="positive">Seats open</StatusBadge>;
  }
  return null;
}

/* A game as the lobby's grid shows it: its table as a ring, and where it stands, how full it is, when it last moved and the way in. */
/** One game in the lobby: its name and age over a ring of its seats, with where it stands and who is in it. */
function GameCard({ entry, gameLink }: { entry: LobbyEntry; gameLink: PlayLobbyLinks['gameLink'] }) {
  const badge = (
    <Stack gap="xs" align="flex-end">
      <Group gap="xs" wrap="nowrap">
        <Clock size={12} color="var(--mantine-color-dimmed)" aria-hidden />
        <Text size="xs" c="dimmed" style={{ whiteSpace: 'nowrap' }}>
          {formatRelativeDate(new Date(entry.lastActivityAt).toISOString())}
        </Text>
      </Group>
      {cardBadge(entry)}
    </Stack>
  );
  const caption = (
    <>
      {entry.rulesetName ? (
        <Text size="xs" c="dimmed">
          Ruleset: {entry.rulesetName}
        </Text>
      ) : null}
      <Text size="sm" fw={600} lh={1.35}>
        {whereWords(entry)}
      </Text>
      <Text size="xs" c="dimmed">
        {entry.seatsFilled} of {entry.seatCount} seated
      </Text>
      <Group justify="space-between" gap="xs" wrap="nowrap" pt="sm">
        <Avatar.Group spacing={10} aria-label={`Players at ${entry.name}`}>
          {entry.players.slice(0, 6).map((player) => (
            <Tooltip key={player.displayName} label={player.displayName} withArrow>
              <NameDisc src={player.avatarUrl} name={player.displayName} label={player.displayName} size={26} />
            </Tooltip>
          ))}
          {entry.players.length > 6 && (
            <Tooltip
              label={entry.players
                .slice(6)
                .map((player) => player.displayName)
                .join(', ')}
              withArrow
            >
              <Avatar size="sm" radius="xl">
                +{entry.players.length - 6}
              </Avatar>
            </Tooltip>
          )}
        </Avatar.Group>
        <LabeledAction
          renderRoot={gameLink(entry.slug ?? entry.gameId)}
          size="compact-sm"
          emphasis={entry.viewerSeated ? 'strong' : 'standard'}
          icon={<ArrowRight size={15} />}
          accessibleName={`Open ${entry.name}`}
        >
          Open
        </LabeledAction>
      </Group>
    </>
  );
  return (
    <Card title={entry.name} action={badge} padding="md">
      <FigureCaptionLayout>
        <FigureCaptionLayout.Figure>
          <TableRing entry={entry} />
        </FigureCaptionLayout.Figure>
        <FigureCaptionLayout.Caption>{caption}</FigureCaptionLayout.Caption>
      </FigureCaptionLayout>
    </Card>
  );
}

const EMPTY_WORDS: Record<LobbyView, string> = {
  ongoing: 'No game is under way.',
  yours: 'You hold no seat in a game under way.',
  finished: 'No game has finished yet.',
};

/* Open, without a frame: a frame is for something you pick, and an empty lobby has nothing to pick yet (Norbert, 2026-11-07). */
function EmptyView({ title, children }: Readonly<{ title: string; children: string }>) {
  return (
    <Stack py="xl">
      <EmptyResults title={title}>{children}</EmptyResults>
    </Stack>
  );
}

function LobbyToolbar({
  query,
  onQueryChange,
  view,
  onViewChange,
  counts,
  createLink,
  createDisabledReason,
}: Readonly<{
  query: string;
  onQueryChange: (query: string) => void;
  view: LobbyView;
  onViewChange: (view: LobbyView) => void;
  counts: Record<LobbyView, number>;
  createLink: RootLink;
  createDisabledReason: string | undefined;
}>) {
  const viewSelect = (label?: string, joined = false) => {
    const field = (fieldProps?: ControlBlockField) => (
      <Select
        {...fieldProps}
        variant={joined ? 'unstyled' : 'default'}
        value={view}
        data={[
          { value: 'ongoing', label: `Ongoing (${counts.ongoing})` },
          { value: 'yours', label: `Yours (${counts.yours})` },
          { value: 'finished', label: `Finished (${counts.finished})` },
        ]}
        allowDeselect={false}
        onChange={(value) => onViewChange((value as LobbyView | null) ?? 'ongoing')}
        aria-label="Show games"
        leftSection={<ListFilter size={15} aria-hidden />}
      />
    );
    return label ? <ControlBlock title={label} input={field} /> : field();
  };
  return (
    <Toolbar>
      <Toolbar.Center>
        <SearchRefine
          label="Lobby filters"
          search={{
            value: query,
            onChange: onQueryChange,
            onCommit: () => {},
            label: 'Search games',
            placeholder: 'Search games or players…',
          }}
          refine={{ label: 'Choose games', active: view === 'ongoing' ? 0 : 1, content: viewSelect('Show') }}
        >
          {viewSelect(undefined, true)}
        </SearchRefine>
      </Toolbar.Center>
      <Toolbar.Right label="Lobby actions">
        <IconAction
          label="Create a game"
          emphasis="strong"
          intent="positive"
          size="lg"
          renderRoot={createLink}
          disabledReason={createDisabledReason}
          icon={<Plus size={17} aria-hidden />}
        />
      </Toolbar.Right>
    </Toolbar>
  );
}

/** What the lobby's toolbar holds and its list reads: the search and which games it shows. */
export type LobbyFilter = Readonly<{
  query: string;
  setQuery: (query: string) => void;
  view: LobbyView;
  setView: (view: LobbyView) => void;
}>;

/** Whether the lobby has any game to list, so the page shows its toolbar. */
export function hasLobbyGames(games: LobbyGames | null): games is LobbyGames {
  return games !== null && games.ongoing.length + games.past.length > 0;
}

type CreateLinks = Pick<PlayLobbyLinks, 'createLink' | 'createDisabledReason'>;

/** The lobby's hero: its title, what it is for, and the ways in, to learn or to create a game. */
export function PlayLobbyHeader({
  createLink,
  createDisabledReason,
  tutorialLink,
}: Readonly<Pick<PlayLobbyLinks, 'createLink' | 'createDisabledReason' | 'tutorialLink'>>) {
  return (
    <Stack gap="md" miw={0} align="center" ta="center">
      <PageTitle title="Play Dune!" subtitle="Welcome to the lobby" />
      <Text size="lg" fw={500} maw="36rem">
        Take a seat, choose your faction, and fight for Arrakis.
      </Text>
      <Group gap="sm" justify="center">
        <LabeledAction icon={<GraduationCap size={17} />} renderRoot={tutorialLink}>
          Learn to play
        </LabeledAction>
        <CallToAction direction="start" renderRoot={createLink} disabledReason={createDisabledReason}>
          Create a game
        </CallToAction>
      </Group>
    </Stack>
  );
}

/** The lobby's toolbar over a list of games: the search, which games to show, and Create a game. */
export function PlayLobbyToolbar({
  games,
  filter,
  createLink,
  createDisabledReason,
}: Readonly<{ games: LobbyGames; filter: LobbyFilter } & CreateLinks>) {
  return (
    <LobbyToolbar
      query={filter.query}
      onQueryChange={filter.setQuery}
      view={filter.view}
      onViewChange={filter.setView}
      createLink={createLink}
      createDisabledReason={createDisabledReason}
      counts={{
        ongoing: games.ongoing.length,
        yours: games.ongoing.filter((entry) => entry.viewerSeated).length,
        finished: games.past.length,
      }}
    />
  );
}

/**
 * The lobby's games: every game under way and past that the filter lets through, or what to show while there are none to list yet.
 * The page frames it, with the header and toolbar above.
 */
export function PlayLobbyGames({
  games,
  waiting,
  filter,
  gameLink,
}: Readonly<{
  games: LobbyGames | null;
  waiting: ReactNode;
  filter: LobbyFilter;
  gameLink: PlayLobbyLinks['gameLink'];
}>) {
  return <LobbyContent ready={games} waiting={waiting} query={filter.query} view={filter.view} gameLink={gameLink} />;
}

function LobbyContent({
  ready,
  waiting,
  query,
  view,
  gameLink,
}: Readonly<{
  ready: LobbyGames | null;
  waiting: ReactNode;
  query: string;
  view: LobbyView;
  gameLink: PlayLobbyLinks['gameLink'];
}>) {
  if (!ready) {
    /* A line while there is nothing to list, never a box: an empty pane reads like a field waiting for input (Norbert, 2026-11-07). */
    return waiting;
  }
  if (ready.ongoing.length + ready.past.length === 0) {
    return <EmptyView title="No games yet">Create a game to set the first table.</EmptyView>;
  }
  const games = gamesFor(view, ready.ongoing, ready.past).filter((entry) => matches(entry, query));
  if (games.length === 0) {
    return query.trim() ? (
      <EmptyView title="No game matches">{`Nothing here matches “${query.trim()}”.`}</EmptyView>
    ) : (
      <EmptyView title="Nothing here">{EMPTY_WORDS[view]}</EmptyView>
    );
  }
  return (
    <TileGrid size="wide" aria-label="Games">
      {games.map((entry) => (
        <GameCard key={entry.gameId} entry={entry} gameLink={gameLink} />
      ))}
    </TileGrid>
  );
}

/** The games under way that still have a seat nobody holds, the viewer's own first, as the lobby orders them. */
export function gamesWithOpenSeats(games: LobbyGames): LobbyEntry[] {
  return gamesFor('ongoing', games.ongoing, games.past).filter(hasFreeSeat);
}

/**
 * Games with a seat to take, as the lobby's own tables, for a page that invites the reader to one.
 * `last` is one more tile after them, such as the way to a table of the reader's own.
 */
export function PlayLobbyOpenSeats({
  games,
  gameLink,
  last,
}: Readonly<{ games: readonly LobbyEntry[]; gameLink: PlayLobbyLinks['gameLink']; last?: ReactNode }>) {
  return (
    <TileGrid size="wide" aria-label="Games with open seats">
      {games.map((entry) => (
        <GameCard key={entry.gameId} entry={entry} gameLink={gameLink} />
      ))}
      {last}
    </TileGrid>
  );
}
