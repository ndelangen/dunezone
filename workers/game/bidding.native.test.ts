import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test';

import { readSnapshot } from './native-runtime.fixture.ts';
import { required } from './native-runtime.fixture.ts';
import type { NativePeer, NativeRuntime } from './native-runtime.fixture.ts';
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

describe('Optional timed bidding through the native game boundary', { timeout: 20_000 }, () => {
  let peer: NativePeer, runtime: NativeRuntime;
  beforeEach(async () => {
    peer = await createPeer();
    runtime = await createRuntime(peer, 'game');
    if ((await provision(runtime)).status !== 200) {
      throw new Error('The native fixture did not provision.');
    }
    const rows = await runtime.exec<{ data: string }>('SELECT data FROM current_state WHERE id=1');
    const state = readSnapshot(rows[0].data);
    state.phase = 3;
    await runtime.exec('UPDATE current_state SET data=? WHERE id=1', [JSON.stringify(state)]);
    await runtime.restart();
    await runtime.clock(60_000);
  });
  afterEach(async () => {
    await runtime?.close();
    await peer?.close();
  });

  it('shares the optional clock, cancels and restarts it, then passes from a persisted alarm with nobody connected', async () => {
    const a = await admitPlayer(runtime, 'a');
    const b = await admitPlayer(runtime, 'b');
    const observer = await admitPlayer(runtime, 'observer');
    const faction = required((await syncView(a)).snapshot.spiceReserve).factionId;
    await accepted(a, { kind: 'bid-start' as const, factionId: faction });
    expect((await syncView(a)).snapshot.bidding).toMatchObject({ timed: false, deadline: null });
    const denied = await sendCommand(observer, { kind: 'bid-timing' as const, enabled: true });
    expect(denied.reply.type).toBe('rejected');
    const enabled = await accepted(a, { kind: 'bid-timing' as const, enabled: true });
    expect(enabled.snapshot.bidding).toMatchObject({ timed: true, started: false, deadline: null });
    expect((await runtime.alarm()).scheduledAt).toBeNull();
    const waiting = await accepted(a, { kind: 'bid-start' as const, factionId: faction });
    expect(waiting.snapshot.bidding).toMatchObject({ timed: true, started: false, deadline: null });
    const round = required(waiting.snapshot.bidding).round;
    const raised = await accepted(a, { kind: 'bid-raise' as const, round });
    const first = required(raised.snapshot.bidding).deadline;
    expect(required(first) - required(raised.serverNow)).toBeGreaterThan(24_000);
    expect(required(first) - required(raised.serverNow)).toBeLessThanOrEqual(25_000);
    for (const connection of [b, observer]) {
      expect(required((await syncView(connection)).snapshot.bidding).deadline).toBe(first);
    }
    await runtime.clock(62_000);
    const off = await accepted(b, { kind: 'bid-timing' as const, enabled: false });
    expect(required(off.snapshot.bidding).deadline).toBeNull();
    expect((await runtime.alarm()).scheduledAt).toBeNull();
    const resumed = await accepted(b, { kind: 'bid-timing' as const, enabled: true });
    const deadline = required(resumed.snapshot.bidding).deadline;
    expect(deadline).toBeGreaterThan(required(first));
    expect((await runtime.alarm()).scheduledAt).toBe(deadline);
    /* Twenty seconds drain the ring; passing waits through all five warning seconds. */
    await runtime.clock(required(deadline) - Date.now() - 2500);
    await runtime.alarm(true);
    expect(required((await syncView(a)).snapshot.bidding).turn).toBe(faction);
    for (const connection of [a, b, observer]) {
      connection.socket.close();
    }
    await runtime.restart();
    await runtime.clock(required(deadline) - Date.now() + 100);
    await runtime.alarm(true);
    await eventually(async () => {
      const rows = await runtime.exec<{ data: string }>('SELECT data FROM current_state WHERE id=1');
      return required(readSnapshot(rows[0].data).bidding).turn !== faction;
    }, 'automatic pass without a connected browser');
    const rejoined = await admitPlayer(runtime, 'a');
    const next = (await syncView(rejoined)).snapshot.bidding;
    expect(next).toMatchObject({ timed: true, started: true, bid: { factionId: faction, amount: 1 } });
    expect(required(next).deadline).toBeGreaterThan(required(deadline));
  });

  /* A game in play, with two players, where the first has raised a timed bid. */
  async function timedBidInPlay() {
    const rows = await runtime.exec<{ data: string }>('SELECT data FROM current_state WHERE id=1');
    await runtime.exec('UPDATE current_state SET data=? WHERE id=1', [
      JSON.stringify({ ...readSnapshot(rows[0].data), stage: 'play' }),
    ]);
    await runtime.restart();
    const a = await admitPlayer(runtime, 'a');
    const b = await admitPlayer(runtime, 'b');
    const faction = required((await syncView(a)).snapshot.spiceReserve).factionId;
    await accepted(a, { kind: 'bid-timing' as const, enabled: true });
    const { round } = required(
      (await accepted(a, { kind: 'bid-start' as const, factionId: faction })).snapshot.bidding
    );
    const raised = await accepted(a, { kind: 'bid-raise' as const, round });
    const deadline = required(required(raised.snapshot.bidding).deadline);
    return { a, b, faction, raised, deadline };
  }

  /* Whether the room's alarm still fires by the bid deadline. Once the room goes quiet its sweep stops and hands
     pass expiries to the alarm, so a held bid shows as no alarm or one set well after the deadline. */
  async function alarmWaitsOn(deadline: number) {
    const at = (await runtime.alarm()).scheduledAt;
    return at !== null && at <= deadline;
  }

  /* A game in play with a raised timed bid, then a review the second player agrees to, which pauses the bid clock. */
  async function timedBidUnderReview() {
    const { a, b, faction, raised, deadline } = await timedBidInPlay();
    const left = deadline - required(raised.serverNow);
    const step = required(required((await syncView(a)).snapshot.reviewCheckpoints).at(-1)).step;
    const review = required((await accepted(a, { kind: 'review-propose' as const, step })).snapshot.review);
    const started = await accepted(b, {
      kind: 'review-ballot' as const,
      reviewId: review.id,
      choice: 'review' as const,
    });
    expect(required(started.snapshot.review).startedAt).not.toBeNull();
    expect(await alarmWaitsOn(deadline)).toBe(false);
    return { a, b, faction, deadline, left, review };
  }

  it('holds a timed bid while the table reviews, then resumes it with the time it had left', async () => {
    const { a, b, faction, deadline, left, review } = await timedBidUnderReview();
    await runtime.clock(deadline - Date.now() + 30_000);
    await runtime.alarm(true);
    expect(required((await syncView(a)).snapshot.bidding)).toMatchObject({ turn: faction, deadline });

    const ended = await accepted(b, { kind: 'review-end' as const, reviewId: review.id });
    const resumed = required(required(ended.snapshot.bidding).deadline);
    /* The bid keeps the time it had when the review started, which is at most what it had at the raise. */
    expect(resumed - required(ended.serverNow)).toBeLessThanOrEqual(left);
    expect(resumed - required(ended.serverNow)).toBeGreaterThan(left - 1000);
    expect((await runtime.alarm()).scheduledAt).toBe(resumed);
  });

  it('holds a timed bid while its last player has ended the game, then resumes it with the time it had left', async () => {
    const { a, b, faction, deadline } = await timedBidInPlay();
    await accepted(b, { kind: 'seat-depart' as const });
    const ended = await accepted(a, { kind: 'result-end' as const });
    expect(ended.snapshot.stage).toBe('finished');
    const left = deadline - required(ended.serverNow);
    expect(await alarmWaitsOn(deadline)).toBe(false);

    /* Long past the old deadline, the bid has not moved on. */
    await runtime.clock(deadline - Date.now() + 30_000);
    await runtime.alarm(true);
    expect(required((await syncView(a)).snapshot.bidding)).toMatchObject({ turn: faction, deadline });

    const continued = await accepted(a, { kind: 'result-continue' as const });
    const resumed = required(required(continued.snapshot.bidding).deadline);
    /* Each command reads the server clock a few milliseconds apart from the time it reports, so allow a little either way. */
    expect(resumed - required(continued.serverNow)).toBeLessThanOrEqual(left + 50);
    expect(resumed - required(continued.serverNow)).toBeGreaterThan(left - 1000);
    expect(required(continued.snapshot.bidding).turn).toBe(faction);
    expect((await runtime.alarm()).scheduledAt).toBe(resumed);
  });

  it('counts a recall during an ended game once, so the bid still resumes with the time it had left', async () => {
    const { a, b, faction, deadline } = await timedBidInPlay();
    await accepted(b, { kind: 'seat-depart' as const });
    const ended = await accepted(a, { kind: 'result-end' as const });
    const left = deadline - required(ended.serverNow);
    /* A finished game recalls without a vote; the recall runs a minute, then closes. */
    const step = required(required(ended.snapshot.reviewCheckpoints).at(-1)).step;
    const review = required((await accepted(a, { kind: 'review-propose' as const, step })).snapshot.review);
    expect(review.startedAt).not.toBeNull();
    await runtime.clock(deadline - Date.now() + 60_000);
    const closed = await accepted(a, { kind: 'review-end' as const, reviewId: review.id });
    expect(required(closed.snapshot.bidding)).toMatchObject({ turn: faction, deadline });

    const continued = await accepted(a, { kind: 'result-continue' as const });
    const resumed = required(required(continued.snapshot.bidding).deadline);
    expect(resumed - required(continued.serverNow)).toBeLessThanOrEqual(left + 50);
    expect(resumed - required(continued.serverNow)).toBeGreaterThan(left - 1000);
  });

  it('re-arms the bid clock when the proposer of a running review deletes their account', async () => {
    const { b } = await timedBidUnderReview();
    const response = await runtime.fetch('/__play/games/fixture-game/account-deletion', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        gameId: 'fixture-game',
        secret: 'a'.repeat(64),
        userId: 'user-a',
        eventId: 'deletion-user-a',
        deletionOperationId: 'operation-user-a',
      }),
    });
    expect(response.status).toBe(200);
    const view = (await syncView(b)).snapshot;
    expect(view.review).toBeNull();
    const resumed = required(required(view.bidding).deadline);
    /* The review ended with the proposer's seat, so the resumed countdown needs its alarm back. */
    await eventually(async () => (await runtime.alarm()).scheduledAt === resumed, 'the resumed bid alarm');
  });
});
