import { Group, Stack, Text } from '@mantine/core';
/* oxlint-disable-next-line no-restricted-imports -- The battle disc's claims, outcome choices, cancel and pieces are shaped parts of the board, not page actions. */
import { Button } from '@mantine/core';
import type { ButtonProps } from '@mantine/core';
import { Html } from '@react-three/drei/webgpu';
import { useFrame, useThree } from '@react-three/fiber/webgpu';
import { troopBattleFaces } from '@shared/factions/troopBattle';
import type { BattlePlan, DisclosedPlan, PublicBattle } from '@shared/play/battle';
import { dialsFlat } from '@shared/play/battleDialing';
import { snapshotFactionLabels } from '@shared/play/factionLabels';
import type { TablePiece, Vector3Tuple } from '@shared/play/model';
import { LabeledAction } from '@ui/control/LabeledAction';
import { CalloutSurface } from '@ui/surface/CalloutSurface';
import { DarkSchemeIsland } from '@ui/surface/DarkSchemeIsland';
import clsx from 'clsx';
import { Check } from 'lucide-react';
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { useEffect, useId, useReducer, useRef, useState, useSyncExternalStore } from 'react';
import type { Camera } from 'three';
import { Vector3 } from 'three';

import { useMotionAllowed } from '@app/styles/motion';
import { BattleWheel as BattleWheelAsset } from '@game/assets/generic/BattleWheel';
import { factionTokenFixtures } from '@game/fixtures/factionTokens';

import type { TableSession, TableProjection } from '../../db/tabletop/TableSession';
import { PointerSessionContext, usePointerSession } from '../../widgets/tabletop/PointerSessionContext';
import { TABLE_PLATE_BOUNDS } from '../../widgets/tabletop/tablePlateGeometry';
import { useTablePointerRay } from '../../widgets/tabletop/useTablePointerRay';
import { PieceImage, pieceName } from '../hand/HandPiece';
import { ModeToggle } from '../panels/battlePlan/parts';
import { planLocks, supportMatters } from '../panels/battlePlan/planView';
import { KeyboardSpicePlacement } from '../spice/KeyboardSpicePlacement';
import { SpiceBankDrag } from '../spice/SpiceBankDrag';
import { SPICE_RESERVE_DROP } from '../spice/spiceReserveDrop';
import type { SpiceReserveDrop } from '../spice/spiceReserveDrop';
import { playUiScale } from '../table/playUiScale';
import { tableDropPosition } from '../table/tableDropPosition';
import { offersActions } from '../table/tableFactions';
import { BattleBeacon } from './BattleBeacon';
import styles from './BattleControls.module.css';
import { battleCapsuleY, headerInset } from './battlePlacement';
import { useBattlePlanOpener } from './BattlePlanHint';

type Props = { client: TableSession; table: TableProjection };
type Outcome = NonNullable<NonNullable<PublicBattle['sides'][number]>['choice']>;
export const OUTCOME_LABELS: Readonly<Record<Outcome, string>> = {
  left: 'Left side won',
  none: 'No winner',
  right: 'Right side won',
};
export type FactionArtwork = TableProjection['snapshot']['factionArtwork'];
export type FactionNames = TableProjection['state']['factionNames'];
/* A real game keys factions by their Convex ids, so every battle label reads the roster's name and keeps the id only when the roster has none. */
export function rosterName(factionId: string, names: FactionNames) {
  return names[factionId] ?? factionId;
}
type WheelProps = {
  artwork?: FactionArtwork;
  plan: BattlePlan;
  factionId: string;
  factionName: string;
  client?: TableSession;
  active?: Set<string>;
};
export function factionArtwork(factionId: string, artwork?: FactionArtwork) {
  return artwork?.[factionId] ?? factionTokenFixtures[factionId === 'atreides' ? 'atreides' : 'harkonnen'];
}
function visiblePiece(piece: TablePiece, active?: Set<string>) {
  return !active || active.has(piece.id);
}
/* A piece on a wheel, as a button so its name reads the same whether it can be carried or not. */
function WheelPiece({
  piece,
  style,
  onPointerDown,
}: {
  piece: TablePiece;
  style?: CSSProperties;
  onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => void;
}) {
  return (
    <Button
      variant="transparent"
      h="auto"
      p={0}
      styles={{ label: { height: 'auto' } }}
      style={style}
      className={styles.piece}
      aria-label={`Drag ${pieceName(piece)} onto table`}
      onPointerDown={onPointerDown}
    >
      <PieceImage piece={piece} />
    </Button>
  );
}
/* A wheel piece the viewer can carry onto the table; the pointer session belongs to a live table. */
function CarriedPiece({ piece, style }: { piece: TablePiece; style?: CSSProperties }) {
  const pointerSession = usePointerSession();
  return (
    <WheelPiece
      piece={piece}
      style={style}
      onPointerDown={(event) => {
        if (event.button !== 0) {
          return;
        }
        event.preventDefault();
        pointerSession.carry(event.nativeEvent, piece.id, 'whole');
      }}
    />
  );
}
/* A wheel piece, carried onto the table at a live table; a past battle's wheel only shows it. */
/* A viewer who cannot handle the table, such as an observer, sees the revealed piece itself, not a drag button greyed out. */
function DraggablePiece({ piece, client, style }: { piece: TablePiece; client?: TableSession; style?: CSSProperties }) {
  return client ? (
    <CarriedPiece piece={piece} style={style} />
  ) : (
    <div className={styles.face} style={style}>
      <PieceImage piece={piece} />
    </div>
  );
}
/* The plan's capable troops as the wheel shows them, each dressed in the faction's own troop artwork. */
export function wheelTroops(
  plan: BattlePlan,
  factionId: string,
  background: ReturnType<typeof factionArtwork>['background'],
  retained: NonNullable<FactionArtwork>[string] | undefined
) {
  const retainedFaces = retained && new Map(troopBattleFaces(retained.troops).map((entry) => [entry.id, entry.face]));
  return plan.faces
    .filter((face) => face.capable)
    .flatMap((face) => {
      const troop = plan.troops.find((entry) => entry.faceId === face.id);
      const authored = retainedFaces?.get(face.id);
      /* Real games never borrow a fixture house's troop artwork; a captured face is found by its identity, not its name. */
      if (retainedFaces && !authored) {
        return [];
      }
      return [
        {
          id: face.id,
          name: face.name,
          dialed: troop?.dialed ?? 0,
          undialed: troop?.undialed ?? 0,
          artwork: {
            background,
            image:
              authored?.image ??
              (factionId === 'atreides' ? '/vector/troop/atreides.svg' : '/vector/troop/harkonnen.svg'),
            star: authored?.star,
            hue: authored?.hue,
            striped: authored?.striped,
          },
        },
      ];
    });
}
/** Play owns piece visibility, pointer sessions and the Motion verdict; the asset owns the wheel artwork. */
export function BattleWheel({ plan, factionId, factionName, client, active, artwork }: WheelProps) {
  const leaders = plan.pieces.filter((piece) => plan.leaderIds.includes(piece.id) && visiblePiece(piece, active));
  const motion = useMotionAllowed();
  const retained = artwork?.[factionId];
  const { background } = factionArtwork(factionId, artwork);
  return (
    <BattleWheelAsset
      state="revealed"
      motion={motion}
      className={styles.wheel}
      label={`${factionName} plan, troop strength ${plan.strength}, ${plan.spice} spice`}
      background={background}
      strength={plan.strength}
      spice={plan.dialing === 'basic' ? undefined : plan.spice}
      support={!dialsFlat(plan.dialing)}
      adjustment={plan.adjustment}
      troops={wheelTroops(plan, factionId, background, retained)}
      cards={plan.pieces
        .filter((piece) => plan.cardIds.includes(piece.id) && visiblePiece(piece, active))
        .map((piece) => (
          <DraggablePiece key={piece.id} piece={piece} client={client} />
        ))}
      leaders={leaders.map((leader) => (
        <DraggablePiece key={leader.id} piece={leader} client={client} />
      ))}
    />
  );
}

/** Max or Custom support, in the Battle plan panel's title bar while the viewer has a plan. */
export function BattleModeToggle({ client, table }: Props) {
  const { battle, battlePlan: plan, spiceReserve: reserve } = table.snapshot;
  if (!plan || !battle || !reserve) {
    return null;
  }
  /* Only Advanced spice dialing supports troops one by one; every other mechanism has no support to choose. */
  if (dialsFlat(plan.dialing)) {
    return null;
  }
  const own = battle.sides.find((side) => side?.factionId === reserve.factionId);
  return (
    <ModeToggle
      mode={plan.mode}
      disabled={
        planLocks({ plan, stage: battle.stage, ready: own?.ready ?? false, canAct: table.canHandleTable }).dialLocked
      }
      free={!supportMatters(plan)}
      onChange={(mode) => client.editBattlePlan({ mode })}
    />
  );
}

type Placement = { anchor: [number, number]; capsule: [number, number] };
const UNPLACED: Placement = { anchor: [0, 0], capsule: [0, 0] };
/* Equal as their JSON would be, so a placement that cannot be projected counts as unchanged too. */
function sameCoordinate(before: number, next: number) {
  return before === next || (Number.isNaN(before) && Number.isNaN(next));
}
function samePlacement(before: Placement, next: Placement) {
  return (
    sameCoordinate(before.anchor[0], next.anchor[0]) &&
    sameCoordinate(before.anchor[1], next.anchor[1]) &&
    sameCoordinate(before.capsule[0], next.capsule[0]) &&
    sameCoordinate(before.capsule[1], next.capsule[1])
  );
}
function battlePlacement(
  battleAnchor: PublicBattle['anchor'],
  camera: Camera,
  size: { width: number; height: number },
  canvas: HTMLCanvasElement
): Placement {
  const projected = new Vector3(...battleAnchor).project(camera);
  const anchor: [number, number] = [
    Math.round(((projected.x + 1) * size.width) / 2),
    Math.round(((1 - projected.y) * size.height) / 2),
  ];
  return {
    anchor,
    capsule: [size.width / 2, battleCapsuleY(anchor[1], size.height, headerInset(canvas), playUiScale())],
  };
}
function useBattlePlacement(battle: PublicBattle | null | undefined) {
  const { camera, size, renderer } = useThree();
  const [placement, place] = useReducer(
    (before: Placement, next: Placement) => (samePlacement(before, next) ? before : next),
    UNPLACED
  );
  /* The placement last sent, so a frame that leaves it where it was sends nothing. */
  const placed = useRef(UNPLACED);
  useFrame(() => {
    if (!battle) {
      return;
    }
    const next = battlePlacement(battle.anchor, camera, size, renderer.domElement);
    if (!samePlacement(placed.current, next)) {
      placed.current = next;
      place(next);
    }
  });
  return placement;
}
/* The plate reaches past the board to the card bays and shelves, and a hand piece may land anywhere on it. */
function onTablePlate([x, , z]: Vector3Tuple) {
  const { minX, maxX, minZ, maxZ } = TABLE_PLATE_BOUNDS;
  return x >= minX && x <= maxX && z >= minZ && z <= maxZ;
}
async function sendDrop(client: TableSession, event: DragEvent, position: Vector3Tuple) {
  const pieceId = event.dataTransfer?.getData('application/dune-hand');
  if (pieceId && onTablePlate(position)) {
    client.command({ kind: 'hand-play', pieceId, position });
  }
}
/** Marks a battle at a table point; the game names it for the territory under it. */
function markBattle(client: TableSession, position: Vector3Tuple) {
  if (client.getTable()?.canHandleTable) {
    client.command({ kind: 'battle-start', anchor: position });
  }
}
function useInventoryDrop({ client, table }: Props) {
  const { camera, renderer } = useThree();
  const pointerRay = useTablePointerRay();
  useEffect(() => {
    const canvas = renderer.domElement;
    const over = (event: DragEvent) => event.preventDefault();
    const drop = (event: DragEvent) => {
      event.preventDefault();
      if (!table.canHandleTable) {
        return;
      }
      const position = tableDropPosition(event, canvas, camera);
      if (position) {
        void sendDrop(client, event, position).catch(() => {
          /* A failed geometry load leaves the marker available for another drop. */
        });
      }
    };
    const withdraw = (event: Event) => {
      const detail = (event as CustomEvent<SpiceReserveDrop>).detail;
      if (!client.getTable()?.canHandleTable) {
        return;
      }
      const position = tableDropPosition(detail, canvas, camera);
      if (!position || !onTablePlate(position)) {
        return;
      }
      /* Let go over a faction's token, the spice asks Bribe or Payment first, as carried spice does. */
      const pointer = { x: detail.clientX, y: detail.clientY, ray: pointerRay(detail.clientX, detail.clientY) };
      if (client.offerSpiceFromReserve(detail.amount, position, pointer)) {
        return;
      }
      detail.commandId = client.command({ kind: 'reserve-withdraw', amount: detail.amount, position });
    };
    canvas.addEventListener('dragover', over);
    canvas.addEventListener('drop', drop);
    canvas.addEventListener(SPICE_RESERVE_DROP, withdraw);
    return () => {
      canvas.removeEventListener('dragover', over);
      canvas.removeEventListener('drop', drop);
      canvas.removeEventListener(SPICE_RESERVE_DROP, withdraw);
    };
  }, [camera, renderer, client, table.canHandleTable, pointerRay]);
}
/* `openPlan` opens the closed Battle plan panel for a player who has taken a side (#2984). */
type ActiveProps = Props & { battle: PublicBattle; own: number; openPlan?: (() => void) | null };
function OutcomeButton({ client, table, battle, own, outcome }: ActiveProps & { outcome: Outcome }) {
  return (
    <Button
      size="xs"
      className={outcome === 'none' ? undefined : styles.outcome}
      data-outcome={outcome}
      aria-label={OUTCOME_LABELS[outcome]}
      color="brand"
      variant={own >= 0 && battle.sides[own]?.choice === outcome ? 'filled' : 'default'}
      disabled={!table.canHandleTable || own < 0}
      onClick={() => client.command({ kind: 'battle-outcome', battleId: battle.id, outcome })}
    >
      {outcome === 'none' ? 'No winner' : outcome === 'left' ? 'Left won' : 'Right won'}
    </Button>
  );
}
/* One button ends the battle at both stages it is offered in: before the reveal it cancels, after it the battle is resolved. */
function CancelBattleButton({
  client,
  table,
  battle,
  size,
  variant,
  className,
  fullWidth,
  'data-half': half,
  shortLabel,
}: ActiveProps &
  Pick<ButtonProps, 'size' | 'variant' | 'className' | 'fullWidth'> & { 'data-half'?: 'right'; shortLabel?: string }) {
  const label = battle.stage === 'revealed' ? 'Resolve battle' : 'Cancel battle';
  return (
    <Button
      data-half={half}
      /* Beside Battle plan the whole label does not fit, so a shorter one shows and the name keeps the whole (Norbert, 2026-11-17). */
      aria-label={shortLabel ? label : undefined}
      size={size}
      variant={variant}
      className={className}
      fullWidth={fullWidth}
      disabled={!table.canHandleTable}
      onClick={() => client.command({ kind: 'battle-cancel', battleId: battle.id })}
    >
      {shortLabel ?? label}
    </Button>
  );
}
/* Ending a battle or calling its winner is a seated player's; an observer is shown none of it, not even greyed. */
function BattleActions(props: ActiveProps) {
  const { battle } = props;
  if (!offersActions(props.table)) {
    return null;
  }
  if (battle.stage === 'preparing') {
    if (props.openPlan && props.own >= 0) {
      return (
        <>
          <Button
            size="xs"
            className={styles.outcome}
            color="cta"
            aria-label="Open battle plan"
            onClick={props.openPlan}
          >
            Battle plan
          </Button>
          <CancelBattleButton
            {...props}
            size="xs"
            className={styles.cancel}
            variant="default"
            data-half="right"
            shortLabel="Cancel"
          />
        </>
      );
    }
    return <CancelBattleButton {...props} size="xs" className={styles.cancel} variant="default" fullWidth />;
  }
  if (battle.stage !== 'revealed') {
    return null;
  }
  return (
    <>
      <OutcomeButton {...props} outcome="left" />
      <OutcomeButton {...props} outcome="right" />
    </>
  );
}
/* After one side calls a winner, the battle stays open until the other side agrees; this says who it waits on. */
function waitingOn({ battle, table, own }: ActiveProps) {
  const called = battle.sides.findIndex((side) => side?.choice);
  if (called < 0 || own < 0) {
    return null;
  }
  const other = battle.sides[own === 0 ? 1 : 0]!;
  const names = snapshotFactionLabels(table.snapshot);
  /* Once the other side has called too, their call is the news: the two calls differ, or the battle would have settled. */
  if (!other.choice) {
    return `Waiting for ${rosterName(other.factionId, names)} to agree`;
  }
  const call = OUTCOME_LABELS[other.choice];
  return `${rosterName(other.factionId, names)} says ${call.toLowerCase()}`;
}
function BattleCentre(props: ActiveProps) {
  if (props.battle.stage === 'revealed') {
    if (!offersActions(props.table)) {
      /* A recalled battle that settled with no winner says so once, between the wheels; a winner's call sits under its own wheel. */
      const recalled = props.battle.id !== props.table.snapshot.battle?.id;
      return recalled && !props.battle.sides.some((side) => side?.choice) ? (
        <Text className={styles.choice} size="xs">
          {OUTCOME_LABELS.none}
        </Text>
      ) : null;
    }
    /* Anyone seated can end a revealed battle; it settles with the winner a side called, unless the sides called different winners. */
    const waiting = waitingOn(props);
    return (
      <Stack gap={4} align="center">
        {waiting && (
          <Text size="xs" ta="center" maw={140} aria-live="polite">
            {waiting}
          </Text>
        )}
        <OutcomeButton {...props} outcome="none" />
        <LabeledAction
          size="compact-xs"
          icon={<Check size={14} />}
          className={styles.resolve}
          disabledReason={props.table.canHandleTable ? undefined : 'The table is unavailable.'}
          onClick={() => props.client.command({ kind: 'battle-cancel', battleId: props.battle.id })}
        >
          Resolve battle
        </LabeledAction>
      </Stack>
    );
  }
  if (props.battle.stage !== 'countdown') {
    return null;
  }
  return <BattleCountdown client={props.client} />;
}
/* The seconds left re-render on their own each second; the battle around them waits for the table to change. */
function BattleCountdown({ client }: { client: TableSession }) {
  const seconds = useSyncExternalStore(
    client.subscribeBattleCountdown,
    client.getBattleCountdownSeconds,
    client.getBattleCountdownSeconds
  );
  return (
    <Text size="xl" fw={700} role="timer">
      {seconds}
    </Text>
  );
}
/*
 * Parts revealed early lie on the closed wheel exactly where the reveal will draw them: the layer shares the revealed
 * wheel's 170 px frame and zoom steps, so cards fan above it, the dial's number sits in the strength slot and the
 * leader in the leader slot. The closed wheel underneath stays the asset's own, readiness ring included.
 */
function EarlyRevealWheel({
  early,
  factionName,
  children,
}: {
  early: DisclosedPlan;
  factionName: string;
  children: ReactNode;
}) {
  const { leaders = [], dial, cards } = early;
  const motion = useMotionAllowed();
  return (
    <div className={styles.early}>
      {children}
      <div className={clsx(styles.wheel, styles.earlyLayer)} data-motion={motion ? 'ok' : 'reduce'}>
        {cards.length ? (
          <ul className={styles.earlyCards} aria-label={`${factionName} cards revealed early`}>
            {cards.map((piece, index) => {
              const offset = index - (cards.length - 1) / 2;
              return (
                <li
                  key={piece.id}
                  className={styles.earlyCard}
                  style={{ transform: `translateX(calc(-50% + ${offset * 32}px)) rotate(${offset * 14}deg)` }}
                >
                  <PieceImage piece={piece} />
                </li>
              );
            })}
          </ul>
        ) : null}
        {dial ? (
          <div
            className={styles.earlyDial}
            role="img"
            aria-label={`${factionName} dial revealed early: ${dial.strength}`}
          >
            <span>{dial.strength}</span>
            <small>Strength</small>
          </div>
        ) : null}
        {leaders.map((leader, index) => (
          <div
            key={leader.id}
            className={styles.earlyLeader}
            style={index ? { translate: `${-index * 10}px ${-index * 8}px`, zIndex: -index } : undefined}
            aria-label={`${factionName} leader revealed early`}
            role="group"
          >
            <PieceImage piece={leader} />
          </div>
        ))}
      </div>
    </div>
  );
}
function SideContents({
  client,
  table,
  battle,
  own,
  index,
  active,
}: ActiveProps & { index: 0 | 1; active?: Set<string> }) {
  const side = battle.sides[index];
  const motion = useMotionAllowed();
  const hint = useId();
  const names = snapshotFactionLabels(table.snapshot);
  if (battle.revealed) {
    return (
      <BattleWheel
        plan={battle.revealed[index]}
        factionId={side!.factionId}
        factionName={rosterName(side!.factionId, names)}
        artwork={table.snapshot.factionArtwork}
        client={table.canHandleTable ? client : undefined}
        active={active}
      />
    );
  }
  const early = battle.disclosed?.[index];
  if (side) {
    const name = rosterName(side.factionId, names);
    const closed = (
      <BattleWheelAsset
        state="unrevealed"
        motion={motion}
        label={`${name}, ${index === 0 ? 'left side, aggressor' : 'right side'}, ${side.ready ? 'Ready' : 'Preparing'}`}
        artwork={factionArtwork(side.factionId, table.snapshot.factionArtwork)}
        ready={side.ready}
      />
    );
    if (early && (early.leaders?.length || early.dial || early.cards.length)) {
      return (
        <EarlyRevealWheel early={early} factionName={name}>
          {closed}
        </EarlyRevealWheel>
      );
    }
    return closed;
  }
  /* An observer cannot claim a side, so the empty side says only that it is open. */
  if (!offersActions(table)) {
    return (
      <Group justify="center" align="center" className={styles.claim}>
        <Text size="xs" c="dimmed">
          Open side
        </Text>
      </Group>
    );
  }
  return (
    <Button
      className={styles.claim}
      aria-label={index ? 'Claim right side' : 'Claim left side'}
      aria-describedby={index ? undefined : hint}
      classNames={{ label: styles.claimLabel }}
      variant="default"
      disabled={!table.canHandleTable || own >= 0}
      onClick={() => client.command({ kind: 'battle-claim', battleId: battle.id, side: index })}
    >
      {index ? (
        'Claim right'
      ) : (
        /* The left side is the aggressor's, which a tie normally favours; nothing else on the table says so. */
        <>
          <span>Claim left</span>
          <span id={hint} className={styles.claimNote}>
            Aggressor, normally wins ties
          </span>
        </>
      )}
    </Button>
  );
}
/*
 * The sides claimed while the panel was up, until their token has dropped in: a side whose claim this page saw arrive,
 * not one already taken when the panel opened, and only for the drop itself, so later changes inside it do not replay it.
 */
function useClaimDrops(battle: PublicBattle) {
  const motion = useMotionAllowed();
  const claimed = battle.sides.map(Boolean);
  const [seen, setSeen] = useState({ claimed, motion, dropping: [] as number[] });
  /* With motion off no drop plays, so nothing would clear its mark: a claim then is not kept to drop later. */
  const arrived = motion ? claimed.flatMap((now, index) => (now && !seen.claimed[index] ? [index] : [])) : [];
  if (claimed.some((now, index) => now !== seen.claimed[index]) || motion !== seen.motion) {
    setSeen({
      claimed,
      motion,
      dropping: motion ? [...seen.dropping.filter((index) => claimed[index]), ...arrived] : [],
    });
  }
  /* A drop that lands clears its side's mark; one cut short by motion turning off, or by the claim going, is cleared above. */
  const settled = (index: number, animation: string) => {
    if (animation.includes('claim-drop')) {
      setSeen((before) => ({ ...before, dropping: before.dropping.filter((other) => other !== index) }));
    }
  };
  return {
    dropping: (index: number) => motion && (seen.dropping.includes(index) || arrived.includes(index)),
    settled,
  };
}
function BattleSides(props: ActiveProps) {
  const { battle, table } = props;
  const claims = useClaimDrops(battle);
  /* Only the live battle marks its pieces on the table; one a recall shows again draws every piece from its saved plans. */
  const active =
    battle.id === table.snapshot.battle?.id
      ? new Set(
          table.snapshot.table.pieces.filter((piece) => piece.battleOverlay === battle.id).map((piece) => piece.id)
        )
      : undefined;
  return (
    <Group justify="space-between" wrap="nowrap" gap="sm" pos="relative">
      {([0, 1] as const).map((index) => {
        const side = battle.sides[index];
        return (
          <div
            className={styles.side}
            key={index}
            data-claimed-now={claims.dropping(index) || undefined}
            onAnimationEnd={(event) => claims.settled(index, event.animationName)}
          >
            <SideContents {...props} index={index} active={active} />
            {side?.choice && (
              <Text className={styles.choice} size="xs">
                {OUTCOME_LABELS[side.choice]}
              </Text>
            )}
          </div>
        );
      })}
      <div className={styles.centre}>
        <BattleCentre {...props} />
      </div>
    </Group>
  );
}
/*
 * The panel's pointer grows from the panel down to the marker once the panel has sprung up.
 * The callout mounts with its battle, so the reach starts with it; it grows again when motion is turned back on, as the panel's
 * own spring does, and stands at full reach as soon as motion is off.
 */
function usePointerReach() {
  const motion = useMotionAllowed();
  const [run, setRun] = useState({ motion, count: motion ? 1 : 0 });
  const [reach, setReach] = useState(motion ? 0 : 1);
  if (run.motion !== motion) {
    setRun({ motion, count: motion ? run.count + 1 : run.count });
    /* Motion turned back on grows the pointer again from nothing, rather than showing it whole until the first frame. */
    if (motion) {
      setReach(0);
    }
  }
  useEffect(() => {
    if (!run.motion) {
      return;
    }
    const start = performance.now() + 140;
    let frame = 0;
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / 200));
      setReach(1 - (1 - t) ** 3);
      if (t < 1) {
        frame = requestAnimationFrame(step);
      }
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [run]);
  return motion ? reach : 1;
}
function BattleCallout({ client, table, battle, placement }: Props & { battle: PublicBattle; placement: Placement }) {
  const pointerSession = usePointerSession();
  const canvas = useThree((state) => state.renderer.domElement);
  const { anchor, capsule } = placement;
  const faction = table.snapshot.spiceReserve?.factionId;
  const own = faction ? battle.sides.findIndex((side) => side?.factionId === faction) : -1;
  /* The callout draws in its own root, which no context reaches, so the opener is read here and handed down. */
  const props = { client, table, battle, own, openPlan: useBattlePlanOpener() };
  const reach = usePointerReach();
  /* Html reads its position only in its own frame and the table draws on demand, so the capsule is projected in that frame: `capsule` from state commits after the frame that computed it, and Html would not read it until something else asked for a frame. */
  return (
    <Html
      position={battle.anchor}
      center
      zIndexRange={[10, 0]}
      calculatePosition={(_, camera, size) => battlePlacement(battle.anchor, camera, size, canvas).capsule}
    >
      <PointerSessionContext value={pointerSession}>
        <DarkSchemeIsland>
          <div
            className={styles.callout}
            data-battle-stage={battle.stage}
            data-pointer={anchor[1] < capsule[1] ? 'above' : 'below'}
          >
            <CalloutSurface
              pointer={[anchor[0] - capsule[0], anchor[1] - capsule[1]]}
              reach={reach}
              actions={
                <Group className={styles.actions} gap={4} justify="space-between" wrap="nowrap">
                  <BattleActions {...props} />
                </Group>
              }
            >
              <BattleSides {...props} />
            </CalloutSurface>
          </div>
        </DarkSchemeIsland>
      </PointerSessionContext>
    </Html>
  );
}
type BattleResult = NonNullable<TableProjection['snapshot']['battleResults']>[number];
/*
 * A settled battle drawn as the table revealed it, for a recall: both wheels in the callout pointing at its territory,
 * with the winner's call under its wheel, or No winner once between them. The result keeps no side's own call, so no other call shows.
 * A recall plays back, so the callout offers no controls.
 */
function settledReveal(result: BattleResult): PublicBattle {
  const choice = (index: 0 | 1) => (result.outcome === (index ? 'right' : 'left') ? result.outcome : null);
  return {
    id: result.id,
    anchor: result.anchor,
    territory: result.territory,
    stage: 'revealed',
    sides: [
      { factionId: result.factions[0], ready: true, choice: choice(0) },
      { factionId: result.factions[1], ready: true, choice: choice(1) },
    ],
    deadline: null,
    revealed: result.plans,
  };
}
/** The reveal of the battle a recalled checkpoint settled, read-only, where the battle was fought (#2985). */
export function RecalledBattleScene({ result, ...props }: Props & Readonly<{ result: BattleResult }>) {
  const battle = settledReveal(result);
  const placement = useBattlePlacement(battle);
  return <BattleCallout key={battle.id} {...props} battle={battle} placement={placement} />;
}
/**
 * The scene owns pointer projection;
 * every drop remains an intent sent to the game authority.
 * The territory under the carried marker goes out through `onMarkerTerritory`, for the page to light.
 */
export function BattleScene({
  onMarkerTerritory,
  ...props
}: Props & Readonly<{ onMarkerTerritory?: (territoryId: string | null) => void }>) {
  const battle = props.table.snapshot.battle;
  const placement = useBattlePlacement(battle);
  useInventoryDrop(props);
  return (
    <>
      <KeyboardSpicePlacement {...props} />
      <SpiceBankDrag {...props} />
      <BattleBeacon
        table={props.table}
        battle={battle}
        onDrop={(position) => markBattle(props.client, position)}
        onHover={onMarkerTerritory}
      />
      {/* Keyed by the battle, so a battle that replaces another builds up as its own. */}
      {battle ? <BattleCallout key={battle.id} {...props} battle={battle} placement={placement} /> : null}
    </>
  );
}
