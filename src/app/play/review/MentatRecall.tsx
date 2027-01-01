/* oxlint-disable-next-line no-restricted-imports -- The tutorial waits for this spinner by its label, so it stays a labelled Loader. */
import { Loader, Stack, Text } from '@mantine/core';
import { recallConversation } from '@shared/play/conversations';
import {
  HIDDEN_ZONE_DEPTH,
  HIDDEN_ZONE_MIN_SCALE,
  HIDDEN_ZONE_WIDTH,
  hiddenZoneFootprint,
  hiddenZonePieces,
} from '@shared/play/hiddenZone';
import type { TablePiece } from '@shared/play/model';
import { HIDDEN_ZONE_TURNS } from '@shared/play/schema';
import { EmptyNote } from '@ui/content/EmptyNote';
import { LabeledAction } from '@ui/control/LabeledAction';
import { RotateCcw } from 'lucide-react';
import { useId } from 'react';

import type { TableProjection, TableSession } from '@db/tabletop/TableSession';
import { useMotionAllowed } from '@app/styles/motion';
import { PieceArtwork } from '@app/widgets/tabletop/PieceArtwork';

import type { CompassTable } from '../compass/compassTable';
import { ConnectedConversationPanel } from '../panels/chat/useConversationPanel';
import { HandPanel } from '../panels/hand/HandPanel';
import { PANEL_INFO } from '../panels/panelInfo';
import { KeyboardShortcutsPanel } from '../panels/shortcuts/KeyboardShortcutsPanel';
import { SpiceReservePanel } from '../panels/spice/SpiceReservePanel';
import { CheckpointPicker } from './CheckpointPicker';
import styles from './MentatRecall.module.css';

/** Whether the checkpoint a running recall shows has arrived: the reveal and the recalled inventories wait on the same thing. */
function recallLoaded(table: TableProjection, current: NonNullable<TableProjection['review']>['current']) {
  return !table.historyPending && current !== null && table.playback?.step === current.step;
}

/** The battle a recalled checkpoint settled, once that checkpoint has loaded: the table shows its reveal again where it was fought (#2985). */
export function recalledBattle(table: TableProjection) {
  const review = table.review;
  const current = review?.current;
  if (!review || !current || current.startedAt === null || !recallLoaded(table, current)) {
    return undefined;
  }
  const moment = review.checkpoints.find((checkpoint) => checkpoint.step === current.step)?.moment;
  /* The game keeps its settled battles newest first, so the one this checkpoint saved leads the list. */
  return moment === 'battle' ? table.snapshot.battleResults?.[0] : undefined;
}

/** The shared checkpoint and private recorded inventories, with no mutation controls in their rendering. */
export function mentatRecall(client: TableSession, table: TableProjection): CompassTable['recall'] {
  const review = table.review;
  const current = review?.current;
  if (!review || !current || current.startedAt === null) {
    return undefined;
  }
  const loading = !recallLoaded(table, current);
  const failed = loading && !table.historyPending;
  const failure = client.getSnapshot().error ?? 'The selected checkpoint is not loaded.';
  /*
   * While the next checkpoint loads, the inventories keep the last one recalled, faded, rather than blinking to a spinner (#2991).
   * Before any checkpoint arrived, or when this one failed, there is nothing right to show, so the spinner stays.
   */
  const stepping = loading && !failed && table.playback !== null;
  const inventory = (side: boolean) =>
    loading && !stepping ? (
      <Loader size="sm" aria-label="Loading recalled inventory" />
    ) : stepping && table.snapshot.hand !== undefined ? (
      <div className={styles.stale} aria-busy="true">
        <FrozenInventory
          hand={table.snapshot.hand}
          order={table.snapshot.handOrder ?? []}
          side={side}
          balance={table.snapshot.spiceReserve?.balance}
        />
      </div>
    ) : table.snapshot.hand === undefined ? (
      <Text size="sm">Private contents are unavailable for this checkpoint and seat.</Text>
    ) : (
      <FrozenInventory
        hand={table.snapshot.hand}
        order={table.snapshot.handOrder ?? []}
        side={side}
        balance={table.snapshot.spiceReserve?.balance}
      />
    );
  return {
    id: current.id,
    context: current.context,
    loading,
    stepping,
    seated: Boolean(review.seat),
    chat: review.seat
      ? {
          unread:
            client
              .getSnapshot()
              .conversations.summaries.find((entry) => entry.peerId === recallConversation(current.id))?.unread ?? 0,
        }
      : undefined,
    panels: [
      {
        key: 'recall-history',
        label: 'Shared history',
        topic: 'turn',
        description: 'Changing the checkpoint moves everyone. Your camera and panel layout are personal.',
        content: (
          <Stack gap="sm">
            {failed ? (
              <Stack gap="xs">
                <Text size="sm" role="alert">
                  {failure}
                </Text>
                <LabeledAction size="xs" icon={<RotateCcw size={14} />} onClick={client.retryRecall}>
                  Retry checkpoint
                </LabeledAction>
              </Stack>
            ) : (
              loading && (
                <Text size="sm" role="status">
                  Loading the selected checkpoint...
                </Text>
              )
            )}
            {review.seat ? (
              <CheckpointPicker
                checkpoints={review.checkpoints}
                value={current.step}
                onChange={(step) => client.command({ kind: 'review-seek', reviewId: current.id, step })}
              />
            ) : (
              <Text size="sm">{current.context}. A seated player can change the shared checkpoint.</Text>
            )}
          </Stack>
        ),
      },
      ...(review.seat
        ? [
            {
              key: 'hand',
              label: 'Your recalled hand',
              topic: 'hand' as const,
              description: `Your seat's items at ${current.context}. Frozen and visible only to this seat.`,
              content: inventory(false),
            },
            {
              key: 'hidden-zone',
              label: 'Your recalled private side table',
              topic: 'hiddenZone' as const,
              description: `Your seat's items at ${current.context}. Frozen and visible only to this seat.`,
              content: inventory(true),
            },
            {
              key: 'recall-chat',
              label: 'Recall chat',
              topic: 'planet' as const,
              description:
                'This chat is separate from table chat. All messages and drafts disappear when this recall closes.',
              fill: true,
              content: (
                <ConnectedConversationPanel key={current.id} client={client} peerId={recallConversation(current.id)} />
              ),
            },
          ]
        : []),
      /* The keys still steer the camera and ping during a recall, so the shortcuts panel stays within reach; nothing is held or bid on in a recall. */
      { ...PANEL_INFO.shortcuts, content: <KeyboardShortcutsPanel /> },
    ],
  };
}

function FrozenInventory({
  hand,
  order,
  side,
  balance,
}: Readonly<{ hand: TablePiece[]; order: readonly string[]; side: boolean; balance?: number }>) {
  if (!side) {
    return (
      <Stack gap="lg">
        {balance !== undefined && <SpiceReservePanel isFrozen balance={balance} hiddenHeading />}
        <HandPanel isFrozen pieces={orderedHand(hand, order)} />
      </Stack>
    );
  }
  const pieces = hiddenZonePieces(hand);
  const layout = sideTableLayout(pieces);
  return (
    <Stack gap="sm">
      {pieces.length === 0 ? (
        <EmptyNote>Nothing was here at this checkpoint.</EmptyNote>
      ) : (
        <div className={styles.inventoryScroll}>
          <div className={styles.sideTable} style={layout.size}>
            {pieces.map((piece, index) => (
              <FrozenPiece key={piece.id} piece={piece} placement={layout.placements[index]!} />
            ))}
          </div>
        </div>
      )}
    </Stack>
  );
}

function orderedHand(hand: readonly TablePiece[], order: readonly string[]) {
  const positions = new Map(order.map((id, index) => [id, index]));
  return hand
    .filter((piece) => !piece.hiddenZone)
    .sort((a, b) => (positions.get(a.id) ?? Infinity) - (positions.get(b.id) ?? Infinity));
}

function sideTableLayout(pieces: readonly TablePiece[]) {
  const placements = pieces.map((piece) => {
    const footprint = hiddenZoneFootprint(piece);
    const width = footprint.width * HIDDEN_ZONE_MIN_SCALE;
    const height = footprint.depth * HIDDEN_ZONE_MIN_SCALE;
    const { x, y, turn = 0 } = piece.hiddenZone!;
    const angle = (turn * 2 * Math.PI) / HIDDEN_ZONE_TURNS;
    return {
      x: x * HIDDEN_ZONE_WIDTH * HIDDEN_ZONE_MIN_SCALE,
      y: y * HIDDEN_ZONE_DEPTH * HIDDEN_ZONE_MIN_SCALE,
      width,
      height,
      angle,
      halfWidth: (Math.abs(Math.cos(angle)) * width + Math.abs(Math.sin(angle)) * height) / 2,
      halfHeight: (Math.abs(Math.sin(angle)) * width + Math.abs(Math.cos(angle)) * height) / 2,
    };
  });
  const left = Math.min(0, ...placements.map((spot) => spot.x - spot.halfWidth));
  const top = Math.min(0, ...placements.map((spot) => spot.y - spot.halfHeight));
  const right = Math.max(
    HIDDEN_ZONE_WIDTH * HIDDEN_ZONE_MIN_SCALE,
    ...placements.map((spot) => spot.x + spot.halfWidth)
  );
  const bottom = Math.max(
    HIDDEN_ZONE_DEPTH * HIDDEN_ZONE_MIN_SCALE,
    ...placements.map((spot) => spot.y + spot.halfHeight)
  );
  return {
    placements: placements.map((spot) => ({ ...spot, x: spot.x - left, y: spot.y - top })),
    size: { width: right - left, height: bottom - top },
  };
}

type FrozenPlacement = ReturnType<typeof sideTableLayout>['placements'][number];

function frozenArtwork(piece: TablePiece) {
  const item = piece.items.at(-1);
  if (!item?.artwork) {
    return { source: undefined, name: piece.label };
  }
  const artwork = item.artwork;
  const visible = item.faceUp;
  return {
    source: visible ? (artwork.front ?? artwork.back) : artwork.back,
    name: visible ? (artwork.name ?? piece.label) : (artwork.backName ?? 'Face-down piece'),
  };
}

function FrozenPiece({ piece, placement }: Readonly<{ piece: TablePiece; placement: FrozenPlacement }>) {
  const { source, name } = frozenArtwork(piece);
  const { width, height } = placement;
  return (
    <figure
      className={styles.placed}
      style={
        placement && {
          left: placement.x,
          top: placement.y,
          width,
          height,
          transform: `translate(-50%, -50%) rotate(${placement.angle}rad)`,
        }
      }
    >
      <PieceArtwork piece={piece} src={source ?? null} name={name} width={width} height={height} />
    </figure>
  );
}

/** Persistent decoration crossfades with the mode while the same camera and board remain mounted. */
export function MentatRecallBackdrop({ active }: Readonly<{ active: boolean }>) {
  const id = useId();
  const motion = useMotionAllowed();
  return (
    <div className={styles.backdrop} data-active={active} data-motion={motion} aria-hidden="true">
      <div className={styles.tint} />
      <svg className={styles.pattern} width="100%" height="100%" focusable="false">
        <defs>
          <pattern id={id} width="300" height="125" patternUnits="userSpaceOnUse" patternTransform="rotate(-28)">
            {motion && active && (
              <animateTransform
                attributeName="patternTransform"
                type="translate"
                from="0 0"
                to="-300 0"
                dur="45s"
                repeatCount="indefinite"
                additive="sum"
              />
            )}
            <text x="12" y="60" fontSize="17" letterSpacing="3">
              MENTAT RECALL
            </text>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${id})`} />
      </svg>
    </div>
  );
}
