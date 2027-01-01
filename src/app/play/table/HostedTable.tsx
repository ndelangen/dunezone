/* oxlint-disable-next-line no-restricted-imports -- The reconnect pill on the dark table carries its own tooltip and colour. */
import { Anchor, Group, Loader, Stack, Text, Tooltip } from '@mantine/core';
import { signInReturnFrom } from '@shared/authDestination';
import { tableHandlingOpen } from '@shared/play/admission';
import { canLowerBid } from '@shared/play/bidding';
import { bugReportDiagnosticsSchema } from '@shared/play/bugReports';
import type { BugReportBrowser, BugReportEnvironment } from '@shared/play/bugReports';
import { snapshotFactionLabels } from '@shared/play/factionLabels';
import { factionTokenOf } from '@shared/play/factionToken';
import { lastTurnOf } from '@shared/play/lastTurn';
import { phaseAt, tableProgressFor } from '@shared/play/phases';
import { reviewRunning } from '@shared/play/review';
import { setupMapVisible } from '@shared/play/setup';
import { revealedSpiceBlows } from '@shared/play/spiceBlowPlacement';
import { stormSpinEventId } from '@shared/play/stormSpin';
import { DEFAULT_TABLE_SEAT_COUNT } from '@shared/play/tableSettings';
import { Link, useLocation } from '@tanstack/react-router';
import { FormError } from '@ui/block/FormError';
import { LoadError } from '@ui/block/LoadError';
import { Section } from '@ui/block/Section';
import { ImageFilesContext } from '@ui/content/imageFiles';
import { Pending } from '@ui/content/Pending';
import { TopicIcon } from '@ui/content/TopicIcon';
import { LabeledAction } from '@ui/control/LabeledAction';
import { useCooldown } from '@ui/control/useCooldown';
import { Dices } from 'lucide-react';
import {
  Suspense,
  lazy,
  useCallback,
  useContext,
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import type { ComponentProps, ReactNode } from 'react';

import { requestPlayAdmission, watchSeatPass } from '@db/play';
import { GameRuntimeContext } from '@db/tabletop/gameRuntime';
import { GameSubscription } from '@db/tabletop/GameSubscription';
import { CameraLookContext } from '@app/widgets/tabletop/cameraLook';
import type { CameraLook } from '@app/widgets/tabletop/cameraLook';
import { TableWait } from '@app/widgets/tabletop/TableWait';
import { riseRemaining } from '@app/widgets/voyage/voyage';

import { TableSession } from '../../db/tabletop/TableSession';
import type { TableProjection } from '../../db/tabletop/TableSession';
import { setMonitoringContext } from '../../monitoring/monitoring';
import { usePreloadedCardFaces } from '../../widgets/tabletop/cardFacePreload';
import { PredictionEmblemsContext } from '../../widgets/tabletop/prediction/predictionFace';
import { TabletopSessionProvider } from '../../widgets/tabletop/TabletopContext';
import { BattleModeToggle, BattleScene, RecalledBattleScene } from '../battle/BattleControls';
import { BattlePlanHint, BattlePlanOpenerContext } from '../battle/BattlePlanHint';
import { BidderScene, biddingPhase } from '../bidding/Bidder';
import { CompassEpochContext } from '../compass/compassEpoch';
import type { CompassTable } from '../compass/compassTable';
import { CompassTableContext } from '../compass/compassTable';
import { handFaces } from '../compass/handChanges';
import { FACTION_INFO } from '../compass/panels';
import { usePlayerPanels } from '../compass/playerPanels';
import { DraftingOverlay, DraftingPanel } from '../drafting/Drafting';
import { SwapScene } from '../drafting/SwapScene';
import { HandCountsScene } from '../hand/HandCounts';
import { TechTokenStrip } from '../hand/TechTokenStrip';
import { useAutoClearChatsAtNewTurn } from '../notices/autoClearChats';
import { useChatSounds } from '../notices/chatSounds';
import { useNoticeFeeds } from '../notices/noticeFeed';
import type { NoticeFeeds } from '../notices/noticeFeed';
import { useNoticeStart } from '../notices/noticeStart';
import { tableCalls } from '../notices/tableCalls';
import { useWhisperFeed } from '../notices/whisperFeed';
import { ConnectedAlliancesPanel, incomingAllianceOffers } from '../panels/alliances/useAlliancesPanel';
import { useBugReport } from '../panels/bugReport/BugReport';
import { ConnectedClearChat, ConnectedPlayerChat, OfflineConversations } from '../panels/chat/useConversationPanel';
import { ConnectedFactionInfoPanel } from '../panels/factionInfo/useFactionInfoPanel';
import { useFeedback } from '../panels/feedback/useFeedback';
import type { Feedback } from '../panels/feedback/useFeedback';
import { ConnectedHandPanel } from '../panels/hand/useHandPanel';
import { ConnectedSharedInventoryPanel } from '../panels/inventory/useSharedInventoryPanel';
import { ConnectedLogPanel } from '../panels/log/useLogPanel';
import { LOG_INFO, LOGS } from '../panels/logs/logs';
import type { LogKey } from '../panels/logs/logs';
import { ConnectedLogsPanel } from '../panels/logs/useLogsPanel';
import { battleHelp, LOG_GUIDANCE, phaseGuidance, PHASE_PREVIOUS, phaseHelp } from '../panels/panelGuidance';
import { PANEL_INFO } from '../panels/panelInfo';
import { ConnectedResultPanel, useDeclareChoice } from '../panels/result/useResultPanel';
import type { DeclareChoice } from '../panels/result/useResultPanel';
import type { TableRuleset } from '../panels/ruleset/useRulesetPanel';
import { ConnectedSeatsPanel, seatRequestsWaiting } from '../panels/seats/useSeatsPanel';
import { ConnectedSetupPanel, setupPanel } from '../panels/setup/useSetupPanel';
import { ConnectedSpiceReservePanel } from '../panels/spice/useSpiceReservePanel';
import { useTrackerSeat } from '../panels/treacheryTracker/useTrackerSeat';
import type { TrackerSeat } from '../panels/treacheryTracker/useTrackerSeat';
import { DetermineWinner } from '../results/GameResult';
import { useResultCelebration } from '../results/resultCelebration';
import { mentatRecall, recalledBattle } from '../review/MentatRecall';
import { TableReviewPanel } from '../review/TableReview';
import { AllianceCoinsScene } from '../seats/AllianceCoins';
import { AllianceStrip, showsAlliances } from '../seats/Alliances';
import { OwnFactionNotice } from '../seats/OwnFaction';
import { GameMenu, SeatsButton } from '../seats/SeatRequests';
import { BrowserDiagnostics } from './browserDiagnostics';
import { GameLink } from './GameLink';
import { GameTable } from './GameTable';
import type { TablePanel } from './GameTable';
import { OptionalChunkBoundary } from './OptionalChunkBoundary';
import { initialPanelFocus, nextPanelFocus } from './panelFocus';
import { collectReportEnvironment, useReportSettings } from './reportEnvironment';
import { SpiceBlowCards } from './SpiceBlowCards';
import { nextPhaseStep, PhaseTurns, stageStatus, stageToolbar } from './StageHeader';
import type { GameIdentity } from './StageHeader';
import { useStormSpinCooldown } from './stormSpinCooldown';
import { isGuest, isSpectator, offersActions, stageInPlay, viewerFaction } from './tableFactions';
import { ServerClockContext } from './useServerNow';
import { useTableImageFiles } from './useTableImageFiles';
import './dune-play.css';

/* Only a faction whose rules keep the Treachery tracker loads it, so the table's own bundle stays within its budget. */
const ConnectedTreacheryTrackerPanel = lazy(() =>
  import('../panels/treacheryTracker/TreacheryTrackerPanel').then((module) => ({
    default: module.ConnectedTreacheryTrackerPanel,
  }))
);
/* The tracker follows the table even while its panel is closed, from the same chunk. */
const TreacheryTrackerFollower = lazy(() =>
  import('../panels/treacheryTracker/TreacheryTrackerPanel').then((module) => ({
    default: module.TreacheryTrackerFollower,
  }))
);

/* The confetti flies only once a game is won, so its scene loads then rather than in the table's bundle. */
const loadFoilConfetti = () => import('../results/FoilConfetti');
const FoilConfetti = lazy(() => loadFoilConfetti().then((module) => ({ default: module.FoilConfetti })));

/*
 * The winning confetti, while it flies. Its code is fetched as soon as the table is up, so a win launches it at once, in step with
 * every other viewer; if it never loads, the boundary shows nothing.
 */
function TableConfetti({ celebration }: Readonly<{ celebration: ReturnType<typeof useResultCelebration> }>) {
  useEffect(() => {
    void loadFoilConfetti().catch(() => {
      /* The boundary below shows nothing then. */
    });
  }, []);
  return (
    celebration.mounted && (
      <OptionalChunkBoundary fallback={null}>
        <Suspense fallback={null}>
          <FoilConfetti launch={celebration.launch} />
        </Suspense>
      </OptionalChunkBoundary>
    )
  );
}

/* The keyboard map loads when its panel first opens, which keeps the table's own bundle within its budget. */
const ConnectedKeyboardShortcutsPanel = lazy(() =>
  import('../panels/shortcuts/useKeyboardShortcutsPanel').then((module) => ({
    default: module.ConnectedKeyboardShortcutsPanel,
  }))
);

/* The planner loads when a battle first needs it, which keeps the table's own bundle within its budget. */
/* The territory tints are a rare setting, so their panel loads when opened rather than in the table's bundle. */
const ConnectedTerritoryTintsPanel = lazy(() =>
  import('../panels/tints/useTerritoryTintsPanel').then((module) => ({ default: module.ConnectedTerritoryTintsPanel }))
);
/* The game length, the battle history and the spice transfers are opened now and then, so they load when opened as well. */
const ConnectedGameLengthPanel = lazy(() =>
  import('../panels/settings/useGameLengthPanel').then((module) => ({ default: module.ConnectedGameLengthPanel }))
);
const ConnectedBattleHistoryPanel = lazy(() =>
  import('../panels/battles/useBattleHistoryPanel').then((module) => ({ default: module.ConnectedBattleHistoryPanel }))
);
const ConnectedSpiceTransfersPanel = lazy(() =>
  import('../panels/transfers/useSpiceTransfersPanel').then((module) => ({
    default: module.ConnectedSpiceTransfersPanel,
  }))
);

/* The private side-table is opened now and then, by ← ← or a drag out of the hand, so it loads when opened as well. */
const ConnectedPrivateSideTablePanel = lazy(() =>
  import('../panels/sideTable/usePrivateSideTablePanel').then((module) => ({
    default: module.ConnectedPrivateSideTablePanel,
  }))
);

/* A panel whose code loads when it is opened: it says it is loading meanwhile, and asks for a reload if its code never arrives. */
function OnDemandPanel({ name, children }: Readonly<{ name: string; children: ReactNode }>) {
  return (
    <OptionalChunkBoundary
      fallback={<LoadError title={`${name} could not be loaded`}>Reload the page to try again.</LoadError>}
    >
      <Suspense fallback={<Pending>{`Loading ${name.toLowerCase()}`}</Pending>}>{children}</Suspense>
    </OptionalChunkBoundary>
  );
}

/* The Ruleset Panel is a reference a viewer opens now and then, so it loads when opened. */
const ConnectedRulesetPanel = lazy(() =>
  import('../panels/ruleset/useRulesetPanel').then((module) => ({ default: module.ConnectedRulesetPanel }))
);

/* Replay opens once a game is finished, or at a fixture table, so it loads when opened too. */
const ConnectedReplayPanel = lazy(() =>
  import('../panels/replay/useReplayPanel').then((module) => ({ default: module.ConnectedReplayPanel }))
);

const ConnectedBattlePlanPanel = lazy(() =>
  import('../panels/battlePlan/useBattlePlanPanel').then((module) => ({ default: module.ConnectedBattlePlanPanel }))
);

/* Feedback is written now and then, so its form loads when opened; the table keeps the draft (see useFeedback). */
const FeedbackPanel = lazy(() =>
  import('../panels/feedback/FeedbackPanel').then((module) => ({ default: module.FeedbackPanel }))
);

/* The Panel a report is written in, opened from the game menu or the compass search. */
const REPORT_BUG = 'report-bug';

/* The soft notices load with the table's first frame rather than in its bundle, which keeps that bundle within its budget. */
const TableSoftNotices = lazy(() =>
  import('../notices/SoftNotices').then((module) => ({ default: module.TableSoftNotices }))
);

/* The notices with their own loading and error boundaries, so the table renders without waiting for them and plays on if they never load. */
function TableNotices(props: ComponentProps<typeof TableSoftNotices>) {
  return (
    <OptionalChunkBoundary fallback={null}>
      <Suspense fallback={null}>
        <TableSoftNotices {...props} />
      </Suspense>
    </OptionalChunkBoundary>
  );
}

/*
 * The soft notices with the viewer's dealt faction at the top of their stack.
 * The notices start afresh with each notice start, while the faction notice keeps its state until a tutorial run starts over, so a Reset can tell the faction again.
 * The faction toast asks the notices' panel opener for Faction info on the viewer's seat.
 */
/* The notices hear the table's chat and pings through its feeds, and a notice about a spot on the table, such as a ping, has the camera look there. */
function PlayNotices({
  feeds,
  ...props
}: Omit<
  ComponentProps<typeof TableSoftNotices>,
  'subscribeMessages' | 'subscribePings' | 'subscribeReports' | 'onLookAt'
> & {
  openPanel: (key: string, seat?: string) => void;
  feeds: NoticeFeeds;
}) {
  const epoch = useContext(CompassEpochContext);
  return (
    <OwnFactionNotice key={epoch} inert={props.inert} onOpenFactionInfo={(seat) => props.openPanel(FACTION_INFO, seat)}>
      {(toast) => (
        <TableNotices
          key={props.start?.epoch}
          {...props}
          lead={toast}
          subscribeMessages={feeds.messages.subscribe}
          subscribePings={feeds.pings.subscribe}
          subscribeReports={feeds.reports.subscribe}
          onLookAt={feeds.cameraLook.lookAt}
        />
      )}
    </OwnFactionNotice>
  );
}

/* What the compass shows of the table beyond its panels (the players, the chats and its commands), and the camera look the notices ask to look somewhere. */
function TableContexts({
  compassTable,
  cameraLook,
  children,
}: Readonly<{ compassTable: CompassTable; cameraLook: CameraLook; children: ReactNode }>) {
  return (
    <CameraLookContext value={cameraLook}>
      <CompassTableContext value={compassTable}>{children}</CompassTableContext>
    </CameraLookContext>
  );
}

/* The viewer's own faction token on the table, for the compass's flip and pass commands; none without a seat or a token. */
function viewerToken(client: TableSession, table: TableProjection): CompassTable['token'] {
  const faction = viewerFaction(table);
  const token = faction ? factionTokenOf(table.state.pieces, faction) : undefined;
  if (!token || !table.canHandleTable) {
    return null;
  }
  return {
    faceUp: token.items[0]?.faceUp ?? true,
    flip: () => client.flipSelected(token.id),
    inBidding: biddingPhase(table),
  };
}

/* The bidder's raise, lowering and pass, while it points at the viewer in an open round; none otherwise. */
function viewerBidding(client: TableSession, table: TableProjection): CompassTable['bidding'] {
  const bidding = table.snapshot.bidding;
  const faction = table.snapshot.spiceReserve?.factionId ?? null;
  if (!bidding || bidding.stage !== 'open' || !biddingPhase(table) || !table.canInteract || bidding.turn !== faction) {
    return null;
  }
  const { round } = bidding;
  return {
    raise: () => void client.command({ kind: 'bid-raise', round }),
    lower: canLowerBid(bidding, faction) ? () => void client.command({ kind: 'bid-lower', round }) : null,
    pass: () => void client.command({ kind: 'bid-pass', round }),
  };
}

type ConnectionControlsProps = Readonly<{
  client: TableSession;
  table: TableProjection;
  error: string | null;
}>;

type TableControlProps = Pick<ConnectionControlsProps, 'client' | 'table'>;

/**
 * Where the game stands, with the last turn its wheel counts up to.
 * It takes the fields it reads rather than the snapshot, which is new on every update, so a caller keeps one progress while the phase stands and the table's trackers skip the updates that leave it alone.
 */
function gameProgress(phase: number, phases: TableProjection['snapshot']['phases'], lastTurn: number) {
  return { ...tableProgressFor(phase, phases), lastTurn };
}

/* Read field by field: the snapshot is a new object on most updates, while these stay the same until the phase moves. */
function useGameProgress(snapshot: TableProjection['snapshot']) {
  const { phase, phases, lastTurn } = snapshot;
  return useMemo(() => gameProgress(phase, phases, lastTurnOf({ lastTurn })), [phase, phases, lastTurn]);
}

function snapshotProgress(snapshot: TableProjection['snapshot']) {
  return gameProgress(snapshot.phase, snapshot.phases, lastTurnOf(snapshot));
}

/* A seat reads by the faction it carries; a seat with no faction yet, or a spectator, by what it is. */
function seatLabel(table: TableProjection): string {
  if (isSpectator(table)) {
    return 'Spectator';
  }
  const faction = viewerFaction(table);
  return (faction && snapshotFactionLabels(table.snapshot)[faction]) ?? table.viewer.viewerSeat;
}

function ConnectionControls({ client, table, error }: ConnectionControlsProps) {
  const seat = seatLabel(table);
  return (
    <Section hiddenHeading={Boolean(table.snapshot.stage)} eyebrow="Hosted fixture" title="Hosted connection">
      <Stack gap="sm">
        <Text
          size="sm"
          c="dimmed"
        >{`${table.viewer.displayName} · ${seat} · Saved revision ${table.liveRevision}`}</Text>
        {error && <FormError title="From the table">{error}</FormError>}
        <OnDemandPanel name="Replay">
          <ConnectedReplayPanel client={client} table={table} />
        </OnDemandPanel>
      </Stack>
    </Section>
  );
}

/* A battle the viewer's faction fights in opens the Battle panel once, when that faction takes its side. */
function battleFocus(table: TableProjection) {
  const battle = table.snapshot.battle;
  const own = viewerFaction(table);
  /* The same "in play" test that shows the Battle panel: a hosted game in play, or a table with no stage. */
  if (!stageInPlay(table.snapshot.stage) || !battle || !own || !battle.sides.some((side) => side?.factionId === own)) {
    return null;
  }
  return { key: 'battle', token: battle.id };
}

/*
 * The panel each phase is about, whose panel opens once as the phase begins.
 * Spice Blow opens the Phase panel for its button that places the spice of the face-up cards (#3047).
 * Phases played on the table alone (revival, movement) open nothing.
 */
const PHASE_PANELS: Partial<Record<string, string>> = {
  storm: 'phase',
  'spice-blow': 'phase',
  'choam-charity': 'spice',
  bidding: 'hand',
  battle: 'battle',
  'spice-collection': 'spice',
  'mentat-pause': 'phase',
};

/* A seat's own panels are not a spectator's, so only the battle, which they came to watch, opens for them. */
const SPECTATOR_PHASE_PANELS = new Set(['battle']);

/* The panel this phase opens for this viewer, or null when the phase opens nothing. */
function phasePanel(table: TableProjection, activePhaseId: string) {
  if (table.playback || table.snapshot.stage !== 'play') {
    return null;
  }
  const key = PHASE_PANELS[activePhaseId] ?? null;
  return isSpectator(table) && key && !SPECTATOR_PHASE_PANELS.has(key) ? null : key;
}

/* The panels follow the live table: each phase change, battle and end-of-game event opens its panel once (see panelFocus.ts). */
function usePanelFocus(table: TableProjection, progress: ReturnType<typeof gameProgress>) {
  const phase = `${table.snapshot.stage}:${progress.turn}:${progress.activePhaseId}`;
  const [state, setState] = useState(() => initialPanelFocus(phase, table.snapshot.stage === 'play'));
  const next = nextPanelFocus(state, {
    playback: Boolean(table.playback),
    phase,
    phaseTab: phasePanel(table, progress.activePhaseId),
    events: [resultFocus(table), battleFocus(table), stageFocus(table), ...tableCallFocus(table)],
  });
  if (next !== state) {
    setState(next);
  }
  return next.focus;
}

type PanelFocus = ReturnType<typeof usePanelFocus>;

/*
 * A panel the header asks for, such as Mentat recall from its vote, opens in the centre like the compass opens it.
 * The table's next event focus, or a fresh start of the controls, takes over again.
 */
/* A notice opens its panel on the newest page: a spice toast shows the transfer it is about, not an earlier page read before. */
function useNoticePanelOpener(client: TableSession, openPanel: (key: string, seat?: string) => void) {
  return useCallback(
    (key: string, seat?: string) => {
      /* The spice notice's panel is a log now: the Logs Panel opens at the transfers. */
      if (key === PANEL_INFO.transfers.key) {
        client.readSpiceHistory();
        openPanel(LOGS, key);
        return;
      }
      openPanel(key, seat);
    },
    [client, openPanel]
  );
}

function useAskedPanel(focus: PanelFocus) {
  /* The tutorial's Reset starts the controls afresh, so a panel asked for before it must not open itself on the next run. */
  const epoch = useContext(CompassEpochContext);
  const [asked, setAsked] = useState<{ key: string; token: string; placement: 'centre'; seat?: string } | null>(null);
  const [followed, setFollowed] = useState({ token: focus?.token, epoch });
  if (focus?.token !== followed.token || epoch !== followed.epoch) {
    setFollowed({ token: focus?.token, epoch });
    setAsked(null);
  }
  const open = useCallback(
    (key: string, seat?: string) =>
      setAsked({ key, token: `asked:${crypto.randomUUID()}`, placement: 'centre', ...(seat ? { seat } : {}) }),
    []
  );
  return [asked ?? focus, open] as const;
}

/*
 * A seated player's own stage opens once, as they take their seat or load the table mid-stage: the draft while drafting,
 * the setup steps (traitors, predictions) while setting up. A spectator has no panel for either.
 */
function stageFocus(table: TableProjection) {
  const { stage } = table.snapshot;
  if (isSpectator(table)) {
    return null;
  }
  if (stage === 'drafting') {
    return { key: 'stage', token: 'stage:drafting' };
  }
  return stage === 'setup' ? { key: 'setup', token: 'stage:setup' } : null;
}

/*
 * A spectator asking for a seat opens Seats & spectators once for every player (Norbert, 2026-11-05), and so does a vote to remove a player (#3053).
 * Each request waiting on the player, and each vote, is its own event, so one withdrawn, approved or decided never makes an older one look new.
 * Like a battle, one already standing when the table loads opens it too, as does a request whose seat opens again.
 * Closing the Panel leaves it closed: the same request or vote never opens it twice.
 * Spectators, a past table and a finished game answer neither, so it opens for none of them.
 */
function tableCallFocus(table: TableProjection) {
  return tableCalls(table).map((call) => ({ key: PANEL_INFO.seats.key, token: call.key }));
}

/* The end of the game opens the Result panel once for everyone: when someone starts determining the winner, and when it is declared. */
function resultFocus(table: TableProjection) {
  const { ending, result, stage } = table.snapshot;
  if (table.playback) {
    return null;
  }
  if (stage === 'play' && ending) {
    return { key: 'result', token: `ending-${ending.startedAt}` };
  }
  return stage === 'finished' && result ? { key: 'result', token: `result-${result.declaredAt}` } : null;
}

/*
 * The line the Phase panel shows under its hidden heading, so it never docks blank in a phase without a button of its own.
 * Only a viewer who can act reads the phase's instructions; anyone else is told where the table stands, not given orders.
 */
/*
 * The Phase section's (?). Before the game starts it explains the phases.
 * Once the line below carries the instructions, it keeps only what Previous does.
 * A viewer who cannot act has neither the instructions nor Previous, so it shows none.
 */
function phaseSectionHelp(table: TableProjection, staged: boolean): string | undefined {
  if (!staged) {
    return phaseHelp(table);
  }
  return table.snapshot.stage !== 'finished' && offersActions(table) ? PHASE_PREVIOUS : undefined;
}

function phaseLine(table: TableProjection, phase: ReturnType<typeof phaseAt>) {
  const { stage } = table.snapshot;
  if (table.playback) {
    return `Playback is at ${phase.label}.`;
  }
  if (stage === 'finished') {
    return `The game ended in ${phase.label}.`;
  }
  if (!offersActions(table)) {
    return `The table is in ${phase.label}.`;
  }
  return phase.instructions.trim() || `Nothing to do here in ${phase.label}.`;
}

function PhaseControls({ table }: Pick<ConnectionControlsProps, 'table'>) {
  const phase = phaseAt(table.snapshot.phase, table.snapshot.phases);
  const staged = Boolean(table.snapshot.stage);
  return (
    <Section
      hiddenHeading={staged}
      eyebrow={table.playback ? 'Playback phase' : 'Shared phase'}
      title={phase.label}
      help={phaseSectionHelp(table, staged)}
    >
      {staged ? (
        /* Faction authors write instructions over several lines, as the editor's preview keeps them. */
        /* A status region, so a pinned panel announces the next phase's line when the phase moves on. */
        <Text size="sm" role="status" style={{ whiteSpace: 'pre-wrap' }}>
          {phaseLine(table, phase)}
        </Text>
      ) : (
        <Text size="sm">{PHASE_PREVIOUS}</Text>
      )}
    </Section>
  );
}

/* A lost connection keeps the last table read-only, with recovery stated above it and explained on hover. */
function ConnectionStatus({ table }: Readonly<{ table: TableProjection }>) {
  if (!table.reconnecting) {
    return null;
  }
  const detail = 'The table shows its last saved state. Actions are paused until it is back.';
  return (
    <Tooltip label={detail} withinPortal>
      <Group gap={6} wrap="nowrap" role="status" aria-label={`Reconnecting. ${detail}`}>
        <Loader size="xs" color="gray.2" />
        <Text size="sm" fw={700} aria-hidden>
          Reconnecting
        </Text>
      </Group>
    </Tooltip>
  );
}

/* A panel's controls beneath the table's refusal of the last command they sent, when there is one. */
function withTableError(error: string | null, controls: ReactNode) {
  return (
    <>
      {error && <FormError title="From the table">{error}</FormError>}
      {controls}
    </>
  );
}

/* Seats & spectators, for every viewer of a game that has a stage, until it is discarded. */
function seatsPanel({ client, table, error }: ConnectionControlsProps) {
  const stage = table.snapshot.stage;
  if (!stage || stage === 'discarded') {
    return [];
  }
  return [
    { ...PANEL_INFO.seats, content: withTableError(error, <ConnectedSeatsPanel client={client} table={table} />) },
  ];
}

/* The Alliances panel, only while the game is in play. */
function alliancesPanel({ client, table, error }: ConnectionControlsProps) {
  if (!showsAlliances(table.snapshot.stage)) {
    return [];
  }
  return [
    {
      ...PANEL_INFO.alliances,
      content: withTableError(error, <ConnectedAlliancesPanel client={client} table={table} />),
    },
  ];
}

/* The Hand and Hidden zone panels, for a seat that holds a hand. */
function handPanels({ client, table }: TableControlProps) {
  const hand = table.snapshot.hand;
  if (!hand) {
    return [];
  }
  return [
    {
      ...PANEL_INFO.hand,
      content: (
        <Stack gap="xs">
          <BattlePlanHint />
          <ConnectedHandPanel client={client} table={table} hand={hand} />
        </Stack>
      ),
    },
    {
      ...PANEL_INFO.sideTable,
      content: (
        <OnDemandPanel name="Private side-table">
          <ConnectedPrivateSideTablePanel client={client} table={table} hand={hand} />
        </OnDemandPanel>
      ),
    },
  ];
}

/** The Result panel, while a declared result or an ending game asks the table to settle it. */
function resultPanels({ client, table, error, declare }: Omit<ControlPanelsProps, 'tracker' | 'ruleset'>) {
  return resultFocus(table)
    ? [
        {
          ...PANEL_INFO.result,
          content: withTableError(error, <ConnectedResultPanel client={client} table={table} declare={declare} />),
        },
      ]
    : [];
}

/** The private destinations are only installed for a viewer with a hand; the Treachery tracker only for a faction whose rules allow it. */
function yoursGroup({
  client,
  table,
  tracker,
}: TableControlProps & Readonly<{ tracker: TrackerSeat | null }>): TablePanel {
  return {
    key: 'yours',
    label: 'Yours',
    topic: 'hand',
    description: 'Your private pieces and spice reserve.',
    content: null,
    panels: [
      ...handPanels({ client, table }),
      ...(table.snapshot.spiceReserve
        ? [{ ...PANEL_INFO.spice, content: <ConnectedSpiceReservePanel client={client} table={table} /> }]
        : []),
      ...(tracker
        ? [
            {
              ...PANEL_INFO.treacheryTracker,
              content: (
                <Suspense fallback={<Loader size="sm" />}>
                  <ConnectedTreacheryTrackerPanel client={client} table={table} tracker={tracker} />
                </Suspense>
              ),
            },
          ]
        : []),
    ],
  };
}

/*
 * The hints point to the Battle plan panel only for a player who has taken a side in the battle on the table (Norbert, 2026-11-17),
 * and only while plans are still being made.
 */
function battlePlanCanOpen(table: TableProjection) {
  return offersActions(table) && battleFocus(table) !== null && table.snapshot.battle?.stage === 'preparing';
}

/** GameTable supplies the stage and phase controls beside these game actions. */
function gameGroup({ client, table, error, declare }: ControlPanelsProps, inPlay: boolean): TablePanel {
  const { setup, stage, battle } = table.snapshot;
  const activePhaseId = snapshotProgress(table.snapshot).activePhaseId;
  return {
    key: 'game',
    label: 'Game',
    topic: 'game',
    description: 'The current stage, battles and alliances.',
    content: null,
    panels: [
      ...(setup && stage === 'setup'
        ? [
            {
              ...setupPanel(setup),
              content: withTableError(error, <ConnectedSetupPanel client={client} table={table} />),
            },
          ]
        : []),
      ...(inPlay && (battle || activePhaseId === 'battle')
        ? [
            {
              ...PANEL_INFO.battlePlan,
              help: battleHelp(table),
              content: withTableError(
                error,
                <Suspense fallback={<Loader size="sm" />}>
                  <ConnectedBattlePlanPanel client={client} table={table} />
                </Suspense>
              ),
              /* The plan fills its panel under the wheel, whose cards peek over the panel's top edge. */
              ...(battle && table.snapshot.battlePlan && table.snapshot.spiceReserve
                ? { fill: true, peek: true, actions: <BattleModeToggle client={client} table={table} /> }
                : {}),
            },
          ]
        : []),
      ...resultPanels({ client, table, error, declare }),
      ...alliancesPanel({ client, table, error }),
      ...seatsPanel({ client, table, error }),
    ],
  };
}

/* The ruleset the game was created from, where its admission named one. */
function tableRuleset({ rulesetName, rulesetSlug }: GameIdentity): TableRuleset | null {
  return rulesetSlug ? { name: rulesetName ?? rulesetSlug, slug: rulesetSlug } : null;
}

/** The game box persists after play; settings remain available only while playing. */
function tableGroup({
  client,
  table,
  error,
  ruleset,
}: ConnectionControlsProps & Pick<ControlPanelsProps, 'ruleset'>): TablePanel {
  return {
    key: 'table',
    label: 'Table',
    topic: 'board',
    description: 'Shared pieces and table settings.',
    content: null,
    panels: [
      { ...PANEL_INFO.inventory, content: <ConnectedSharedInventoryPanel client={client} table={table} /> },
      ...(tableHandlingOpen(table.snapshot.stage)
        ? [
            {
              ...PANEL_INFO.tints,
              content: withTableError(
                error,
                <OnDemandPanel name="Territory tints">
                  <ConnectedTerritoryTintsPanel client={client} table={table} />
                </OnDemandPanel>
              ),
            },
          ]
        : []),
      ...(table.snapshot.stage === 'play'
        ? [
            {
              ...PANEL_INFO.settings,
              content: withTableError(
                error,
                <OnDemandPanel name="Game length">
                  <ConnectedGameLengthPanel client={client} table={table} />
                </OnDemandPanel>
              ),
            },
          ]
        : []),
      /* Every viewer, seated or watching, can read how the game plays, during setup, in play and once it is finished. */
      {
        ...PANEL_INFO.ruleset,
        content: (
          <OnDemandPanel name="Ruleset">
            <ConnectedRulesetPanel client={client} table={table} ruleset={ruleset} />
          </OnDemandPanel>
        ),
      },
    ],
  };
}

/**
 * How the table looks back.
 * Players may not look back alone, so a game offers a review the table agrees to instead, and once it is finished the table still looks back together, without a vote.
 */
function lookBackPanels({ client, table, error }: ConnectionControlsProps): TablePanel[] {
  const review = table.review;
  const recall = review
    ? [
        {
          ...(review.finished ? PANEL_INFO.finishedReview : PANEL_INFO.review),
          content: <TableReviewPanel client={client} table={table} error={error} />,
        },
      ]
    : [];
  return replaysAlone(table)
    ? [
        ...recall,
        {
          ...PANEL_INFO.replay,
          content: (
            <>
              {error && !table.playback && <FormError title="From the table">{error}</FormError>}
              <OnDemandPanel name="Replay">
                <ConnectedReplayPanel client={client} table={table} />
              </OnDemandPanel>
            </>
          ),
        },
      ]
    : recall;
}

/**
 * Observers of a finished game, who cannot start a recall, and fixture tables replay alone, unless a recall is showing;
 * a replay already open keeps its tab.
 */
function replaysAlone(table: TableProjection): boolean {
  if (reviewRunning(table.review?.current) || table.review?.seat) {
    return false;
  }
  const { stage } = table.snapshot;
  return stage === 'finished' || stage === undefined || Boolean(table.playback) || table.historyPending;
}

/* What each log shows, by the key it is opened at. */
function logContent(key: LogKey, { client, table }: Pick<ConnectionControlsProps, 'client' | 'table'>) {
  switch (key) {
    case 'game-log':
      return <ConnectedLogPanel client={client} table={table} tab="game" />;
    case 'audit':
      return <ConnectedLogPanel client={client} table={table} tab="audit" />;
    case 'battles':
      return (
        <OnDemandPanel name="Battles">
          <ConnectedBattleHistoryPanel table={table} />
        </OnDemandPanel>
      );
    case 'transfers':
      return (
        <OnDemandPanel name="Spice transfers">
          <ConnectedSpiceTransfersPanel client={client} table={table} />
        </OnDemandPanel>
      );
  }
  throw new Error('Unreachable');
}

/* A table with no pieces yet (trading, drafting) has fought no battle and moved no spice, so it keeps the two written logs alone. */
const WRITTEN_LOGS: ReadonlySet<LogKey> = new Set(['game-log', 'audit']);

/** The Logs Panel: every public record of the table, one at a time from its select, opened at any one of them. */
function logsPanel(props: Pick<ConnectionControlsProps, 'client' | 'table'>, hasInventory: boolean): TablePanel {
  const kept = LOG_INFO.filter((log) => hasInventory || WRITTEN_LOGS.has(log.key));
  return {
    ...PANEL_INFO.logs,
    targets: kept.map(({ key, label }) => ({ key, label })),
    content: (
      <ConnectedLogsPanel
        logs={kept.map((log) => ({
          key: log.key,
          label: log.label,
          topic: log.topic,
          content: logContent(log.key, props),
        }))}
      />
    ),
  };
}

/** Public records and replay stay together as the game changes phase or finishes. */
function historyGroup({ client, table, error }: ConnectionControlsProps, hasInventory: boolean): TablePanel {
  return {
    key: 'history',
    label: 'History',
    topic: 'log',
    ...LOG_GUIDANCE,
    content: null,
    panels: [logsPanel({ client, table }, hasInventory), ...lookBackPanels({ client, table, error })],
  };
}

/** The left rail keeps personal resources first and omits groups with no stage content. */
type ControlPanelsProps = ConnectionControlsProps &
  Readonly<{ declare: DeclareChoice; tracker: TrackerSeat | null; ruleset: TableRuleset | null }>;

function controlPanels(
  props: ControlPanelsProps &
    Readonly<{
      report: { enabled: boolean; content: ReactNode };
      feedback: { draft: Feedback; reportBug: (() => void) | undefined };
    }>
): TablePanel[] {
  const { stage, hand } = props.table.snapshot;
  const inPlay = stageInPlay(stage);
  const hasInventory = inPlay || stage === 'finished' || stage === 'setup';
  return [
    ...(hasInventory && hand ? [yoursGroup(props)] : []),
    gameGroup(props, inPlay),
    ...(hasInventory ? [tableGroup(props)] : []),
    ...(stage ? [historyGroup(props, hasInventory)] : []),
    ...(props.report.enabled
      ? [
          {
            key: REPORT_BUG,
            label: 'Report a bug',
            topic: 'battleUnknown' as const,
            description: 'Describe a problem and share the full game state and browser logs.',
            content: props.report.content,
          },
        ]
      : []),
    ...(props.feedback.reportBug
      ? [
          {
            ...PANEL_INFO.feedback,
            content: (
              <OnDemandPanel name="Feedback">
                <FeedbackPanel feedback={props.feedback.draft} onReportBug={props.feedback.reportBug} />
              </OnDemandPanel>
            ),
          },
        ]
      : []),
    /* Every viewer, seated or watching, can look up the keys. */
    {
      ...PANEL_INFO.shortcuts,
      content: (
        <Suspense fallback={<Loader size="sm" />}>
          <ConnectedKeyboardShortcutsPanel />
        </Suspense>
      ),
    },
  ];
}

/* The pieces the stage stands on the board: the trade and setup scenes before play, then the battle, bidder, hands and coins. */
function stageScene({
  client,
  table,
  bidderFaded,
  onMarkerTerritory,
}: TableControlProps & Readonly<{ bidderFaded: boolean; onMarkerTerritory: (territoryId: string | null) => void }>) {
  if (reviewRunning(table.review?.current)) {
    const settled = recalledBattle(table);
    return settled ? <RecalledBattleScene client={client} table={table} result={settled} /> : null;
  }
  const stage = table.snapshot.stage;
  if (stage === 'swapping' || stage === 'setup') {
    return (
      <>
        <SwapScene snapshot={table.snapshot} />
        {stage === 'setup' && <BattleScene client={client} table={table} onMarkerTerritory={onMarkerTerritory} />}
      </>
    );
  }
  return (
    <>
      <BattleScene client={client} table={table} onMarkerTerritory={onMarkerTerritory} />
      {stage !== 'finished' && (
        <BidderScene client={client} table={table} turn={viewerBidding(client, table)} faded={bidderFaded} />
      )}
      {stageInPlay(stage) && <HandCountsScene table={table} />}
      <AllianceCoinsScene table={table} />
    </>
  );
}

/** Turn 1 Storm's random placement: every viewer's marker spins to the drawn sector, and the action waits out the spin (#3049). */
function RandomStormAction({
  client,
  table,
  cooldown: [cooling, startCooldown],
}: TableControlProps & Readonly<{ cooldown: StormSpinCooldown }>) {
  return (
    <LabeledAction
      icon={<Dices size={16} />}
      disabledReason={
        table.canInteract
          ? cooling
            ? 'The storm is still settling from the last random placement.'
            : undefined
          : 'The table is unavailable.'
      }
      onClick={() => {
        startCooldown();
        client.command({ kind: 'storm-random' });
      }}
    >
      Place storm randomly
    </LabeledAction>
  );
}

/* How long the Spice Blow button rests after a press, so a second press does not place the same cards' spice twice by accident. */
const SPICE_BLOW_COOLDOWN_MS = 3000;

/* Why the Spice Blow button cannot run right now, or undefined when it can. */
function spiceBlowBlocked(table: TableProjection, cooling: boolean) {
  if (cooling) {
    return 'Just placed, wait a moment.';
  }
  if (!table.canInteract || !table.spiceBlowControls) {
    return 'The table is unavailable.';
  }
  return spiceBlowCommand(table) ? undefined : 'Turn a spice card face up first.';
}

/*
 * Spice Blow's own action: every face-up spice card places its spice, as the compass's Spice blow command does.
 * The open cards are listed above it, so the players see what the press will place before they press.
 */
function SpiceBlowAction({
  table,
  cooldown,
  onOpenGameBox,
}: Readonly<{ table: TableProjection; cooldown: SpiceBlowCooldown; onOpenGameBox: () => void }>) {
  return (
    <>
      <SpiceBlowCards table={table} onOpenGameBox={onOpenGameBox} />
      <LabeledAction
        icon={<TopicIcon topic="spiceBlow" size={16} />}
        disabledReason={spiceBlowBlocked(table, cooldown.cooling)}
        cooldown={cooldown.drain}
        onClick={() => {
          spiceBlowCommand(table)?.();
          cooldown.start();
        }}
      >
        Spawn spice of open cards
      </LabeledAction>
    </>
  );
}

type SpiceBlowCooldown = ReturnType<typeof useCooldown>;
type StormSpinCooldown = ReturnType<typeof useStormSpinCooldown>;

/* A finished game keeps its panels and playback; only the phase controls stop. */
function phaseTabControls({
  client,
  table,
  error,
  progress,
  spiceBlowCooldown,
  stormSpinCooldown,
  onOpenGameBox,
}: ConnectionControlsProps &
  Readonly<{
    progress: ReturnType<typeof gameProgress>;
    spiceBlowCooldown: SpiceBlowCooldown;
    stormSpinCooldown: StormSpinCooldown;
    onOpenGameBox: () => void;
  }>) {
  const stage = table.snapshot.stage;
  if (!stageInPlay(stage) && stage !== 'finished') {
    return undefined;
  }
  return (
    <>
      <PhaseControls table={table} />
      {stage === 'play' &&
        offersActions(table) &&
        table.snapshot.setup &&
        progress.turn === 1 &&
        progress.activePhaseId === 'storm' && (
          <RandomStormAction client={client} table={table} cooldown={stormSpinCooldown} />
        )}
      {stage === 'play' && offersActions(table) && progress.activePhaseId === 'spice-blow' && (
        <SpiceBlowAction table={table} cooldown={spiceBlowCooldown} onOpenGameBox={onOpenGameBox} />
      )}
      {stage === 'play' || stage === 'finished' ? (
        <>
          <DetermineWinner client={client} table={table} />
          {error && <FormError title="From the table">{error}</FormError>}
        </>
      ) : (
        <ConnectionControls client={client} table={table} error={error} />
      )}
    </>
  );
}

/* The Spice blow command, while the viewer can act and a face-up spice card lies on the table, not during a look back or recall. */
function spiceBlowCommand(table: TableProjection): (() => void) | null {
  const controls = table.spiceBlowControls;
  return controls && revealedSpiceBlows(table.state.pieces).length ? () => controls.placeAll() : null;
}

function nudgeControls(
  client: TableSession,
  table: TableProjection,
  players: CompassTable['players'],
  available: boolean
): CompassTable['nudge'] {
  if (!available || !client.canNudge) {
    return null;
  }
  const occupied = new Set(table.snapshot.controls?.players.map((player) => player.seat));
  return {
    targets: players.filter((player) => !player.own && occupied.has(player.seat)),
    send: (seat) => client.nudge(seat),
  };
}

/* A table the server has confirmed and is showing as it is now: not a past table, a recall, or a saved table still reconnecting. */
function showsLiveTable(table: TableProjection, recalling: boolean) {
  return !table.playback && !table.historyPending && !table.reconnecting && !recalling;
}

/* The stages in which factions are dealt and set up: Trading and Setup. */
const DEALING_STAGES: ReadonlySet<string> = new Set(['swapping', 'setup']);

/* The viewer's own faction while the live table deals and sets up factions; anything else is not news. */
function dealtFaction(table: TableProjection, recalling: boolean) {
  const { stage, roster } = table.snapshot;
  const dealing = showsLiveTable(table, recalling) && DEALING_STAGES.has(stage ?? '');
  if (!dealing) {
    return null;
  }
  return roster?.seats.find((seat) => seat.id === table.viewer.viewerSeat)?.faction?.id ?? null;
}

/* The viewer's hand for the Panel dock's count of its changes; a past table's hand is not the viewer's hand now, so it is no change to count. */
function liveHand(table: TableProjection, recalling: boolean) {
  const { hand } = table.snapshot;
  return hand && showsLiveTable(table, recalling) ? handFaces(hand) : undefined;
}

function useHostedControls(
  client: TableSession,
  table: TableProjection,
  error: string | null,
  discordNudgesAvailable: boolean
) {
  useAutoClearChatsAtNewTurn(client, table);
  const recall = mentatRecall(client, table);
  const normal = recall ? (client.getLastLiveTable() ?? table) : table;
  const players = usePlayerPanels(client, table);
  const whispers = useWhisperFeed(client, table);
  const compassTable: CompassTable = {
    ...players,
    recall,
    nudge: nudgeControls(client, table, players.players, discordNudgesAvailable),
    chat: (seat) => <ConnectedPlayerChat client={client} table={table} seat={seat} />,
    clearChat: (seat) => <ConnectedClearChat client={client} table={table} seat={seat} />,
    factionInfo: (seat) => <ConnectedFactionInfoPanel client={client} table={table} seat={seat} error={error} />,
    nextPhase: nextPhaseStep(client, table),
    clearChats: client.conversations.clearable() ? () => client.conversations.clearAllChats() : null,
    spiceBlow: spiceBlowCommand(table),
    token: viewerToken(client, table),
    bidding: viewerBidding(client, table),
    seatRequests: seatRequestsWaiting(table),
    hand: liveHand(table, Boolean(recall)),
    allianceOffers: incomingAllianceOffers(table),
    removalVotes: table.snapshot.removalVotes?.length,
    dealt: dealtFaction(table, Boolean(recall)),
    whispers,
  };
  const readOnly = Boolean(table.playback || table.historyPending || recall);
  return { readOnly, normal, compassTable };
}

function HostedGameMenu({
  client,
  table,
  identity,
  onClearConfetti,
  onOpenSeats,
  onReportBug,
  onSendFeedback,
  voice,
}: ConnectionControlsProps &
  Readonly<{
    identity: GameIdentity;
    onClearConfetti?: () => void;
    onOpenSeats: () => void;
    onReportBug?: () => void;
    onSendFeedback?: () => void;
    voice?: ReactNode;
  }>) {
  /* The gear is outside the compass controls, but a tutorial reset must close its menu too. */
  const epoch = useContext(CompassEpochContext);
  return (
    <>
      <SeatsButton table={table} onOpen={onOpenSeats} />
      <GameMenu
        key={epoch}
        voice={voice}
        sharing={<GameLink address={identity.address} page={identity.page} />}
        client={client}
        table={table}
        onClearConfetti={onClearConfetti}
        onReportBug={onReportBug}
        onSendFeedback={onSendFeedback}
      />
    </>
  );
}

type ConnectedTableProps = ConnectionControlsProps &
  Readonly<{
    voice?: ReactNode;
    discordNudgesAvailable?: boolean;
    exitControl: ReactNode;
    connection: string;
    identity: GameIdentity;
    onReady?: (() => void) | undefined;
    gameId: string;
    diagnostics: BrowserDiagnostics;
    reportsEnabled: boolean;
  }>;

/* Each faction's emblem, which the prediction shows. */
function usePredictionEmblems(table: TableProjection) {
  const factionArtwork = table.snapshot.factionArtwork;
  return useMemo(
    () => Object.fromEntries(Object.entries(factionArtwork ?? {}).map(([id, artwork]) => [id, artwork.emblem])),
    [factionArtwork]
  );
}

function withoutBoardArtwork(snapshot: TableProjection['snapshot']): TableProjection['snapshot'] {
  if (!snapshot.board?.artwork) {
    return snapshot;
  }
  const { artwork: _artwork, ...board } = snapshot.board;
  return { ...snapshot, board };
}

function collectBugReportBrowser({
  client,
  table: panelTable,
  connection,
  diagnostics,
  settings,
}: Pick<ConnectedTableProps, 'client' | 'table' | 'connection' | 'diagnostics'> &
  Readonly<{ settings: BugReportEnvironment['settings'] }>): BugReportBrowser {
  const table = client.getTable() ?? panelTable;
  const conversations = client.getSnapshot().conversations;
  const captured = diagnostics.snapshot();
  return {
    snapshot: JSON.parse(
      JSON.stringify({
        /* The board's kept artwork is up to half a megabyte of SVG the report does not need. */
        snapshot: withoutBoardArtwork(table.snapshot),
        state: table.state,
        playback: table.playback,
        selectedPieceId: table.state.selectedPieceId,
        liveRevision: table.liveRevision,
      })
    ),
    conversations: JSON.parse(JSON.stringify(conversations)),
    ...captured,
    diagnostics: {
      clientRevision: table.liveRevision,
      connection: bugReportDiagnosticsSchema.shape.connection.parse(connection),
      viewport: [window.innerWidth, window.innerHeight],
      pixelRatio: window.devicePixelRatio,
      language: navigator.language,
      userAgent: navigator.userAgent,
      online: navigator.onLine,
    },
    environment: collectReportEnvironment(settings),
  };
}

function ConnectedTable({
  client,
  table,
  error,
  connection,
  identity,
  onReady,
  gameId,
  diagnostics,
  reportsEnabled: reportsOffered,
  exitControl,
  voice,
  discordNudgesAvailable = false,
}: ConnectedTableProps) {
  /* A report is filed by an account, so a signed-out watcher is offered none. */
  const reportsEnabled = reportsOffered && !isGuest(table);
  const reportSettings = useReportSettings();
  const monitoredStage = table.snapshot.stage;
  useEffect(() => {
    setMonitoringContext('play', { stage: monitoredStage, settings: reportSettings });
    return () => setMonitoringContext('play', null);
  }, [monitoredStage, reportSettings]);
  const bugReport = useBugReport(
    gameId,
    () => collectBugReportBrowser({ client, table, connection, diagnostics, settings: reportSettings }),
    () => ({
      environment: collectReportEnvironment(reportSettings),
      logs: diagnostics.snapshot().logs,
      pixelRatio: window.devicePixelRatio,
    }),
    client.claimBugReport
  );
  const progress = useGameProgress(table.snapshot);
  const [focus, openPanel] = useAskedPanel(usePanelFocus(table, progress));
  const reportBug = useMemo(
    () => (reportsEnabled ? () => openPanel(REPORT_BUG) : undefined),
    [reportsEnabled, openPanel]
  );
  const feedback = useFeedback();
  /* Feedback comes from an account too, and leads bugs to the report, so it is offered wherever a report is. */
  const sendFeedback = useMemo(
    () => (reportsEnabled ? () => openPanel(PANEL_INFO.feedback.key) : undefined),
    [reportsEnabled, openPanel]
  );
  const celebration = useResultCelebration(client, table);
  useChatSounds(client, table);
  /* Only whether the planner is open matters here, so other panels opening and closing re-render nothing. */
  const [battleOpen, setBattleOpen] = useState(false);
  const hearOpenPanels = useCallback((keys: readonly string[]) => setBattleOpen(keys.includes('battle')), []);
  const planCanOpen = battlePlanCanOpen(table) && !battleOpen;
  const noticeStart = useNoticeStart(table);
  const feeds = useNoticeFeeds(client);
  const battlePlanOpener = useMemo(() => (planCanOpen ? () => openPanel('battle') : null), [planCanOpen, openPanel]);
  const openNoticePanel = useNoticePanelOpener(client, openPanel);
  /* A battle toast brings the planner forward even when it is open behind another panel. */
  const noticeBattleOpener = useMemo(
    () => (battlePlanCanOpen(table) ? () => openPanel('battle') : null),
    [table, openPanel]
  );
  const declare = useDeclareChoice(table);
  const tracker = useTrackerSeat(client, table);
  /* Each player fades the bidder for themselves, so the choice stays in this browser tab. */
  const [bidderFaded, setBidderFaded] = useState(false);
  /* The territory under the battle marker while it is carried, which the board lights. */
  const [markerTerritory, setMarkerTerritory] = useState<string | null>(null);
  const { readOnly, normal, compassTable } = useHostedControls(client, table, error, discordNudgesAvailable);
  /* A recall shows only its own Panels, so the menu offers neither of these until it closes: one asked for meanwhile would open over the live game later. */
  const menuPanels = compassTable.recall ? null : { onReportBug: reportBug, onSendFeedback: sendFeedback };
  const stage = table.snapshot.stage;
  const predictionEmblems = usePredictionEmblems(table);
  /* Both kept here, above the panels, so closing and reopening the Phase panel does not forget the rest. */
  const spiceBlowCooldown = useCooldown(SPICE_BLOW_COOLDOWN_MS);
  const stormSpinCooldown = useStormSpinCooldown(stormSpinEventId(table.snapshot.table.events));
  return (
    <PredictionEmblemsContext value={predictionEmblems}>
      <BattlePlanOpenerContext value={battlePlanOpener}>
        <TabletopSessionProvider session={client}>
          {/* A boxless wrapper carries the connection state the browser verification waits on, whichever browser tab is open. */}
          <div data-connection={connection} data-revision={table.liveRevision} style={{ display: 'contents' }}>
            <TableContexts compassTable={compassTable} cameraLook={feeds.cameraLook}>
              <GameTable
                readOnly={readOnly}
                onSceneReady={onReady}
                waitControls={exitControl}
                seatCount={table.snapshot.roster?.seatCount ?? DEFAULT_TABLE_SEAT_COUNT}
                tableProgress={progress}
                stage={stage}
                mapVisible={setupMapVisible(table.snapshot.setup)}
                connectionStatus={<ConnectionStatus table={table} />}
                alliances={<AllianceStrip table={table} />}
                techTokens={<TechTokenStrip table={table} />}
                toolbarControl={stageToolbar({
                  client,
                  table,
                  error,
                  bidderFaded,
                  onBidderFadedChange: setBidderFaded,
                  onOpenRecall: () => openPanel('review'),
                  onOpenAlliances: () => openPanel('alliances'),
                })}
                /* The gathered Traitor pile lies under the Tleilaxu Tanks, below the whole table's frame on a wide screen (#1635). */
                requestedPlace={
                  table.traitorsGathered ? { place: 'bottom', revision: table.traitorsGathered } : undefined
                }
                showStormControls={offersActions(table) && stageInPlay(stage) && progress.activePhaseId === 'storm'}
                highlightTerritory={markerTerritory}
                sceneContent={
                  <>
                    {stageScene({ client, table, bidderFaded, onMarkerTerritory: setMarkerTerritory })}
                    <TableConfetti celebration={celebration} />
                  </>
                }
                gameMenu={
                  <HostedGameMenu
                    voice={voice}
                    client={client}
                    table={table}
                    identity={identity}
                    error={error}
                    onClearConfetti={celebration.hasConfetti ? celebration.clear : undefined}
                    onOpenSeats={() => openPanel(PANEL_INFO.seats.key)}
                    {...menuPanels}
                  />
                }
                stageStatus={stageStatus({ client, table, identity })}
                phaseTurns={<PhaseTurns client={client} table={table} />}
                stageOverlay={
                  stage === 'drafting' ? <DraftingOverlay client={client} table={table} error={error} /> : undefined
                }
                panelContent={
                  stage === 'drafting' && !isSpectator(table) ? (
                    <DraftingPanel client={client} table={table} error={error} />
                  ) : undefined
                }
                focus={focus}
                onOpenPanels={hearOpenPanels}
                panels={controlPanels({
                  client,
                  table: normal,
                  error,
                  declare,
                  tracker,
                  ruleset: tableRuleset(identity),
                  report: { enabled: reportsEnabled, content: bugReport },
                  feedback: { draft: feedback, reportBug },
                })}
                tableGuidance={phaseGuidance(table)}
                tableControls={phaseTabControls({
                  client,
                  table,
                  error,
                  progress,
                  spiceBlowCooldown,
                  stormSpinCooldown,
                  onOpenGameBox: () => openPanel(PANEL_INFO.inventory.key),
                })}
                notices={(inert) => (
                  <PlayNotices
                    table={table}
                    start={noticeStart}
                    inert={inert}
                    openPanel={openNoticePanel}
                    openBattlePlan={noticeBattleOpener}
                    feeds={feeds}
                  />
                )}
              />
            </TableContexts>
            {tracker ? (
              <Suspense fallback={null}>
                <TreacheryTrackerFollower client={client} table={table} tracker={tracker} />
              </Suspense>
            ) : null}
          </div>
        </TabletopSessionProvider>
      </BattlePlanOpenerContext>
    </PredictionEmblemsContext>
  );
}

export default function HostedTable({
  gameId,
  exitControl,
  identity,
  onReady,
  voice,
  discordNudgesAvailable = false,
}: Readonly<{
  voice?: ReactNode;
  discordNudgesAvailable?: boolean;
  gameId: string;
  exitControl: ReactNode;
  identity: GameIdentity;
  onReady?: (() => void) | undefined;
}>) {
  const runtime = useContext(GameRuntimeContext);
  const [diagnostics] = useState(() => new BrowserDiagnostics());
  useEffect(() => diagnostics.listen(window), [diagnostics]);
  const [client] = useState(
    () =>
      new TableSession(
        gameId,
        new GameSubscription(
          gameId,
          runtime.admission?.request ?? requestPlayAdmission,
          runtime,
          runtime.admission ? runtime.admission.watchPass : watchSeatPass
        ),
        runtime
      )
  );
  const view = useSyncExternalStore(client.subscribe, client.getSnapshot);
  useEffect(() => client.connect(), [client]);
  const files = useTableImageFiles();
  usePreloadedCardFaces(view.table?.snapshot.cardFaces);
  /*
   * The table's first render is the page's largest: it is deferred, so React renders it in slices that yield to the browser,
   * and the waiting frame keeps its motion while the table is built behind it. Later views render as they arrive.
   * A table that answers while the planet is still rising (a game opened from the lobby) waits for it to come to rest first.
   */
  const risen = usePlanetRisen();
  const tableBuilt = useDeferredValue(Boolean(view.table) && risen);
  if (!view.table || !tableBuilt) {
    return <HostedTableWait client={client} view={view} exitControl={exitControl} />;
  }
  return (
    <ImageFilesContext value={files}>
      <ServerClockContext.Provider value={view.table.serverNow}>
        <ConnectedTable
          voice={voice}
          discordNudgesAvailable={discordNudgesAvailable}
          gameId={gameId}
          diagnostics={diagnostics}
          reportsEnabled={runtime.admission === undefined}
          identity={identity}
          onReady={onReady}
          client={client}
          table={view.table}
          error={view.error}
          connection={view.status}
          exitControl={exitControl}
        />
      </ServerClockContext.Provider>
    </ImageFilesContext>
  );
}

/* Whether the planet's rise into the waiting frame has ended; a table reached without a departure has none to wait for. */
function usePlanetRisen() {
  const [risen, setRisen] = useState(() => riseRemaining() === 0);
  useEffect(() => {
    if (risen) {
      return undefined;
    }
    const timer = window.setTimeout(() => setRisen(true), riseRemaining());
    return () => window.clearTimeout(timer);
  }, [risen]);
  return risen;
}

/* The waiting frame while the hosted table connects, or while its first answer is being built. */
function HostedTableWait({
  client,
  view,
  exitControl,
}: Readonly<{ client: TableSession; view: ReturnType<TableSession['getSnapshot']>; exitControl: ReactNode }>) {
  const here = useLocation({ select: (location) => location.href });
  return (
    <TableWait
      status={view.error ?? (view.table ? 'Opening the table...' : 'Connecting to the hosted table...')}
      connection={view.status}
    >
      {view.status === 'denied' && (
        <Anchor
          renderRoot={(props) => (
            <Link {...props} to="/auth/login" search={{ ...signInReturnFrom(here), reauthenticate: true }} />
          )}
        >
          Sign in again
        </Anchor>
      )}
      {/* Only while the table is out of reach: a table already answering is being built, and its chat reads the table's clock. */}
      {view.table ? null : <OfflineConversations client={client} />}
      {exitControl}
    </TableWait>
  );
}
