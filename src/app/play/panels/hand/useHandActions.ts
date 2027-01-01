import { factionTokenOf, factionTokenRingAngle } from '@shared/play/factionToken';
import { hiddenZoneView, nextHiddenZoneSpot } from '@shared/play/hiddenZone';
import type { HiddenZoneSpot } from '@shared/play/hiddenZone';
import type { TablePiece, Vector3Tuple } from '@shared/play/model';
import { PLAYER_RING_RADIUS } from '@shared/play/tableSettings';
import { useEffect, useMemo, useRef, useState } from 'react';

import { useMotionAllowed } from '@app/styles/motion';

import type { TableProjection, TableSession } from '../../../db/tabletop/TableSession';
import { useKeptList } from '../../table/keptList';
import { handGroups } from './handGroups';
import { useHandOrder } from './useHandOrder';

type Outgoing = Readonly<{ where: 'table' | 'side'; commandId?: string }>;

export type HandProps = Readonly<{ client: TableSession; table: TableProjection; hand: TablePiece[] }>;

/** The table point just outside the viewer's faction token, where a piece played "in front of me" goes; the room finds the clear spot. */
function frontOf(token: TablePiece | undefined): Vector3Tuple | null {
  if (!token) {
    return null;
  }
  const angle = factionTokenRingAngle(token.position);
  const reach = PLAYER_RING_RADIUS + 0.85;
  return [Math.cos(angle) * reach, 0.18, Math.sin(angle) * reach];
}

/* How long a piece takes to leave the hand before its command goes, so the eye follows where it went. */
const LEAVE_MS = 190;

/**
 * What the hand offers: its pieces sorted for reading, and each piece's actions from its right-click menu, which animate the piece out before their command goes.
 */
export function useHandActions({ client, table, hand }: HandProps) {
  const motion = useMotionAllowed();
  /* The pieces on their way out, and once sent, the command that takes them; a piece shows gone until the room refuses it. */
  const [outgoing, setOutgoing] = useState<ReadonlyMap<string, Outgoing>>(new Map());
  /* The pieces animating out, whose commands wait; unmounting sends them at once rather than dropping them. */
  const pending = useRef(new Map<number, () => unknown>());
  useEffect(
    () => () => {
      for (const [timer, send] of pending.current) {
        window.clearTimeout(timer);
        send();
      }
      pending.current.clear();
    },
    []
  );
  const factionId = table.snapshot.spiceReserve?.factionId ?? hand[0]?.owner ?? undefined;
  /* The hand as it stood while its pieces stay the same, so the shelves skip the table's other updates. */
  const order = useHandOrder(client, table, useKeptList(hand.filter((piece) => !piece.hiddenZone)));
  const inHand = order.pieces;
  const enabled = table.canHandleTable;

  /*
   * A piece first animates out of the hand, then its command goes, and it stays out while the room has not answered;
   * the room's hand then drops it, or a refusal brings it back. Without motion its command goes at once.
   */
  const leave = (piece: TablePiece, where: Outgoing['where'], send: () => string | undefined) => {
    if (!motion) {
      send();
      return;
    }
    setOutgoing((current) => new Map(current).set(piece.id, { where }));
    const timer = window.setTimeout(() => {
      pending.current.delete(timer);
      const commandId = send();
      setOutgoing((current) => {
        const next = new Map(current);
        if (commandId) {
          next.set(piece.id, { where, commandId });
        } else {
          next.delete(piece.id);
        }
        return next;
      });
    }, LEAVE_MS);
    pending.current.set(timer, send);
  };
  /*
   * The room's answer may leave the table as it was, so nothing here would render again: each update the session
   * emits drops the pieces whose command it has answered, so a refused piece comes back.
   */
  const answered = [...outgoing.values()].some((entry) => entry.commandId);
  useEffect(() => {
    if (!answered) {
      return undefined;
    }
    const stop = client.subscribe(() =>
      setOutgoing((current) => {
        const next = new Map([...current].filter(([, entry]) => !entry.commandId || client.awaiting(entry.commandId)));
        return next.size === current.size ? current : next;
      })
    );
    return () => {
      stop();
    };
  }, [client, answered]);
  const leaving = (piece: TablePiece) => {
    const entry = outgoing.get(piece.id);
    return entry && (!entry.commandId || client.awaiting(entry.commandId)) ? entry.where : undefined;
  };
  /* A piece dragged out of the hand to the side-table, whose command has gone: it shows gone until the room answers. */
  const left = (piece: TablePiece, commandId: string) =>
    setOutgoing((current) => new Map(current).set(piece.id, { where: 'side', commandId }));
  /* Found first and read after, so the point stays the same while the token stays where it is. */
  const token = factionId ? factionTokenOf(table.snapshot.table.pieces, factionId) : undefined;
  const front = useMemo(() => frontOf(token), [token]);
  const playReason = !enabled
    ? 'You cannot handle the table right now.'
    : front
      ? undefined
      : 'Your faction token is not on the table.';
  const playInFront = (piece: TablePiece) => {
    if (!front || playReason) {
      return;
    }
    leave(piece, 'table', () => client.command({ kind: 'hand-play', pieceId: piece.id, position: front }));
  };
  /* Where the pieces sent to the side-table will lie until the hand shows them there, so two sent in quick succession stay apart. */
  const coming = useRef(new Map<string, HiddenZoneSpot>());
  const toSideTable = (piece: TablePiece, viewWidth?: number) => {
    if (!enabled) {
      return;
    }
    const waiting = new Set(hand.filter((held) => !held.hiddenZone && held.id !== piece.id).map((held) => held.id));
    coming.current = new Map([...coming.current].filter(([id]) => waiting.has(id)));
    const at = nextHiddenZoneSpot(hand, viewWidth ? hiddenZoneView(viewWidth, Infinity).extent : undefined, [
      ...coming.current.values(),
    ]);
    coming.current.set(piece.id, at);
    leave(piece, 'side', () =>
      client.command({
        kind: 'hand-zone',
        pieceId: piece.id,
        at,
      })
    );
  };
  return {
    enabled,
    inHand,
    groups: handGroups(inHand),
    leaving,
    left,
    playReason,
    playInFront,
    toSideTable,
    reorder: (piece: TablePiece, before: string | null) => enabled && order.reorder(piece, before),
  };
}

export type HandActions = ReturnType<typeof useHandActions>;
