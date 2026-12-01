import { Group, Text } from '@mantine/core';
/* oxlint-disable-next-line no-restricted-imports -- The spice bank's number keys, 1 to 10, are keys and not worded actions. */
import { Button } from '@mantine/core';
import { turnCaption } from '@shared/play/lastTurn';
import { pieceCount } from '@shared/play/model';
import type { TablePiece } from '@shared/play/model';
import { standardPhaseOf } from '@shared/play/phases';
import type { GameSnapshot } from '@shared/play/protocol';
import { TABLE_SECTOR_COUNT } from '@shared/play/tableSettings';
import type { TableSeatCount } from '@shared/play/tableSettings';
import { Section } from '@ui/block/Section';
import type { TopicIconTopic } from '@ui/content/TopicIcon';
import { IconAction } from '@ui/control/IconAction';
import { LabeledAction } from '@ui/control/LabeledAction';
import { DarkSchemeIsland, darkSchemeIslandAttributes } from '@ui/surface/DarkSchemeIsland';
import { Box, ChevronLeft, ChevronRight, FlipHorizontal2, Grid2x2 } from 'lucide-react';
import {
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import type { ReactNode } from 'react';

import { useTableArrivalMotion } from '@app/widgets/tabletop/tableArrival';
import { TableWait } from '@app/widgets/tabletop/TableWait';

import { useCameraFollowsPhase } from '../../widgets/tabletop/cameraFollowsPhase';
import {
  PHASE_DISC_COLOR,
  PHASE_INK_COLOR,
  PHASE_RING_INNER_RADIUS,
  PHASE_RING_OUTER_RADIUS,
  PHASE_SYMBOL_MAX_RADIUS,
} from '../../widgets/tabletop/phaseSymbolLayout';
import { createTableViewState, reduceTableView } from '../../widgets/tabletop/playView';
import type { CameraPlace, CameraProjection, CameraViewCommand } from '../../widgets/tabletop/playView';
import { PointerSession } from '../../widgets/tabletop/PointerSession';
import { PointerSessionContext } from '../../widgets/tabletop/PointerSessionContext';
import { TableKeyboard } from '../../widgets/tabletop/TableKeyboard';
import { TableKeyboardContext } from '../../widgets/tabletop/TableKeyboardContext';
import {
  useTabletop,
  useTabletopCommands,
  useTabletopReader,
  useTabletopSelector,
} from '../../widgets/tabletop/TabletopContext';
import type { TabletopContextValue } from '../../widgets/tabletop/TabletopContext';
import { TabletopScene } from '../../widgets/tabletop/TabletopScene';
import type { TableProgress } from '../../widgets/tabletop/tableTrackers';
import { CompassControls } from '../compass/CompassControls';
import { CompassEpochContext } from '../compass/compassEpoch';
import { CompassTableContext } from '../compass/compassTable';
import { SHORTCUTS } from '../compass/shortcuts';
import { MentatRecallBackdrop } from '../review/MentatRecall';
import { TableLabelsContext } from './tableLabels';
import type { TableLabels } from './tableLabels';

/* How long the shell waits for the renderer's first frame before opening anyway. */
const SCENE_READY_FALLBACK_MS = 1500;
/* Once the renderer draws, how long the shell waits for the board's paint before opening anyway. */
const SCENE_PAINT_FALLBACK_MS = 10_000;

/** One panel of the table's controls, which the compass opens as a panel: its name, its glyph from the topic map, and what it shows. */
export type TablePanel = Readonly<{
  key: string;
  label: string;
  topic: TopicIconTopic;
  /** One line saying what the panel is for: the search's hint, and the first line behind the panel's (?). */
  description?: string;
  /** The panel's full guidance, behind the panel's (?) under the description. */
  help?: string;
  /** Further words the compass's search finds the panel by, beside its name. */
  keywords?: string;
  content: ReactNode;
  /** False when the content runs to the panel's sides and insets its own text. */
  padding?: boolean;
  /** True when the content fills the panel and scrolls its own parts, as the Battle plan does. */
  fill?: boolean;
  /** The content may peek over the panel's top edge, as the Battle plan's cards do. */
  peek?: boolean;
  /** The panel's own buttons in its title bar, such as the Battle plan's support mode. */
  actions?: ReactNode;
  /** The places the panel can be opened at, as the Logs Panel's logs: the search finds each by its own name. */
  targets?: readonly Readonly<{ key: string; label: string }>[];
  /** A group's panels; the group itself opens nothing. */
  panels?: readonly TablePanel[];
}>;

type GameTableProps = {
  onSceneReady?: (() => void) | undefined;
  /** The controls the waiting frame keeps reachable until the table opens, as the frames before it did (the way back to the lobby). */
  waitControls?: ReactNode;
  sceneContent?: ReactNode;
  /** A territory the scene content lights on the board, such as the one under a carried battle marker. */
  highlightTerritory?: string | null;
  readOnly?: boolean;
  /** The host's panels, grouped, ahead of the fixture's own Table panel. */
  panels?: readonly TablePanel[];
  /** A panel to open once per token, as a battle opens on the viewer's side; the player can close it and it stays closed. */
  focus?: Readonly<{ key: string; token: string; placement?: 'centre'; seat?: string }> | null;
  /** Hears which panels are open, by key, as that changes. */
  onOpenPanels?: (keys: readonly string[]) => void;
  /** Sections the host adds to the Table panel, above the fixture's trackers. */
  tableControls?: ReactNode;
  /** What the Table panel's (?) says about it: play's Phase panel explains the phase. */
  tableGuidance?: Pick<TablePanel, 'description' | 'help'>;
  /** The game menu in the toolbar, present in every stage: what a player can do about their own seat. Previous and Next stay rightmost. */
  gameMenu?: ReactNode;
  toolbarControl?: ReactNode;
  /** Connection recovery, centred above the table and separate from the phase. */
  connectionStatus?: ReactNode;
  /** Who is allied with whom, under the game's name beside the phase. */
  alliances?: ReactNode;
  /** Who holds which tech tokens, a block of its own under the alliances. */
  techTokens?: ReactNode;
  showStormControls: boolean;
  seatCount: TableSeatCount;
  tableProgress: TableProgress;
  /* Absent on the fixture, which has no lifecycle. */
  stage?: GameSnapshot['stage'];
  mapVisible?: boolean;
  /* The header's centre during a stage that says more than its word: the drafting counts and status. */
  stageStatus?: ReactNode;
  /* The phase's turns beside its words, in play during Shipment and Movement: the factions' tokens in turn order. */
  phaseTurns?: ReactNode;
  /* Play chrome laid over the scene for a stage, under the header: the drafting ledger. */
  stageOverlay?: ReactNode;
  /* The viewer's soft notifications, laid over everything inside the shell so they sit under its measured header; inert, like the other overlays, during a board gesture. */
  notices?: (inert: boolean) => ReactNode;
  /* A stage's own panel, leading the Game group: the drafting panel. Its frame is flush, so the content insets itself. */
  panelContent?: ReactNode;
  /* A place the host asks the camera to show after something the viewer did lands out of frame; each new revision moves the camera once. */
  requestedPlace?: Readonly<{ place: CameraPlace; revision: number }>;
};

function flippableSelection(piece: TablePiece | null) {
  return piece?.kind === 'card' || piece?.kind === 'force' ? piece : null;
}

function selectedFlipHelp({
  piece,
  isFlipping,
  hasHeldMove,
  hasFlip,
}: {
  piece: TablePiece | null;
  isFlipping: boolean;
  hasHeldMove: boolean;
  hasFlip: boolean;
}) {
  if (isFlipping) {
    return 'Wait for this flip to finish.';
  }
  if (hasHeldMove) {
    return 'Place or cancel the held piece before flipping.';
  }
  if (piece?.locked) {
    return 'Unlock this piece before flipping.';
  }
  if (piece && !hasFlip) {
    return 'This piece cannot be flipped with the current permissions.';
  }
  const selectedCount = piece ? pieceCount(piece) : 0;
  return selectedCount > 1
    ? 'Flips the whole stack. Hover it and press F to use the shortcut.'
    : 'Hover a card or token and press F to flip it.';
}

function selectedFlipControl({
  affordances,
  flippingPieceIds,
  gestureActivePieceId,
  selectedPiece,
  state,
}: TabletopContextValue) {
  const flip = affordances.find((affordance) => affordance.commandType === 'piece.flip');
  const piece = flippableSelection(selectedPiece);
  const hasHeldMove = state.draftMove !== null || gestureActivePieceId !== null;
  const isFlipping = piece !== null && flippingPieceIds.has(piece.id);
  return {
    piece,
    isFlipping,
    disabled: !piece || !flip || hasHeldMove || isFlipping,
    label: flip?.label ?? 'Flip',
    help: selectedFlipHelp({
      piece,
      isFlipping,
      hasHeldMove,
      hasFlip: Boolean(flip),
    }),
  };
}

function selectedPieceCount(piece: TablePiece) {
  const count = pieceCount(piece);
  const unit = piece.kind === 'card' ? 'card' : 'token';
  return `${count} ${unit}${count === 1 ? '' : 's'}`;
}

function SelectedPieceControl() {
  const table = useTabletop();
  const control = selectedFlipControl(table);
  const helpId = useId();
  return (
    <Section
      eyebrow="Selected piece"
      title={control.piece?.label ?? 'Select a card or token'}
      action={
        <LabeledAction
          icon={<FlipHorizontal2 size={16} />}
          describedBy={helpId}
          busy={control.isFlipping}
          disabledReason={
            table.canHandleTable
              ? control.disabled && !control.isFlipping
                ? control.help
                : undefined
              : 'The table is unavailable.'
          }
          onClick={() => table.flipSelected(control.piece?.id)}
        >
          {control.label}
        </LabeledAction>
      }
    >
      <Text id={helpId} size="sm" c="dimmed">
        {control.piece ? `${selectedPieceCount(control.piece)}. ` : ''}
        {control.help}
      </Text>
    </Section>
  );
}

function StormControls({ hiddenHeading = false }: { hiddenHeading?: boolean }) {
  const canHandleTable = useTabletopSelector((table) => table.canHandleTable);
  const stormSectorIndex = useTabletopSelector((table) => table.state.stormSectorIndex);
  const { moveStormBy } = useTabletopCommands();
  return (
    <Section
      hiddenHeading={hiddenHeading}
      eyebrow="Debug"
      title="Storm sector"
      help="Advance the highlighted sector counter-clockwise around Arrakis."
    >
      <Group gap="sm">
        <LabeledAction
          icon={<ChevronLeft size={16} />}
          disabledReason={canHandleTable ? undefined : 'The table is unavailable.'}
          onClick={() => moveStormBy(-1)}
        >
          Back one
        </LabeledAction>
        <Text component="output" aria-live="polite">
          <strong>Sector {stormSectorIndex + 1}</strong> of {TABLE_SECTOR_COUNT}
        </Text>
        <LabeledAction
          emphasis="strong"
          icon={<ChevronRight size={16} />}
          disabledReason={canHandleTable ? undefined : 'The table is unavailable.'}
          onClick={() => moveStormBy(1)}
        >
          Advance one
        </LabeledAction>
      </Group>
    </Section>
  );
}

/* The phase's disc in the header chip: the board's phase colours, with the phase symbol clipped to the disc. */
function PhaseDisc({ symbol }: Readonly<{ symbol: string }>) {
  const phaseSymbolClipId = useId();
  return (
    <svg className="seated-phase-status__symbol" viewBox="0 0 100 100" aria-hidden="true">
      <defs>
        <clipPath id={phaseSymbolClipId}>
          <circle cx="50" cy="50" r={50 * PHASE_SYMBOL_MAX_RADIUS} />
        </clipPath>
      </defs>
      <circle cx="50" cy="50" r="50" fill={PHASE_DISC_COLOR} />
      <circle
        cx="50"
        cy="50"
        r={25 * (PHASE_RING_OUTER_RADIUS + PHASE_RING_INNER_RADIUS)}
        fill="none"
        stroke={PHASE_INK_COLOR}
        strokeWidth={50 * (PHASE_RING_OUTER_RADIUS - PHASE_RING_INNER_RADIUS)}
      />
      <g clipPath={`url(#${phaseSymbolClipId})`}>
        <use
          href={`${symbol}#root`}
          x={50 * (1 - PHASE_SYMBOL_MAX_RADIUS)}
          y={50 * (1 - PHASE_SYMBOL_MAX_RADIUS)}
          width={100 * PHASE_SYMBOL_MAX_RADIUS}
          height={100 * PHASE_SYMBOL_MAX_RADIUS}
          fill={PHASE_INK_COLOR}
        />
      </g>
    </svg>
  );
}

/* The header chip's words: a stage's own word, or the turn caption above the phase's name. */
function PhaseCopy({ word, caption, label }: Readonly<{ word?: string; caption: string; label?: string }>) {
  if (word) {
    return (
      <div className="seated-phase-status__copy">
        <strong>{word}</strong>
      </div>
    );
  }
  return (
    <div className="seated-phase-status__copy">
      <span>{caption}</span>
      <strong>{label ?? 'No active phase'}</strong>
    </div>
  );
}

/* The camera toggle in the table's top right corner, under the toolbar; a slot pinned below it keeps clear of it. A stage overlay hides the table, and the toggle with it. */
function SceneCamera({
  hidden,
  inert,
  ...toggle
}: Readonly<{ hidden: boolean; inert: boolean } & Parameters<typeof CameraProjectionToggle>[0]>) {
  if (hidden) {
    return null;
  }
  return (
    <div className="seated-camera" role="group" aria-label="Table view" data-hides-cursor inert={inert}>
      <CameraProjectionToggle {...toggle} />
    </div>
  );
}

/*
 * The camera's one control: pressed, it looks straight down on the table; let go, it looks at the approved tilted angle.
 * It changes the angle alone, so the camera stays over the spot it was over, and U does the same from the keyboard.
 */
function CameraProjectionToggle({
  projection,
  onToggle,
}: Readonly<{ projection: CameraProjection; onToggle: () => void }>) {
  const topDown = projection === 'top-down';
  return (
    <IconAction
      label="Top-down camera"
      tooltip={
        topDown
          ? `Camera: top-down. Switch to perspective (${SHORTCUTS.faceUp})`
          : `Camera: perspective. Switch to top-down (${SHORTCUTS.faceUp})`
      }
      emphasis="standard"
      size="lg"
      pressed={topDown}
      /* A toggle that is off still announces as one. */
      aria-pressed={topDown}
      icon={topDown ? <Grid2x2 size={18} aria-hidden /> : <Box size={18} aria-hidden />}
      onClick={onToggle}
    />
  );
}

type StageFrame = Readonly<{
  /** The header's word in place of the turn and phase. */
  word?: string;
  /** The Game group's last stage panel: the fixture's full Table panel, or play's Phase panel with its storm controls named for assistive technology only. */
  tablePanel?: 'Table' | 'Phase';
}>;

/**
 * What a Stage changes in the header and the panels.
 * The fixture has no Stage and keeps its full Table panel.
 * Play keeps the turn and phase in the header and names that panel Phase.
 * A finished game shows its word and keeps the final phase readable.
 * Every other stage shows its word in the header and brings its own panels.
 */
function stageFrame(stage: GameSnapshot['stage']): StageFrame {
  switch (stage) {
    case undefined:
      return { tablePanel: 'Table' };
    case 'play':
      return { tablePanel: 'Phase' };
    case 'drafting':
      return { word: 'Drafting' };
    case 'swapping':
      return { word: 'Swapping' };
    case 'setup':
      return { word: 'Setup' };
    case 'finished':
      return { word: 'Finished', tablePanel: 'Phase' };
    case 'discarded':
      return { word: 'Discarded' };
  }
}

type PanelSources = Readonly<
  Pick<GameTableProps, 'panels' | 'tableControls' | 'tableGuidance' | 'showStormControls' | 'panelContent'> & StageFrame
>;

/* The host's groups, with the stage's own panel and the Table or Phase panel leading the Game group; a group left empty is dropped. */
function tablePanels({
  panels = [],
  tableControls,
  tableGuidance,
  showStormControls,
  word,
  tablePanel: tablePanelLabel,
  panelContent,
}: PanelSources): TablePanel[] {
  const tablePanel: TablePanel = {
    key: 'phase',
    label: tablePanelLabel ?? 'Table',
    topic: 'controls',
    ...tableGuidance,
    content: (
      <>
        {tableControls}
        {tablePanelLabel === 'Table' && <SpiceBankControls />}
        {tablePanelLabel === 'Table' && <SelectedPieceControl />}
        {showStormControls && <StormControls hiddenHeading={tablePanelLabel === 'Phase'} />}
      </>
    ),
  };
  const stagePanel: TablePanel | null = panelContent
    ? {
        key: 'stage',
        label: word ?? 'Game',
        topic: 'controls',
        content: panelContent,
        padding: false,
      }
    : null;
  return panels
    .map((group) =>
      group.key === 'game'
        ? {
            ...group,
            panels: [
              ...(stagePanel ? [stagePanel] : []),
              ...(tablePanelLabel ? [tablePanel] : []),
              ...(group.panels ?? []),
            ],
          }
        : group
    )
    .filter((group) => !group.panels || group.panels.length > 0);
}

function SpiceBankControls() {
  const canSpawn = useTabletopSelector((table) => table.canHandleTable && !table.state.draftMove);
  const { spawnSpice } = useTabletopCommands();
  return (
    <Section title="Spice Bank">
      <Text size="sm" c="dimmed">
        Hover the Spice Bank disc left of the turn wheel and press 1 through 9, or 0 for ten. Drop spice onto the disc
        to return it to the Spice Bank.
      </Text>
      <Group gap="xs" role="group" aria-label="Spawn spice">
        {Array.from({ length: 10 }, (_, index) => index + 1).map((count) => (
          <Button
            key={count}
            variant="default"
            size="compact-sm"
            disabled={!canSpawn}
            aria-label={`Spawn ${count} spice`}
            onClick={() => spawnSpice(count)}
          >
            {count}
          </Button>
        ))}
      </Group>
    </Section>
  );
}

/* The overlays a held modifier shows: Alt the stack counts, Control each piece's name and owner. A lost window or hidden page lets go of both. */
function useHeldOverlays() {
  const [held, setHeld] = useState({ counts: false, names: false });

  useEffect(() => {
    const sync = (event: KeyboardEvent | PointerEvent) =>
      setHeld((current) =>
        current.counts === event.altKey && current.names === event.ctrlKey
          ? current
          : { counts: event.altKey, names: event.ctrlKey }
      );
    const clear = () =>
      setHeld((current) => (current.counts || current.names ? { counts: false, names: false } : current));
    const visibilityChanged = () => {
      if (document.hidden) {
        clear();
      }
    };
    window.addEventListener('keydown', sync);
    window.addEventListener('keyup', sync);
    window.addEventListener('pointermove', sync);
    window.addEventListener('pointerdown', sync);
    window.addEventListener('blur', clear);
    document.addEventListener('visibilitychange', visibilityChanged);
    return () => {
      window.removeEventListener('keydown', sync);
      window.removeEventListener('keyup', sync);
      window.removeEventListener('pointermove', sync);
      window.removeEventListener('pointerdown', sync);
      window.removeEventListener('blur', clear);
      document.removeEventListener('visibilitychange', visibilityChanged);
    };
  }, []);

  return held;
}

/* The overlays this viewer pinned on from the game menu, shown whether or not their key is held. */
function usePinnedLabels() {
  const [pinned, setPinned] = useState<TableLabels>({
    counts: false,
    names: false,
  });
  return useMemo(
    () => ({
      pinned,
      toggle: (label: keyof TableLabels) =>
        setPinned((current) => ({
          ...current,
          [label]: !current[label],
        })),
    }),
    [pinned]
  );
}

/* A request already standing when the table mounts was answered by an earlier mount, so only a later revision moves the camera. */
function useRequestedPlace(
  requestedPlace: GameTableProps['requestedPlace'],
  requestPlace: (event: { type: 'place.requested'; place: CameraPlace }) => void
) {
  const answeredRevision = useRef(requestedPlace?.revision);
  const requestedRevision = requestedPlace?.revision;
  const place = requestedPlace?.place;
  useEffect(() => {
    if (place && requestedRevision !== answeredRevision.current) {
      answeredRevision.current = requestedRevision;
      requestPlace({ type: 'place.requested', place });
    }
  }, [requestedRevision, place, requestPlace]);
}

declare global {
  interface Window {
    __duneCamera?: { showPlace(place: CameraPlace): void };
  }
}

/* The local-auth build's browser verification sends the camera to a place as a phase would, to sample the table there before the phase begins. */
function useCameraDiagnostic(requestPlace: (event: { type: 'place.requested'; place: CameraPlace }) => void) {
  useEffect(() => {
    if (!(import.meta.env.DEV || import.meta.env.VITE_E2E_LOCAL_AUTH === 'true')) {
      return;
    }
    const diagnostic = { showPlace: (place: CameraPlace) => requestPlace({ type: 'place.requested', place }) };
    window.__duneCamera = diagnostic;
    return () => {
      if (window.__duneCamera === diagnostic) {
        delete window.__duneCamera;
      }
    };
  }, [requestPlace]);
}

/* Binds the keyboard owner to the window once; it reads the live table when a key needs it. */
function useTableKeyboardBinding(keyboard: TableKeyboard) {
  const read = useTabletopReader();
  useLayoutEffect(() => keyboard.bind({ events: window, read }), [keyboard, read]);
}
/* Names and controls wrap independently; the stage overlay and the camera toggle start below the rendered header. */
function measureHeader(node: HTMLElement | null) {
  const shell = node?.closest<HTMLElement>('.dune-play-shell');
  if (!node || !shell) {
    return;
  }
  const update = () => shell.style.setProperty('--play-header-height', `${node.getBoundingClientRect().height}px`);
  const observer = new ResizeObserver(update);
  observer.observe(node);
  update();
  return () => observer.disconnect();
}

/* How long the table takes to open out of the planet; the waiting frame and the planet stay up behind it until then. */
const TABLE_ARRIVAL_MS = 1600;

/**
 * The table's arrival: waiting until the scene is ready, then opening out of the planet, then open.
 * While it opens, the stage marks the voyage as arrived, so the shell's planet swells away behind the opening table.
 */
function useTableArrival(sceneReady: boolean): 'waiting' | 'settling' | 'opening' | 'open' {
  /* A story that is not about the arrival shows the table the way it shows without motion. */
  const motion = useTableArrivalMotion();
  const [phase, setPhase] = useState<'settling' | 'opening' | 'open'>('settling');
  useEffect(() => {
    if (!sceneReady) {
      return;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    /* Without motion the table is there at once; an open table stays open, whatever the motion setting does later. */
    const run = motion
      ? () => {
          setPhase((current) => (current === 'open' ? current : 'opening'));
          timer = setTimeout(() => setPhase('open'), TABLE_ARRIVAL_MS);
        }
      : () => setPhase('open');
    /* The iris starts once the page has finished the work the ready scene set off, so its first frames are not the ones a long task drops. */
    const idle = requestIdleCallbackOr(run, motion ? ARRIVAL_IDLE_WAIT_MS : 0);
    return () => {
      idle();
      clearTimeout(timer);
    };
  }, [sceneReady, motion]);
  if (!sceneReady) {
    return 'waiting';
  }
  return motion ? phase : 'open';
}

/* The longest the iris waits for an idle moment after the scene is ready. */
const ARRIVAL_IDLE_WAIT_MS = 300;

/* Runs `run` in the browser's next idle period, or after `timeout` at the latest; returns a cancel. */
function requestIdleCallbackOr(run: () => void, timeout: number) {
  if (typeof requestIdleCallback === 'function') {
    const handle = requestIdleCallback(run, { timeout });
    return () => cancelIdleCallback(handle);
  }
  const handle = setTimeout(run, 0);
  return () => clearTimeout(handle);
}

/** The stage under the table's shell: the waiting frame stays on it until the table has opened out of the planet. */
function TableArrivalStage({
  sceneReady,
  arrival,
  waitControls,
  children,
}: Readonly<{
  sceneReady: boolean;
  arrival: ReturnType<typeof useTableArrival>;
  waitControls: ReactNode;
  children: ReactNode;
}>) {
  return (
    <div
      className="dune-play-stage"
      data-scene-ready={sceneReady}
      data-voyage={arrival === 'opening' ? 'arrived' : undefined}
      data-arrival={arrival}
    >
      {arrival === 'open' ? null : (
        <div className="dune-play-wait" data-leaving={arrival === 'opening' || undefined}>
          <TableWait status="Opening the table...">{waitControls}</TableWait>
        </div>
      )}
      {children}
    </div>
  );
}

function useTableViewController(
  activePhase: GameTableProps['tableProgress']['phases'][number] | undefined,
  word: StageFrame['word'],
  requestedPlace: GameTableProps['requestedPlace'],
  onSceneReady: GameTableProps['onSceneReady']
) {
  const viewPhase = word || !activePhase ? null : standardPhaseOf(activePhase);
  const followPhase = useCameraFollowsPhase();
  const [viewState, dispatchView] = useReducer(reduceTableView, null, () =>
    createTableViewState(viewPhase, followPhase)
  );
  /* The viewer's choice and the phase changed since the last render; the reducer answers both before this render commits, the choice first. */
  if (viewState.follow !== followPhase) {
    dispatchView({ type: 'follow.changed', follow: followPhase });
  }
  if (viewState.phase !== viewPhase) {
    dispatchView({ type: 'phase.changed', phase: viewPhase });
  }
  /* Starting the controls afresh, as the tutorial's Reset does, puts the camera back where a table opens: tilted, over the whole table. */
  const epoch = useContext(CompassEpochContext);
  const [answeredEpoch, setAnsweredEpoch] = useState(epoch);
  if (answeredEpoch !== epoch) {
    setAnsweredEpoch(epoch);
    dispatchView({ type: 'view.reset' });
  }
  const cameraView = useMemo<CameraViewCommand>(
    () => ({
      projection: viewState.projection,
      place: viewState.place,
      placeRevision: viewState.placeRevision,
    }),
    [viewState.projection, viewState.place, viewState.placeRevision]
  );

  useRequestedPlace(requestedPlace, dispatchView);
  useCameraDiagnostic(dispatchView);

  const handleInteractionActiveChange = useCallback((active: boolean) => {
    dispatchView({ type: 'interaction.changed', active });
  }, []);
  const handleSceneUnavailable = useCallback(() => dispatchView({ type: 'scene.ready' }), []);
  const handleSceneReady = useCallback(() => {
    dispatchView({ type: 'scene.ready' });
    onSceneReady?.();
  }, [onSceneReady]);
  const [sceneStarted, setSceneStarted] = useState(false);
  const handleSceneStarted = useCallback(() => setSceneStarted(true), []);
  /*
   * A renderer whose initialisation never settles (the story runner's headless one is such a renderer) must not keep the shell closed for good: the clock reports for it, and a later real report changes nothing.
   * A renderer that draws has its board on the way, so the clock gives the board's paint longer before the shell opens without it.
   */
  useEffect(() => {
    const timer = setTimeout(
      () => dispatchView({ type: 'scene.ready' }),
      sceneStarted ? SCENE_PAINT_FALLBACK_MS : SCENE_READY_FALLBACK_MS
    );
    return () => clearTimeout(timer);
  }, [handleSceneReady, sceneStarted]);

  return {
    viewState,
    dispatchView,
    cameraView,
    sceneEvents: {
      onInteractionActiveChange: handleInteractionActiveChange,
      onSceneStarted: handleSceneStarted,
      onSceneReady: handleSceneReady,
      onSceneUnavailable: handleSceneUnavailable,
    },
  };
}

export function GameTable({
  onSceneReady,
  waitControls,
  sceneContent,
  highlightTerritory,
  readOnly = false,
  panels,
  focus,
  onOpenPanels,
  tableControls,
  tableGuidance,
  gameMenu,
  stageStatus,
  phaseTurns,
  stage,
  mapVisible,
  stageOverlay,
  notices,
  panelContent,
  toolbarControl,
  connectionStatus,
  alliances,
  techTokens,
  showStormControls,
  seatCount,
  tableProgress,
  requestedPlace,
}: GameTableProps) {
  const recall = useContext(CompassTableContext)?.recall;
  const [pointerSession] = useState(() => new PointerSession());
  const [tableKeyboard] = useState(() => new TableKeyboard());
  useTableKeyboardBinding(tableKeyboard);
  const gestureActive = useTabletopSelector((table) => table.gestureActivePieceId !== null);
  const heldOverlays = useHeldOverlays();
  const tableLabels = usePinnedLabels();
  const frame = stageFrame(stage);
  /* The camera follows the phase while the header names one (in play, and on the fixture), unless this viewer turned "Camera follows phase" off. */
  /* A faction phase takes the camera to the place of the standard phase it precedes (#1138). */
  const activePhase = tableProgress.phases.find((entry) => entry.id === tableProgress.activePhaseId);
  const controller = useTableViewController(activePhase, frame.word, requestedPlace, onSceneReady);
  const { viewState, dispatchView, cameraView, sceneEvents } = controller;
  const arrival = useTableArrival(viewState.sceneReady);
  const overlaysInert = viewState.interactionActive || gestureActive;

  const scene = (
    <TableKeyboardContext value={tableKeyboard}>
      <TabletopScene
        className="scene scene--immersive"
        cameraView={cameraView}
        {...sceneEvents}
        readOnly={readOnly}
        seatCount={seatCount}
        tableProgress={tableProgress}
        stage={stage}
        mapVisible={mapVisible}
        highlightTerritory={highlightTerritory}
      >
        {sceneContent}
      </TabletopScene>
    </TableKeyboardContext>
  );
  const overlay = stageOverlay && (
    <div className="seated-stage-overlay" inert={overlaysInert}>
      {stageOverlay}
    </div>
  );
  /* The toggle's press; U asks for the same through the compass's letters (compass/shortcuts.ts). */
  const toggleProjection = () => dispatchView({ type: 'projection.toggled' });
  /* The toggle shows the projection asked for, so a press during a board gesture answers at once though the camera turns after it. */
  const projection = viewState.pendingProjection ?? viewState.projection;
  const camera = (
    <SceneCamera
      hidden={Boolean(stageOverlay)}
      inert={overlaysInert}
      projection={projection}
      onToggle={toggleProjection}
    />
  );
  /* No bar of its own: the table runs to the top, and the phase, the game and the controls float over it as chips. Only the chips hide the cursor, so pointing at the table between them still shows to the others. */
  const header = (
    <header ref={measureHeader} className="seated-header" inert={overlaysInert}>
      <div className="seated-header__start">
        <div className="seated-chip seated-phase-status" data-hides-cursor>
          <div className="seated-phase-status__live" aria-live="polite">
            {activePhase?.symbol && !frame.word ? <PhaseDisc symbol={activePhase.symbol} /> : null}
            {stageStatus ?? (
              <PhaseCopy
                word={frame.word}
                caption={turnCaption(tableProgress.turn, tableProgress.lastTurn)}
                label={activePhase?.label}
              />
            )}
          </div>
          {phaseTurns}
        </div>
        <div className="seated-chip seated-chip--bare" data-hides-cursor>
          {alliances}
        </div>
        <div className="seated-chip seated-chip--bare" data-hides-cursor>
          {techTokens}
        </div>
      </div>

      <div className="seated-connection" data-hides-cursor>
        {connectionStatus}
      </div>

      <div className="seated-chip seated-toolbar" data-hides-cursor>
        {toolbarControl}
        <span className="seated-toolbar__settings">{gameMenu}</span>
      </div>
    </header>
  );

  return (
    <PointerSessionContext value={pointerSession}>
      <TableLabelsContext value={tableLabels}>
        {/*
          The stage stacks the waiting frame under the shell until the renderer is ready; then the frame goes and the shell opens through its iris.
          The waiting frame is its own island, so only the shell sits in this one: an island inside another lost the tooltip host of the frame's Lobby button.
        */}
        <TableArrivalStage sceneReady={viewState.sceneReady} arrival={arrival} waitControls={waitControls}>
          <DarkSchemeIsland>
            <div
              className="dune-play-shell"
              {...darkSchemeIslandAttributes}
              data-board-gesture-active={overlaysInert}
              data-camera-projection={viewState.projection}
              data-camera-place={viewState.place}
              data-mentat-recall={Boolean(recall)}
              data-mentat-recall-loading={recall?.loading ? (recall.stepping ? 'step' : 'true') : 'false'}
              data-show-counts={heldOverlays.counts || tableLabels.pinned.counts}
              data-show-names={heldOverlays.names || tableLabels.pinned.names}
            >
              <CompassControls
                scene={scene}
                decoration={<MentatRecallBackdrop active={Boolean(recall)} />}
                overlay={overlay}
                header={header}
                camera={camera}
                inert={overlaysInert}
                panels={tablePanels({
                  panels,
                  tableControls,
                  tableGuidance,
                  panelContent,
                  showStormControls,
                  word: frame.word,
                  tablePanel: frame.tablePanel,
                })}
                onToggleProjection={toggleProjection}
                focus={focus}
                onOpenPanels={onOpenPanels}
              />
              {/* Notices mount once the table is open, so what arrived while it loaded shows then, its fade and glow starting there. */}
              {arrival === 'open' && notices?.(overlaysInert)}
            </div>
          </DarkSchemeIsland>
        </TableArrivalStage>
      </TableLabelsContext>
    </PointerSessionContext>
  );
}
