import type { ConversationMessage } from '@shared/play/conversations';
import { recallConversation } from '@shared/play/conversations';
import { TABLE_PHASES } from '@shared/play/phases';
import type { ClientMessage, GameSnapshot } from '@shared/play/protocol';
import { reviewThreshold } from '@shared/play/review';
import type { ReviewCheckpoint, TableReview } from '@shared/play/review';
import { SPECTATOR_SEAT } from '@shared/play/schema';
import { coreColors } from '@shared/uiPalette';

import { STORYBOOK_NOW } from '@db/storybook';

import { playingSnapshot, productTransport } from './product.stories.fixture';
import { finishedSnapshot } from './results.stories.fixture';

/* The live table plays Turn 1's Battle; its checkpoints run from the end of setup through each phase of the turn so far. */
const BATTLE = TABLE_PHASES.findIndex((phase) => phase.id === 'battle');
const MENTAT_PAUSE = TABLE_PHASES.findIndex((phase) => phase.id === 'mentat-pause');
const FIRST_PLAY_STEP = 8;

/** Where the live table stands: playing Turn 1's Battle, or finished at its Mentat Pause. */
type Stage = 'play' | 'finished';

export function reviewCheckpoints(stage: Stage = 'play'): ReviewCheckpoint[] {
  const last = stage === 'finished' ? MENTAT_PAUSE : BATTLE;
  return [
    {
      step: FIRST_PLAY_STEP - 1,
      context: 'Setup, Starting troops',
      turn: null,
      label: 'Starting troops',
      symbol: '/vector/icon/shipment_disc.svg',
      moment: 'entered',
      faction: null,
    },
    ...TABLE_PHASES.slice(0, last + 1).map((phase, index) => ({
      step: FIRST_PLAY_STEP + index,
      context: `Turn 1, ${phase.label}`,
      turn: 1,
      label: phase.label,
      symbol: phase.symbol,
      moment: 'entered' as const,
      faction: null,
    })),
    ...(stage === 'finished'
      ? [
          {
            step: FIRST_PLAY_STEP + last + 1,
            context: 'Turn 1, Mentat Pause',
            turn: 1,
            label: TABLE_PHASES[last]!.label,
            symbol: TABLE_PHASES[last]!.symbol,
            moment: 'result' as const,
            faction: null,
          },
        ]
      : []),
  ];
}

type SettledBattle = NonNullable<GameSnapshot['battleResults']>[number];

/** The checkpoints with Turn 1's Battle checkpoint saved as the one its battle settled, the way the table saves it once a battle ends. */
function withSettledBattle(checkpoints: readonly ReviewCheckpoint[]): ReviewCheckpoint[] {
  if (!checkpoints.some((entry) => entry.step === FIRST_PLAY_STEP + BATTLE)) {
    throw new Error('These checkpoints have no Turn 1 Battle to settle.');
  }
  return checkpoints.map((entry) =>
    entry.step === FIRST_PLAY_STEP + BATTLE ? { ...entry, context: 'Turn 1, Battle', moment: 'battle' as const } : entry
  );
}

/** The checkpoint a settled-battle recall asks for, from the same list its transport serves. */
export function settledBattleCheckpoint(stage: Stage = 'play'): ReviewCheckpoint {
  return withSettledBattle(reviewCheckpoints(stage)).find((entry) => entry.moment === 'battle')!;
}

/** The live table a review is asked from: Turn 1's Battle, or the game finished at its Mentat Pause; nobody reviewing yet. */
export function reviewableSnapshot(
  viewerSeat = 'seat-2',
  review: TableReview | null = null,
  stage: Stage = 'play'
): GameSnapshot {
  const seat = viewerSeat === SPECTATOR_SEAT ? 'seat-2' : viewerSeat;
  const snapshot = stage === 'finished' ? finishedSnapshot(seat) : playingSnapshot(seat);
  if (stage === 'play') {
    snapshot.phase = BATTLE;
  }
  snapshot.review = review;
  snapshot.reviewCheckpoints = reviewCheckpoints(stage);
  if (viewerSeat === SPECTATOR_SEAT) {
    delete snapshot.spiceReserve;
    delete snapshot.hand;
    delete snapshot.handOrder;
  }
  return snapshot;
}

/**
 * A review of a checkpoint, asked by one seat;
 * `agreed` seats have agreed, and it runs once they are a majority.
 * A finished game's review runs as it is asked for.
 */
export function reviewOf(
  snapshot: GameSnapshot,
  checkpoint: ReviewCheckpoint,
  proposer: string,
  agreed: readonly string[] = []
): TableReview {
  const players = snapshot.controls?.players ?? [];
  const ballots = players.map((player) => ({
    name: player.name,
    seat: player.seat,
    choice: player.seat === proposer || agreed.includes(player.seat) ? ('review' as const) : null,
  }));
  const threshold = reviewThreshold(players.length, snapshot.stage);
  return {
    id: `review-${checkpoint.step}`,
    step: checkpoint.step,
    context: checkpoint.context,
    proposer: { name: players.find((player) => player.seat === proposer)?.name ?? proposer, seat: proposer },
    openedAt: 0,
    threshold,
    ballots,
    startedAt: ballots.filter((ballot) => ballot.choice === 'review').length >= threshold ? 1 : null,
  };
}

/** The checkpoint's public board and only the viewing seat's recorded private inventory. */
function checkpointSnapshot(step: number, viewerSeat: string): GameSnapshot {
  const { battlePlan: _plan, ...past } = playingSnapshot(viewerSeat === SPECTATOR_SEAT ? 'seat-2' : viewerSeat);
  past.phase = Math.min(TABLE_PHASES.length - 1, Math.max(0, step - FIRST_PLAY_STEP));
  if (viewerSeat === SPECTATOR_SEAT) {
    delete past.hand;
    delete past.handOrder;
    delete past.spiceReserve;
  } else if (past.phase >= TABLE_PHASES.findIndex((phase) => phase.id === 'shipment-and-movement') && past.hand?.[0]) {
    past.hand[0] = { ...past.hand[0], hiddenZone: { x: 0.3, y: 0.4, turn: 2 } };
  }
  return past;
}

/**
 * A table that answers the review as the room would: a proposal opens a vote, the other players agree a moment later, the shown checkpoint is sent to the page that asks for it, and Return to the game ends the review.
 */
export function reviewTransport(
  viewerSeat: string,
  review: TableReview | null = null,
  {
    agreeAfterMs = 1500 as number | null,
    stage = 'play' as Stage,
    /* The table's settled battles, newest first as the game keeps them; the newest is the one Turn 1's Battle checkpoint settled. */
    settledBattles = [] as readonly SettledBattle[],
  } = {}
) {
  const checkpoints = settledBattles.length ? withSettledBattle(reviewCheckpoints(stage)) : reviewCheckpoints(stage);
  let live = reviewableSnapshot(viewerSeat, review, stage);
  live.reviewCheckpoints = checkpoints;
  let revision = live.revision;
  const messages: ConversationMessage[] = [];
  const pointers = (live.controls?.players ?? [])
    .filter((player) => player.seat !== viewerSeat)
    .slice(0, 2)
    .map((player, index) => ({
      connectionId: `recall-${index}`,
      viewerSeat: player.seat,
      displayName: player.name,
      color: coreColors.progress,
      position: [index * 2 - 1, 0.15, index - 1] as [number, number, number],
      updatedAt: STORYBOOK_NOW,
    }));
  /* The other players' agreement to the viewer's own proposal, until they have agreed. */
  let agree: (() => void) | null = null;
  const transport = productTransport(viewerSeat, live, {
    admitView: () => ({ ...transport.view(live), pointers }),
    receive: (message) => {
      if (message.type === 'conversation-send' || message.type === 'conversation-history') {
        return receiveConversation(message);
      }
      if (message.type === 'history') {
        return receiveHistory(message);
      }
      if (message.type === 'command') {
        return receiveReview(message);
      }
      return false;
    },
  });
  function receiveConversation(
    message: Extract<ClientMessage, { type: 'conversation-send' | 'conversation-history' }>
  ) {
    const current = live.review;
    if (!current || current.startedAt === null || message.peerId !== recallConversation(current.id)) {
      return false;
    }
    if (message.type === 'conversation-history') {
      queueMicrotask(() =>
        transport.deliver({
          ...message,
          entries: messages.filter((entry) => entry.sequence < message.before),
          more: false,
        })
      );
    } else {
      const saved = {
        sequence: messages.length + 1,
        requestId: message.requestId,
        senderFactionId: message.factionId,
        author: live.controls?.players.find((player) => player.seat === viewerSeat)?.name ?? 'Player',
        text: message.text,
        savedAt: STORYBOOK_NOW,
      };
      messages.push(saved);
      queueMicrotask(() =>
        transport.deliver({
          type: 'conversation-message',
          factionId: message.factionId,
          peerId: message.peerId,
          message: saved,
        })
      );
    }
    return true;
  }
  function receiveHistory(message: Extract<ClientMessage, { type: 'history' }>) {
    queueMicrotask(() =>
      transport.deliver({
        type: 'history',
        ...(message.requestId ? { requestId: message.requestId } : {}),
        step: message.step,
        lastStep: checkpoints.at(-1)!.step,
        snapshot:
          settledBattles.length && message.step === FIRST_PLAY_STEP + BATTLE
            ? { ...checkpointSnapshot(message.step, viewerSeat), battleResults: [...settledBattles] }
            : checkpointSnapshot(message.step, viewerSeat),
      })
    );
    return true;
  }
  function proposeRecall(step: number) {
    const checkpoint = checkpoints.find((entry) => entry.step === step)!;
    const proposed = reviewOf(live, checkpoint, viewerSeat);
    if (proposed.startedAt !== null) {
      return proposed;
    }
    agree = () => {
      agree = null;
      const others = live.controls!.players.filter((player) => player.seat !== viewerSeat).map((p) => p.seat);
      publish(reviewOf(live, checkpoint, viewerSeat, others.slice(0, proposed.threshold - 1)));
    };
    if (agreeAfterMs !== null) {
      setTimeout(() => agree?.(), agreeAfterMs);
    }
    return proposed;
  }
  function castBallot(current: TableReview, choice: TableReview['ballots'][number]['choice']) {
    const next = {
      ...current,
      ballots: current.ballots.map((ballot) => (ballot.seat === viewerSeat ? { ...ballot, choice } : ballot)),
    };
    const agreed = next.ballots.filter((ballot) => ballot.choice === 'review').length;
    const open = next.ballots.filter((ballot) => ballot.choice === null).length;
    if (agreed >= next.threshold) {
      return { ...next, startedAt: 1 };
    }
    if (agreed + open < next.threshold) {
      return null;
    }
    return next;
  }
  function receiveReview(message: Extract<ClientMessage, { type: 'command' }>) {
    const { action } = message;
    const current = live.review ?? null;
    let next: TableReview | null | undefined;
    if (action.kind === 'review-propose') {
      next = proposeRecall(action.step);
    } else if (action.kind === 'review-ballot' && current) {
      next = castBallot(current, action.choice);
    } else if (action.kind === 'review-seek' && current && current.startedAt !== null) {
      const checkpoint = checkpoints.find((entry) => entry.step === action.step);
      next = current && checkpoint ? { ...current, step: checkpoint.step, context: checkpoint.context } : undefined;
    } else if (action.kind === 'review-end') {
      agree = null;
      messages.length = 0;
      next = null;
    }
    if (next === undefined) {
      return false;
    }
    const answer = next;
    queueMicrotask(() => publish(answer, message.commandId));
    return true;
  }
  function publish(next: TableReview | null, commandId?: string) {
    revision += 1;
    live = { ...live, revision, review: next };
    transport.deliver({ ...transport.view(live, commandId), pointers });
  }
  return Object.assign(transport, {
    /** Has the other players agree to the viewer's open proposal now. */
    othersAgree: () => agree?.(),
  });
}
