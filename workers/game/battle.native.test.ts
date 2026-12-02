import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test';

import type { BattlePlanInput } from '../../src/shared/play/battle';
import type { Vector3Tuple } from '../../src/shared/play/model';
import type { TablePiece } from '../../src/shared/play/model';
import type { ClientMessage } from '../../src/shared/play/protocol';
import { isOnBottomShelf } from '../../src/shared/play/tanksShelf';
import { messageOf } from './native-runtime.fixture.ts';
import { readHistoricalSnapshot } from './native-runtime.fixture.ts';
import type { NativeMessage } from './native-runtime.fixture.ts';
import { required } from './native-runtime.fixture.ts';
import type { NativeConnection, NativePeer, NativeRuntime } from './native-runtime.fixture.ts';
import {
  accepted,
  admitPlayer,
  createPeer,
  createRuntime,
  eventually,
  provision,
  sendCommand,
  syncView,
} from './native-runtime.fixture.ts';

describe('Player-run battles through the native game boundary', { timeout: 15_000 }, () => {
  let peer: NativePeer, runtime: NativeRuntime, a: NativeConnection, b: NativeConnection, observer: NativeConnection;
  beforeEach(async () => {
    peer = await createPeer();
    runtime = await createRuntime(peer, 'game');
    if ((await provision(runtime)).status !== 200) {
      throw new Error('The native fixture did not provision.');
    }
    const rows = await runtime.exec<{ data: string }>('SELECT data FROM current_state WHERE id=1');
    const state = readHistoricalSnapshot(rows[0].data);
    state.phase = 6;
    state.spiceReserves = { harkonnen: 10, atreides: 10 };
    const card = state.table.pieces.find((piece) => piece.id === 'treachery-card-loose');
    required(card).items[0].artwork = {
      front: 'https://example.test/secret-card.png',
      back: 'https://example.test/back.png',
      name: 'Secret card',
      type: 'card-treachery' as const,
    };
    state.table.pieces.push({
      ...structuredClone(required(state.table.pieces.find((piece) => piece.id === 'harkonnen-force-loose'))),
      id: 'fixture-leader',
      label: 'Fixture leader',
      position: [-2, 0.14, 0],
      items: [
        {
          id: 'leader-item',
          faceUp: true,
          artwork: {
            front: 'https://example.test/leader.png',
            back: 'https://example.test/back.png',
            name: 'Fixture leader',
            type: 'token-disc' as const,
          },
        },
      ],
    });
    state.battleFaces = {
      harkonnen: [
        { id: 'harkonnen-front', name: 'Front', strength: 0.5, supportedStrength: 1 },
        { id: 'heavy', name: 'Heavy', strength: -0.5, supportedStrength: 2.5, supportCost: 2 },
        { id: 'free', name: 'Free', strength: 0.5, supportedStrength: 1.5, supportCost: 0 },
        { id: 'negative', name: 'Negative', strength: 1, supportedStrength: -1, supportCost: 0 },
        { id: 'incapable', name: 'Incapable', strength: 1, supportedStrength: 2, capable: false },
      ],
      atreides: [],
    };
    await runtime.exec('UPDATE current_state SET data=? WHERE id=1', [JSON.stringify(state)]);
    await runtime.restart();
    a = await admit('a');
    b = await admit('b');
    observer = await admit('c');
  });
  afterEach(async () => {
    await runtime?.close();
    await peer?.close();
  });
  const admit = (suffix: string) => admitPlayer(runtime, suffix);
  async function start() {
    const started = await accepted(a, {
      kind: 'battle-start' as const,
      anchor: [1.32, 0.18, -2.94],
    });
    const battleId = required(started.snapshot.battle).id;
    /* The game names the battle for the territory under the marker, and every page learns which territory to light. */
    expect(started.snapshot.battle).toMatchObject({ territory: 'Arrakeen', territoryId: 'arrakeen' });
    await accepted(a, { kind: 'battle-claim' as const, battleId, side: 0 });
    await accepted(b, { kind: 'battle-claim' as const, battleId, side: 1 });
    return battleId;
  }
  /* A revealed battle whose plan put the fixture leader on the table, with player A carrying that leader. */
  async function revealWithCarriedLeader(carryId: string) {
    await accepted(a, { kind: 'hand-take' as const, pieceId: 'fixture-leader' });
    const battleId = await start();
    await accepted(a, { kind: 'battle-plan' as const, battleId, plan: plan(1, 0, { leaderIds: ['fixture-leader'] }) });
    await ready(battleId);
    await runtime.clock(6000);
    const view = await syncView(a);
    a.send({
      type: 'begin' as const,
      carryId,
      sourcePieceId: 'fixture-leader',
      expectedVersion: view.snapshot.versions['fixture-leader'],
      pickup: 'whole',
    });
    await a.message('carry', (message) => message.carryId === carryId);
    return battleId;
  }
  function plan(troops = 5, spice = 5, extra: Partial<BattlePlanInput> = {}): BattlePlanInput {
    return {
      mode: 'max' as const,
      troops: [{ faceId: 'harkonnen-front', undialed: troops, dialed: 0 }],
      spice,
      adjustment: -0.25,
      leaderIds: [],
      cardIds: [],
      ...extra,
    };
  }
  async function ready(battleId: string) {
    await accepted(a, { kind: 'battle-ready' as const, battleId, ready: true });
    return accepted(b, { kind: 'battle-ready' as const, battleId, ready: true });
  }
  async function revealed(connection = a) {
    return eventually(
      async () => {
        const view = await syncView(connection);
        return view.snapshot.battle?.stage === 'revealed' && view.snapshot;
      },
      'authoritative reveal',
      8000
    );
  }

  it('projects a zero spice reserve for a current faction missing from persisted balances', async () => {
    const rows = await runtime.exec<{ data: string }>('SELECT data FROM current_state WHERE id=1');
    const state = readHistoricalSnapshot(rows[0].data);
    state.spiceReserves = {};
    await runtime.exec('UPDATE current_state SET data=? WHERE id=1', [JSON.stringify(state)]);
    await runtime.restart();
    a = await admit('a');
    b = await admit('b');
    observer = await admit('c');
    expect((await syncView(a)).snapshot.spiceReserve).toEqual({ factionId: 'harkonnen', balance: 0 });
    const battleId = await start();
    const edited = await accepted(a, { kind: 'battle-plan' as const, battleId, plan: plan(2, 0) });
    expect(required(edited.snapshot.battlePlan).strength).toBe(0.75);
    expect(edited.snapshot.spiceReserve).toEqual({ factionId: 'harkonnen', balance: 0 });
    expect((await syncView(observer)).snapshot).not.toHaveProperty('spiceReserve');
  });

  it('takes a battle action that crossed the opponent action, but no revision from the future (#1681)', async () => {
    const battleId = await start();
    const seen = (await syncView(a)).snapshot.revision;
    await accepted(b, { kind: 'battle-ready' as const, battleId, ready: true });
    const planned = await sendCommand(a, { kind: 'battle-plan' as const, battleId, plan: plan() }, undefined, seen);
    expect(planned.reply.type).not.toBe('rejected');
    const readied = await sendCommand(a, { kind: 'battle-ready' as const, battleId, ready: true }, undefined, seen);
    expect(readied.reply.type).not.toBe('rejected');
    const ahead = await sendCommand(
      b,
      { kind: 'battle-ready' as const, battleId, ready: false },
      undefined,
      seen + 100
    );
    expect(ahead.reply.type).toBe('rejected');
  });

  it('returns an invalidated reserve and spends the rest once, with no private plan in other frames', async () => {
    const battleId = await start();
    a.messages.length = 0;
    b.messages.length = 0;
    observer.messages.length = 0;
    const saved = await accepted(a, { kind: 'battle-plan' as const, battleId, plan: plan() });
    expect(required(saved.snapshot.spiceReserve).balance).toBe(5);
    const lowered = await accepted(a, { kind: 'battle-plan' as const, battleId, plan: plan(3) });
    expect(required(lowered.snapshot.spiceReserve).balance).toBe(7);
    expect(required(lowered.snapshot.battlePlan).spice).toBe(3);
    expect(required(lowered.snapshot.battlePlan).strength).toBe(2.75);
    for (const connection of [b, observer]) {
      const view = await syncView(connection);
      expect(view.snapshot.battle).not.toHaveProperty('revealed');
      for (const message of connection.messages) {
        expect(JSON.stringify(message)).not.toContain('factionInventories');
        expect(JSON.stringify(message)).not.toContain('spiceReserves');
        expect(JSON.stringify(message)).not.toContain('harkonnen-front","undialed');
      }
    }
    await ready(battleId);
    const result = await revealed();
    expect(required(result.spiceReserve).balance).toBe(7);
    expect(required(required(result.battle).revealed)[0].spice).toBe(3);
    await runtime.alarm(true);
    expect(required((await syncView(a)).snapshot.spiceReserve).balance).toBe(7);
  });

  it('shows a spectator who joins mid-battle the public battle and countdown but no plan', async () => {
    const started = await accepted(a, {
      kind: 'battle-start' as const,
      anchor: [0.95, 0.18, -3.05],
    });
    const battleId = required(started.snapshot.battle).id;
    await accepted(a, { kind: 'battle-claim' as const, battleId, side: 0 });
    await accepted(a, { kind: 'battle-plan' as const, battleId, plan: plan() });
    const halfClaimed = await admit('d');
    const early = await syncView(halfClaimed);
    expect(early.viewer.viewerSeat).toBe('neutral');
    expect(required(early.snapshot.battle).sides[1]).toBeNull();
    expect(early.snapshot.battlePlan).toBeNull();
    expect(early.snapshot).not.toHaveProperty('spiceReserve');
    await accepted(b, { kind: 'battle-claim' as const, battleId, side: 1 });
    const countdown = await ready(battleId);
    const late = await admit('e');
    const view = await syncView(late);
    expect(required(view.snapshot.battle).stage).toBe('countdown');
    expect(required(view.snapshot.battle).deadline).toBe(required(countdown.snapshot.battle).deadline);
    expect(view.battleCountdownMs).toBeGreaterThan(0);
    expect(view.snapshot.battlePlan).toBeNull();
    for (const connection of [halfClaimed, late]) {
      for (const message of connection.messages) {
        expect(JSON.stringify(message)).not.toContain('harkonnen-front","undialed');
      }
    }
    expect(required(required((await revealed(late)).battle).revealed)[0].spice).toBe(5);
  });

  it('Undo Ready preserves both plans and reserves, clears only its side and restarts a full countdown', async () => {
    const battleId = await start();
    await accepted(a, { kind: 'battle-plan' as const, battleId, plan: plan() });
    const first = await ready(battleId);
    const undone = await accepted(a, { kind: 'battle-ready' as const, battleId, ready: false });
    expect(required(undone.snapshot.battle).stage).toBe('preparing');
    expect(required(undone.snapshot.battle).sides.map((side) => required(side).ready)).toEqual([false, true]);
    expect(required(undone.snapshot.spiceReserve).balance).toBe(5);
    expect(required(undone.snapshot.battlePlan).spice).toBe(5);
    await runtime.alarm(true);
    expect(required((await syncView(a)).snapshot.battle).stage).toBe('preparing');
    const again = await accepted(a, { kind: 'battle-ready' as const, battleId, ready: true });
    expect(required(again.snapshot.battle).deadline).toBeGreaterThan(
      required(required(first.snapshot.battle).deadline)
    );
    expect(required(required(again.snapshot.battle).deadline) - Date.now()).toBeGreaterThan(4000);
    expect((await sendCommand(a, { kind: 'battle-cancel' as const, battleId })).reply.type).toBe('rejected');
  });

  it('preserves countdown through cold restore and replacement and rejects former faction authority', async () => {
    const battleId = await start();
    await accepted(a, { kind: 'battle-plan' as const, battleId, plan: plan() });
    const countdown = await ready(battleId);
    await runtime.exec("UPDATE actors SET seat='neutral' WHERE user_id='user-a'");
    await runtime.exec("UPDATE actors SET seat='harkonnen' WHERE user_id='user-c'");
    expect((await syncView(a)).snapshot.battlePlan).toBeNull();
    expect((await sendCommand(a, { kind: 'battle-ready' as const, battleId, ready: false })).reply.type).toBe(
      'rejected'
    );
    expect(required((await syncView(observer)).snapshot.battlePlan).spice).toBe(5);
    await runtime.restart();
    const replacement = await admit('c');
    expect(required((await syncView(replacement)).snapshot.battle).deadline).toBe(
      required(countdown.snapshot.battle).deadline
    );
    expect(required((await revealed(replacement)).spiceReserve).balance).toBe(5);
    expect((await sendCommand(replacement, { kind: 'battle-ready' as const, battleId, ready: false })).reply.type).toBe(
      'rejected'
    );
  });

  it('holds a battle countdown while its last player has ended the game, then resumes it with the time it had left', async () => {
    const battleId = await start();
    await accepted(a, { kind: 'battle-plan' as const, battleId, plan: plan() });
    const deadline = required(required((await ready(battleId)).snapshot.battle).deadline);
    /* The fixture plays without a stage; the battle runs in a real game in play. */
    const rows = await runtime.exec<{ data: string }>('SELECT data FROM current_state WHERE id=1');
    await runtime.exec('UPDATE current_state SET data=? WHERE id=1', [
      JSON.stringify({ ...readHistoricalSnapshot(rows[0].data), stage: 'play' }),
    ]);
    await runtime.restart();
    a = await admit('a');
    b = await admit('b');
    await accepted(b, { kind: 'seat-depart' as const });
    const ended = await accepted(a, { kind: 'result-end' as const });
    expect(ended.snapshot.stage).toBe('finished');
    const left = deadline - required(ended.serverNow);

    /* Long past the old deadline, nothing is revealed and no piece moves. */
    await runtime.clock(deadline - Date.now() + 30_000);
    await runtime.alarm(true);
    const held = (await syncView(a)).snapshot;
    expect(required(held.battle)).toMatchObject({ stage: 'countdown', deadline });
    expect(held.table.pieces).toEqual(ended.snapshot.table.pieces);

    const continued = await accepted(a, { kind: 'result-continue' as const });
    const resumed = required(required(continued.snapshot.battle).deadline);
    expect(required(continued.snapshot.battle).stage).toBe('countdown');
    /* Each command reads the server clock a few milliseconds apart from the time it reports, so allow a little either way. */
    expect(resumed - required(continued.serverNow)).toBeLessThanOrEqual(left + 50);
    expect(resumed - required(continued.serverNow)).toBeGreaterThan(left - 1000);
  });

  it('cancels once with private inventory and reserve restored and board troops unchanged', async () => {
    await accepted(a, { kind: 'hand-take' as const, pieceId: 'treachery-card-loose' });
    await accepted(a, { kind: 'hand-take' as const, pieceId: 'fixture-leader' });
    const battleId = await start();
    const before = (await syncView(a)).snapshot.table;
    const selected = plan(5, 5, {
      leaderIds: ['fixture-leader'],
      cardIds: [required(required((await syncView(a)).snapshot.hand).find((piece) => piece.kind === 'card')).id],
    });
    await accepted(a, { kind: 'battle-plan' as const, battleId, plan: selected });
    expect((await syncView(a)).snapshot.hand).toHaveLength(0);
    const cancelled = await sendCommand(b, { kind: 'battle-cancel' as const, battleId });
    expect((await syncView(b)).snapshot.battle).toBeNull();
    const own = (await syncView(a)).snapshot;
    expect(own.hand).toHaveLength(2);
    expect(required(own.spiceReserve).balance).toBe(10);
    expect(own.table.pieces).toEqual(before.pieces);
    expect(own.table.events).toEqual(before.events);
    expect(own.battleResults).toEqual([]);
    b.send(cancelled.message);
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect((await syncView(a)).snapshot.hand).toHaveLength(2);
    expect((await sendCommand(a, { kind: 'battle-ready' as const, battleId, ready: true })).reply.type).toBe(
      'rejected'
    );
  });

  async function disclosePlanParts() {
    await accepted(a, { kind: 'hand-take' as const, pieceId: 'treachery-card-loose' });
    await accepted(a, { kind: 'hand-take' as const, pieceId: 'fixture-leader' });
    const battleId = await start();
    const cardId = required(required((await syncView(a)).snapshot.hand).find((piece) => piece.kind === 'card')).id;
    await accepted(a, {
      kind: 'battle-plan' as const,
      battleId,
      plan: plan(5, 5, { leaderIds: ['fixture-leader'], cardIds: [cardId] }),
    });
    const hidden = (await syncView(observer)).snapshot;
    expect(required(required(hidden.battle).disclosed)[0]).toEqual({ cards: [] });
    expect(JSON.stringify(hidden)).not.toContain('Secret card');

    const card = await accepted(a, {
      kind: 'battle-disclose' as const,
      battleId,
      disclosure: { element: 'card' as const, cardId },
      shown: true,
    });
    expect(required(card.snapshot.battlePlan).disclosed.cardIds).toEqual([cardId]);
    const seen = required(required((await syncView(observer)).snapshot.battle).disclosed)[0];
    expect(required(seen).cards.map((piece) => required(piece.items[0].artwork).name)).toEqual(['Secret card']);
    expect(required(seen).cards[0].id).not.toBe(cardId);
    expect(seen).not.toHaveProperty('leader');
    expect(seen).not.toHaveProperty('dial');

    await accepted(a, {
      kind: 'battle-disclose' as const,
      battleId,
      disclosure: { element: 'leader' as const },
      shown: true,
    });
    await accepted(a, {
      kind: 'battle-disclose' as const,
      battleId,
      disclosure: { element: 'dial' as const },
      shown: true,
    });
    const all = required(required((await syncView(b)).snapshot.battle).disclosed)[0];
    expect(required(required(all).leaders).map((leader) => leader.id)).toEqual(['fixture-leader']);
    expect(required(all).dial).toEqual({ strength: 4.75 });
    expect(required(required((await syncView(b)).snapshot.battle).disclosed)[1]).toEqual({ cards: [] });
    return { battleId, cardId };
  }

  it('reveals single parts of a plan early to everyone, keeps them fixed while shown', async () => {
    const { battleId, cardId } = await disclosePlanParts();

    for (const disclosure of [
      { element: 'leader' as const },
      { element: 'dial' as const },
      { element: 'card' as const, cardId },
    ]) {
      expect(
        (await sendCommand(a, { kind: 'battle-disclose' as const, battleId, disclosure, shown: true })).reply.type
      ).toBe('rejected');
    }
    expect(
      (
        await sendCommand(observer, {
          kind: 'battle-disclose' as const,
          battleId,
          disclosure: { element: 'dial' as const },
          shown: true,
        })
      ).reply.type
    ).toBe('rejected');
    for (const extra of [
      { leaderIds: [], cardIds: [cardId] },
      { leaderIds: ['fixture-leader'], cardIds: [] },
    ]) {
      expect(
        (await sendCommand(a, { kind: 'battle-plan' as const, battleId, plan: plan(5, 5, extra) })).reply.type
      ).toBe('rejected');
    }
    const fixed = { leaderIds: ['fixture-leader'], cardIds: [cardId] };
    expect((await sendCommand(a, { kind: 'battle-plan' as const, battleId, plan: plan(4, 4, fixed) })).reply.type).toBe(
      'rejected'
    );

    /* Hiding the dial again unlocks it and takes it off the table for everyone. */
    const dial = { kind: 'battle-disclose' as const, battleId, disclosure: { element: 'dial' as const }, shown: false };
    await accepted(a, dial);
    expect((await sendCommand(a, dial)).reply.type).toBe('rejected');
    expect(required(required((await syncView(observer)).snapshot.battle).disclosed)[0]).not.toHaveProperty('dial');
    await accepted(a, { kind: 'battle-plan' as const, battleId, plan: plan(4, 4, fixed) });

    await ready(battleId);
    expect(
      (
        await sendCommand(b, {
          kind: 'battle-disclose' as const,
          battleId,
          disclosure: { element: 'dial' as const },
          shown: true,
        })
      ).reply.type
    ).toBe('rejected');
    const out = await revealed(observer);
    expect(out.battle).not.toHaveProperty('disclosed');
    expect(
      required(required(out.battle).revealed)[0].pieces.map((piece) => required(piece.items[0].artwork).name)
    ).toContain('Secret card');
  });

  it('retains revealed declarations when a card returns to hand and resolves only matching public choices', async () => {
    await accepted(a, { kind: 'hand-take' as const, pieceId: 'treachery-card-loose' });
    const battleId = await start();
    await accepted(a, {
      kind: 'battle-plan' as const,
      battleId,
      plan: plan(2, 1, {
        cardIds: [required(required((await syncView(a)).snapshot.hand).find((piece) => piece.kind === 'card')).id],
      }),
    });
    await ready(battleId);
    await revealed();
    await accepted(a, {
      kind: 'hand-take' as const,
      pieceId: required(
        (await syncView(a)).snapshot.table.pieces.find(
          (piece) => piece.battleOverlay === battleId && piece.kind === 'card'
        )
      ).id,
    });
    await accepted(a, { kind: 'battle-outcome' as const, battleId, outcome: 'left' });
    const opposing = await accepted(b, { kind: 'battle-outcome' as const, battleId, outcome: 'right' });
    expect(required(opposing.snapshot.battle).sides.map((side) => required(side).choice)).toEqual(['left', 'right']);
    expect(
      (await sendCommand(observer, { kind: 'battle-outcome' as const, battleId, outcome: 'left' })).reply.type
    ).toBe('rejected');
    const resolved = await accepted(b, { kind: 'battle-outcome' as const, battleId, outcome: 'left' });
    expect(resolved.snapshot.battle).toBeNull();
    expect(required(required(resolved.snapshot.battleResults)[0].plans[0].pieces[0].items[0].artwork).name).toBe(
      'Secret card'
    );
    expect((await syncView(a)).snapshot.hand).toHaveLength(1);
    expect(resolved.snapshot.table.pieces.some((piece) => piece.id === 'treachery-card-loose')).toBe(false);
    expect((await runtime.exec('SELECT * FROM battle_results')).length).toBe(1);
    expect((await sendCommand(a, { kind: 'battle-outcome' as const, battleId, outcome: 'right' })).reply.type).toBe(
      'rejected'
    );
  });

  it('holds the phase from the moment a marker is placed, and cancels a revealed battle the sides cannot agree on', async () => {
    const placed = await accepted(a, {
      kind: 'battle-start' as const,
      anchor: [0.95, 0.18, -3.05],
    });
    expect((await sendCommand(b, { kind: 'phase' as const })).reply).toMatchObject({
      type: 'rejected' as const,
      message: 'A battle is still open. Resolve or cancel it before moving to the next phase.',
    });
    const battleId = required(placed.snapshot.battle).id;
    await accepted(a, { kind: 'battle-claim' as const, battleId, side: 0 });
    await accepted(b, { kind: 'battle-claim' as const, battleId, side: 1 });
    await accepted(a, { kind: 'battle-plan' as const, battleId, plan: plan() });
    await ready(battleId);
    await revealed();
    const held = await sendCommand(a, { kind: 'phase' as const });
    expect(held.reply).toMatchObject({
      type: 'rejected' as const,
      message: 'A battle is still open. Resolve or cancel it before moving to the next phase.',
    });
    await accepted(a, { kind: 'battle-outcome' as const, battleId, outcome: 'left' });
    await accepted(b, { kind: 'battle-outcome' as const, battleId, outcome: 'right' });
    expect((await sendCommand(observer, { kind: 'battle-cancel' as const, battleId })).reply.type).toBe('rejected');
    const cancelled = await accepted(b, { kind: 'battle-cancel' as const, battleId });
    expect(cancelled.snapshot.battle).toBeNull();
    expect(required(cancelled.snapshot.battleResults)[0]).toMatchObject({ id: battleId, outcome: 'none' });
    expect(cancelled.snapshot.table.pieces.some((piece) => piece.battleOverlay)).toBe(false);
    expect((await sendCommand(a, { kind: 'phase' as const })).reply.type).not.toBe('rejected');
  });

  it('resolves a revealed battle with the winner one side called when the other has not contradicted it', async () => {
    const placed = await accepted(a, {
      kind: 'battle-start' as const,
      anchor: [0.95, 0.18, -3.05],
    });
    const battleId = required(placed.snapshot.battle).id;
    await accepted(a, { kind: 'battle-claim' as const, battleId, side: 0 });
    await accepted(b, { kind: 'battle-claim' as const, battleId, side: 1 });
    await accepted(a, { kind: 'battle-plan' as const, battleId, plan: plan() });
    await ready(battleId);
    await revealed();
    await accepted(a, { kind: 'battle-outcome' as const, battleId, outcome: 'left' });
    const resolved = await accepted(b, { kind: 'battle-cancel' as const, battleId });
    expect(resolved.snapshot.battle).toBeNull();
    expect(required(resolved.snapshot.battleResults)[0]).toMatchObject({ id: battleId, outcome: 'left' });
  });

  it('holds the phase against going back while a battle is open', async () => {
    const placed = await accepted(a, {
      kind: 'battle-start' as const,
      anchor: [0.95, 0.18, -3.05],
    });
    expect((await sendCommand(b, { kind: 'phase' as const, direction: -1 })).reply).toMatchObject({
      type: 'rejected' as const,
      message: 'A battle is still open. Resolve or cancel it before going back a phase.',
    });
    const battleId = required(placed.snapshot.battle).id;
    await accepted(a, { kind: 'battle-cancel' as const, battleId });
    const back = await accepted(b, { kind: 'phase' as const, direction: -1 });
    expect(back.snapshot.phase).toBe(5);
  });

  it('rejects competing starts and claims, counts exact support and refunds a mode switch', async () => {
    const battleId = await start();
    expect((await sendCommand(b, { kind: 'battle-start' as const, anchor: [0, 0, 0] })).reply.type).toBe('rejected');
    expect((await sendCommand(a, { kind: 'battle-claim' as const, battleId, side: 1 })).reply.type).toBe('rejected');
    expect((await sendCommand(a, { kind: 'battle-plan' as const, battleId, plan: plan(2, 3) })).reply.type).toBe(
      'rejected'
    );
    await accepted(a, { kind: 'battle-plan' as const, battleId, plan: plan(5, 5) });
    const switched = await accepted(a, {
      kind: 'battle-plan' as const,
      battleId,
      plan: plan(5, 5, { mode: 'custom' as const }),
    });
    expect(required(switched.snapshot.battlePlan).troops).toEqual([]);
    expect(required(switched.snapshot.battlePlan).spice).toBe(0);
    expect(required(switched.snapshot.spiceReserve).balance).toBe(10);
    expect((await sendCommand(a, { kind: 'phase' as const })).reply.type).toBe('rejected');
    expect(required((await syncView(a)).snapshot.battle).id).toBe(battleId);
    expect((await sendCommand(a, { kind: 'battle-ready' as const, battleId, ready: true })).reply.type).not.toBe(
      'rejected'
    );
  });
  it('keeps physical troop discs on the board and prevents reset from duplicating private pieces', async () => {
    expect((await sendCommand(a, { kind: 'hand-take' as const, pieceId: 'harkonnen-force-loose' })).reply.type).toBe(
      'rejected'
    );
    await accepted(a, { kind: 'hand-take' as const, pieceId: 'treachery-card-loose' });
    expect((await sendCommand(a, { kind: 'reset' as const })).reply.type).toBe('rejected');
    expect((await syncView(a)).snapshot.hand).toHaveLength(1);
    expect((await syncView(a)).snapshot.table.pieces.some((piece) => piece.id === 'treachery-card-loose')).toBe(false);
    const handCard = required((await syncView(a)).snapshot.hand)[0];
    const played = await accepted(a, { kind: 'hand-play' as const, pieceId: handCard.id, position: [29, 0, 29] });
    const card = played.snapshot.table.pieces.find((piece) => piece.kind === 'card' && piece.items.length === 1);
    expect(required(card).id).not.toBe(handCard.id);
    /* A card thrown far off the table lands on the nearest edge it can rest on: the bottom shelf's far corner. */
    expect(isOnBottomShelf(required(card).position[0], required(card).position[2])).toBe(true);
    expect(required(card).items[0].faceUp).toBe(false);
    expect((await syncView(a)).snapshot.hand).toHaveLength(0);
  });

  async function playCard(position: Vector3Tuple) {
    await accepted(a, { kind: 'hand-take' as const, pieceId: 'treachery-card-loose' });
    const handCard = required((await syncView(a)).snapshot.hand)[0];
    const pieces = (await accepted(a, { kind: 'hand-play' as const, pieceId: handCard.id, position })).snapshot.table
      .pieces;
    return Object.assign(pieces, { handCard });
  }
  const cardsAt = (pieces: TablePiece[], [x, , z]: Vector3Tuple) =>
    pieces.filter((piece) => piece.kind === 'card' && Math.hypot(piece.position[0] - x, piece.position[2] - z) < 1e-9);

  it('snaps a card played from a hand into the card bay it was dropped on', async () => {
    const pieces = await playCard([5.85, 0.18, -1.2]);
    const [card] = cardsAt(pieces, [5.72, 0, -1.32]);
    expect(card.position[1]).toBeCloseTo(0.005);
    expect(card.orientation).toBe(0);
    expect(card.items.map((item) => item.faceUp)).toEqual([false]);
  });

  it('places a card played from a hand on top of the pile already in that bay', async () => {
    const rows = await runtime.exec<{ data: string }>('SELECT data FROM current_state WHERE id=1');
    const state = readHistoricalSnapshot(rows[0].data);
    const pile = state.table.pieces.find((piece) => piece.id === 'treachery-deck');
    required(pile).position = [5.72, 0.005, 0];
    required(pile).orientation = 0;
    const back = required(state.table.pieces.find((piece) => piece.id === 'treachery-card-loose')).items[0].artwork;
    required(pile).items.forEach((item, index: number) => {
      item.artwork = { ...required(back), front: `https://example.test/pile-${index}.png`, name: `Pile card ${index}` };
    });
    const count = required(pile).items.length;
    await runtime.exec('UPDATE current_state SET data=? WHERE id=1', [JSON.stringify(state)]);
    await runtime.restart();
    a = await admit('a');
    const pieces = await playCard([5.6, 0.18, 0.1]);
    const [merged, ...others] = cardsAt(pieces, [5.72, 0, 0]);
    expect(others).toEqual([]);
    expect(merged.items).toHaveLength(count + 1);
    expect(merged.items.every((item) => !item.faceUp)).toBe(true);
    /* The card that joined the pile is not traceable by the id its owner saw in hand. */
    expect(merged.items.map((item) => item.id)).not.toContain(pieces.handCard.items[0].id);
  });

  it('keeps a card played onto the board where it was dropped', async () => {
    const pieces = await playCard([1, 0.18, -1]);
    const [card] = cardsAt(pieces, [1, 0, -1]);
    expect(card.orientation).toBe(0.12);
    expect(card.items.map((item) => item.faceUp)).toEqual([false]);
  });

  it('maximizes exact support with zero costs and signed strengths and derives the custom price', async () => {
    const battleId = await start();
    const troops = [
      { faceId: 'heavy', undialed: 3, dialed: 0 },
      { faceId: 'free', undialed: 2, dialed: 0 },
      { faceId: 'negative', undialed: 2, dialed: 0 },
    ];
    expect(
      (await sendCommand(a, { kind: 'battle-plan' as const, battleId, plan: plan(0, 3, { troops }) })).reply.type
    ).toBe('rejected');
    const exact = await accepted(a, { kind: 'battle-plan' as const, battleId, plan: plan(0, 4, { troops }) });
    expect(required(exact.snapshot.battlePlan).troops.map((troop) => troop.dialed)).toEqual([2, 2, 0]);
    expect(required(exact.snapshot.battlePlan).strength).toBe(9.25);
    expect(required(exact.snapshot.spiceReserve).balance).toBe(6);
    expect(
      (
        await sendCommand(a, {
          kind: 'battle-plan' as const,
          battleId,
          plan: plan(0, 0, { troops: [{ faceId: 'incapable', undialed: 1, dialed: 0 }] }),
        })
      ).reply.type
    ).toBe('rejected');
    await accepted(a, {
      kind: 'battle-plan' as const,
      battleId,
      plan: plan(0, 4, { troops, mode: 'custom' as const }),
    });
    const custom = await accepted(a, {
      kind: 'battle-plan' as const,
      battleId,
      plan: plan(0, 999, { troops: [{ faceId: 'heavy', undialed: 1, dialed: 2 }], mode: 'custom' as const }),
    });
    expect(required(custom.snapshot.battlePlan).spice).toBe(4);
    expect(required(custom.snapshot.spiceReserve).balance).toBe(6);
  });

  it('orders cancellation and the second Ready, rejecting commands for the cancelled predecessor', async () => {
    const first = await start();
    await accepted(a, { kind: 'battle-plan' as const, battleId: first, plan: plan() });
    await accepted(a, { kind: 'battle-ready' as const, battleId: first, ready: true });
    await accepted(b, { kind: 'battle-cancel' as const, battleId: first });
    expect((await sendCommand(b, { kind: 'battle-ready' as const, battleId: first, ready: true })).reply.type).toBe(
      'rejected'
    );
    const second = await start();
    expect((await sendCommand(a, { kind: 'battle-cancel' as const, battleId: first })).reply.type).toBe('rejected');
    await ready(second);
    expect((await sendCommand(a, { kind: 'battle-cancel' as const, battleId: second })).reply.type).toBe('rejected');
    await runtime.clock(6000);
    const late = await sendCommand(a, { kind: 'battle-ready' as const, battleId: second, ready: false });
    expect(late.reply.type).toBe('rejected');
    const after = (await syncView(a)).snapshot;
    expect(required(after.battle).stage).toBe('revealed');
    expect(required(after.spiceReserve).balance).toBe(10);
  });

  /* 21 full battles of 7 commands each are needed to overflow the 20 retained results. Alone this takes ~3s, but under
     the full workers/game run it reached ~20s, past this suite's 15s budget. */
  it('retains every public reveal and result through older history reads after more than twenty battles', async () => {
    let firstId;
    for (let index = 0; index < 21; index++) {
      const battleId = await start();
      firstId ??= battleId;
      await ready(battleId);
      await runtime.clock((index + 1) * 6000);
      await accepted(a, { kind: 'battle-outcome' as const, battleId, outcome: 'none' });
      await accepted(b, { kind: 'battle-outcome' as const, battleId, outcome: 'none' });
    }
    expect((await syncView(a)).snapshot.battleResults).toHaveLength(20);
    for (const [step, stage] of [
      [1, 'revealed'],
      [2, null],
    ] as const) {
      const index = observer.messages.length;
      observer.send({ type: 'history' as const, step });
      const history = await eventually(
        () =>
          observer.messages
            .slice(index)
            .find((message): message is Extract<NativeMessage, { type: 'history' }> => message.type === 'history'),
        'older battle history'
      );
      if (stage) {
        expect(required(history.snapshot.battle).id).toBe(firstId);
      } else {
        expect(required(history.snapshot.battleResults)[0].id).toBe(firstId);
      }
      expect(history.snapshot.battlePlan).toBeNull();
      expect(history.snapshot).not.toHaveProperty('hand');
    }
  }, 60_000);

  it('cancels a revealed battle while one of its pieces is being carried', async () => {
    const battleId = await revealWithCarriedLeader('cancel-carry');
    const cancelled = await accepted(b, { kind: 'battle-cancel' as const, battleId });
    expect(cancelled.snapshot.battle).toBeNull();
    expect(required(cancelled.snapshot.battleResults)[0]).toMatchObject({ id: battleId, outcome: 'none' });
    expect(cancelled.snapshot.table.pieces.some((piece) => piece.battleOverlay)).toBe(false);
  });

  it.each(['movement-first', 'resolution-first'])('serializes overlay movement and resolution: %s', async (order) => {
    const battleId = await revealWithCarriedLeader('leader-carry');
    const drop: Extract<ClientMessage, { type: 'drop' }> = {
      type: 'drop' as const,
      commandId: 'leader-drop',
      carryId: 'leader-carry',
      position: [-2, 0.38, 2],
      orientation: 0,
    };
    async function move() {
      const index = a.messages.length;
      a.send(drop);
      return eventually(
        () =>
          a.messages
            .slice(index)
            .find(
              (message) =>
                ('completedCommandId' in message && message.completedCommandId === 'leader-drop') ||
                ('requestId' in message && message.requestId === 'leader-drop')
            ),
        'leader movement'
      );
    }
    if (order === 'movement-first') {
      expect((await move()).type).not.toBe('rejected');
    }
    await accepted(a, { kind: 'battle-outcome' as const, battleId, outcome: 'none' });
    await accepted(b, { kind: 'battle-outcome' as const, battleId, outcome: 'none' });
    if (order === 'resolution-first') {
      expect((await move()).type).toBe('rejected');
    }
    const final = (await syncView(a)).snapshot;
    const leaders = final.table.pieces.filter((piece) => piece.id === 'fixture-leader');
    expect(leaders).toHaveLength(1);
    expect(leaders[0].battleOverlay).toBeUndefined();
    if (order === 'movement-first') {
      /* The leader lands where it was let go, stepping in just clear of its territory's border. */
      expect(Math.hypot(leaders[0].position[0] + 2, leaders[0].position[2] - 2)).toBeLessThan(0.2);
    }
    expect(required(final.battleResults)[0].plans[0].leaderIds).toEqual(['fixture-leader']);
    expect(required(final.spiceReserve).balance).toBe(10);
  });
  it('rejects invalid anchors, unavailable resources, duplicate choices and locked plan edits', async () => {
    expect((await sendCommand(a, { kind: 'battle-start' as const, anchor: [29, 0, 29] })).reply.type).toBe('rejected');
    const battleId = await start();
    expect(
      messageOf(
        (await sendCommand(a, { kind: 'battle-plan' as const, battleId, plan: plan(12, 12) })).reply,
        'rejected'
      ).message
    ).toBe('There is not enough spice in the spice reserve for this plan.');
    const invalid = [
      plan(12, 12),
      plan(1, 0, { leaderIds: ['harkonnen-force-loose'] }),
      plan(1, 0, { cardIds: ['not-owned'] }),
      plan(1, 0, {
        troops: [
          { faceId: 'harkonnen-front', undialed: 1, dialed: 0 },
          { faceId: 'harkonnen-front', undialed: 1, dialed: 0 },
        ],
      }),
      plan(1, 0, { troops: [{ faceId: 'harkonnen-front', undialed: Number.MAX_SAFE_INTEGER, dialed: 1 }] }),
    ];
    for (const input of invalid) {
      expect((await sendCommand(a, { kind: 'battle-plan' as const, battleId, plan: input })).reply.type).toBe(
        'rejected'
      );
    }
    expect((await sendCommand(b, { kind: 'battle-plan' as const, battleId, plan: plan() })).reply.type).toBe(
      'rejected'
    );
    expect((await sendCommand(observer, { kind: 'hand-take' as const, pieceId: 'fixture-leader' })).reply.type).toBe(
      'rejected'
    );
    expect((await sendCommand(a, { kind: 'battle-outcome' as const, battleId, outcome: 'none' })).reply.type).toBe(
      'rejected'
    );
    await accepted(a, { kind: 'hand-take' as const, pieceId: 'treachery-card-loose' });
    expect(
      (
        await sendCommand(a, {
          kind: 'battle-plan' as const,
          battleId,
          plan: plan(1, 0, { cardIds: ['treachery-card-loose', 'treachery-card-loose'] }),
        })
      ).reply.type
    ).toBe('rejected');
    expect(
      (
        await sendCommand(a, {
          kind: 'battle-plan' as const,
          battleId,
          plan: plan(1, 0, { leaderIds: ['treachery-card-loose'] }),
        })
      ).reply.type
    ).toBe('rejected');
    await accepted(a, { kind: 'battle-ready' as const, battleId, ready: true });
    expect((await sendCommand(a, { kind: 'battle-plan' as const, battleId, plan: plan() })).reply.type).toBe(
      'rejected'
    );
    expect((await sendCommand(a, { kind: 'battle-ready' as const, battleId, ready: true })).reply.type).toBe(
      'rejected'
    );
  });

  it('takes a repeated recall ballot right after a battle settles instead of failing on the stored result', async () => {
    const rows = await runtime.exec<{ data: string }>('SELECT data FROM current_state WHERE id=1');
    await runtime.exec('UPDATE current_state SET data=? WHERE id=1', [
      JSON.stringify({ ...readHistoricalSnapshot(rows[0].data), stage: 'play' }),
    ]);
    await runtime.restart();
    a = await admit('a');
    b = await admit('b');
    const step = required(required((await syncView(a)).snapshot.reviewCheckpoints).at(-1)).step;
    const review = required((await accepted(a, { kind: 'review-propose' as const, step })).snapshot.review);
    expect(review.startedAt).toBeNull();
    const battleId = await start();
    await accepted(a, { kind: 'battle-plan' as const, battleId, plan: plan() });
    await ready(battleId);
    await runtime.clock(6000);
    await revealed();
    await accepted(a, { kind: 'battle-outcome' as const, battleId, outcome: 'left' });
    const settled = await accepted(b, { kind: 'battle-cancel' as const, battleId });
    expect(required(settled.snapshot.battleResults)[0]).toMatchObject({
      id: battleId,
      revision: settled.snapshot.revision,
    });
    /* The proposer's ballot is already cast, so this changes nothing: it must not store the battle's result a second time. */
    const repeated = await sendCommand(a, {
      kind: 'review-ballot' as const,
      reviewId: review.id,
      choice: 'review' as const,
    });
    expect(repeated.reply.type).not.toBe('rejected');
    expect((await sendCommand(b, { kind: 'phase' as const })).reply.type).not.toBe('rejected');
  });
});
