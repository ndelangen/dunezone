import type { ClientMessage, GameSnapshot } from '@shared/play/protocol';
import { item, piece } from '@shared/play/setupSupply';
import type { Decorator } from '@storybook/tanstack-react';
import { expect, waitFor } from 'storybook/test';

import { STORYBOOK_NOW } from '@db/storybook';
import { browserGameRuntime, GameRuntimeContext } from '@db/tabletop/gameRuntime';
import type { GameRuntime } from '@db/tabletop/gameRuntime';

import { setCameraTilt } from '../../../widgets/tabletop/cameraTilt';
import { CAMERA_TILTED } from '../../../widgets/tabletop/playView';
import { pageStoryMeta } from '../../storybookConfig';
import { draftingSnapshot } from './drafting.stories.fixture';
import type { productTransport } from './product.stories.fixture';
import { cardBack, gamePath, parameters, playingSnapshot, setupSnapshot, SIX } from './product.stories.fixture';

/** The story being rendered: the transport `install` put in place and the runtime the `gameMeta` decorator hands the page. */
export const session: { runtime: GameRuntime; transport: ReturnType<typeof productTransport> } = {
  runtime: browserGameRuntime,
  transport: undefined!,
};

/**
 * A story's `beforeEach`: installs the transport the callback builds and restores the browser runtime on cleanup.
 * The camera starts at the approved angle, since the tilt is the viewer's own and would otherwise carry over from the story before.
 */
export const install = (transportFor: () => ReturnType<typeof productTransport>) => () => {
  setCameraTilt(CAMERA_TILTED);
  const transport = transportFor();
  session.transport = transport;
  session.runtime = transport.runtime;
  return () => {
    /* The tilt is kept in the browser, so a story that turned it leaves the next story file, which may not install, at the approved angle. */
    setCameraTilt(CAMERA_TILTED);
    transport.dispose();
    if (session.runtime === transport.runtime) {
      session.runtime = browserGameRuntime;
    }
  };
};

/**
 * The meta every game page story file spreads beside its title: the real game's route, a ready game, and the installed runtime around the page.
 * A story passes `parameters(...)` only for another game or viewer state, and Storybook merges it over these.
 */
export const gameMeta = {
  ...pageStoryMeta,
  args: { path: gamePath() },
  /* The Play debugger panel shows the page's game socket: its state, its history and the story's controls. */
  parameters: { ...pageStoryMeta.parameters, ...parameters('ready'), playDebugger: true },
  decorators: [
    ((Story) => (
      <GameRuntimeContext value={session.runtime}>
        <Story />
      </GameRuntimeContext>
    )) satisfies Decorator,
  ],
};

export const MIDWAY = {
  picks: {
    'seat-1': ['house-atreides', 'spacing-guild'],
    'seat-2': ['fremen'],
    'seat-3': ['house-harkonnen', 'bene-gesserit'],
    'seat-4': ['emperor'],
    'seat-5': ['ecaz-ecaz-moritani', 'moritani-ecaz-moritani'],
    'seat-6': ['bene-tleilax'],
  },
  bans: { 'seat-1': ['ixians'] },
  ready: ['seat-1'],
};

/* A real game while drafting: the creator holds seat 1 and the given requests wait. */
export function drafting(seatRequests: NonNullable<GameSnapshot['controls']>['seatRequests'] = []): GameSnapshot {
  return draftingSnapshot([SIX[0]!], 6, {}, seatRequests);
}

/* A seated player's cursor publishes as pointer messages, so the command is the last of its kind, not the last message. */
export const lastCommand = () =>
  [...session.transport.messages].reverse().find((message) => message.type === 'command');

/** Reads text under a fresh query until the remounting scene lets it settle. */
export const shows = (read: () => HTMLElement) => waitFor(() => expect(read()).toBeVisible(), { timeout: 30_000 });

export { press } from './gameInteractions.stories.fixture';
export { seatsPanelSeat } from './seats.stories.fixture';

/** Deals the locked prediction's card into the viewer's hand, as the Worker does whenever the prediction faces were captured. */
export function withPredictionCard(snapshot: GameSnapshot, factionId: string, predicted: string, turn = 6) {
  const back = cardBack();
  const dealt = item(
    'prediction-card',
    'Prediction',
    back.replace('cardback', 'snooper'),
    back,
    'card-prediction',
    true,
    'Prediction'
  );
  dealt.artwork!.prediction = { stepId: 'prediction', factionId: predicted, turn };
  snapshot.hand = [
    ...(snapshot.hand ?? []),
    {
      ...piece('prediction-prediction', 'Prediction', factionId, '#d5ba8c', 'card', 'prediction:prediction'),
      items: [dealt],
    },
  ];
  return snapshot;
}

/** Setup on the prediction step; `locked` adds the locked choice, and `card` also deals its prediction card into the hand (#1753). */
export function predictionSnapshot(locked = false, card = false): GameSnapshot {
  const snapshot = setupSnapshot('seat-6');
  const factionId = snapshot.roster!.seats[5]!.faction!.id;
  snapshot.setup!.steps.unshift({
    id: 'prediction',
    factionId,
    kind: 'prediction',
    title: 'Prediction',
    instructions: 'Choose the faction that will win and the turn of its victory.',
    symbol: '/vector/icon/traitor.svg',
  });
  if (locked) {
    snapshot.predictions = {
      prediction: {
        factionId,
        lockedAt: 1,
        revealedAt: null,
        choice: { factionId: snapshot.roster!.seats[0]!.faction!.id, turn: 6 },
      },
    };
  }
  if (locked && card) {
    withPredictionCard(snapshot, factionId, snapshot.roster!.seats[0]!.faction!.id);
  }
  return snapshot;
}

export function removalSnapshot() {
  const snapshot = playingSnapshot();
  const players = snapshot.controls!.players;
  snapshot.removalVotes = [
    {
      id: 'removal-12',
      target: { name: players[0].name, seat: players[0].seat },
      openedAt: STORYBOOK_NOW - 125_000,
      threshold: 4,
      ballots: players.slice(1).map((player, index) => ({
        name: player.name,
        seat: player.seat,
        choice: index === 0 ? ('remove' as const) : null,
      })),
    },
  ];
  return snapshot;
}

export type LogRead = Extract<ClientMessage, { type: 'log-history' }>;
export const gameLogReads = (messages: ClientMessage[]) =>
  messages.filter((message): message is LogRead => message.type === 'log-history' && message.tab === 'game');

/* The prediction step with its prediction locked and revealed, which is the state the Game log above describes. */
export function revealedPredictionSnapshot(): GameSnapshot {
  const snapshot = playingSnapshot('seat-6');
  snapshot.predictions = predictionSnapshot(true).predictions;
  snapshot.predictions!.prediction!.revealedAt = 2;
  snapshot.stage = 'play';
  delete snapshot.setup;
  return snapshot;
}
