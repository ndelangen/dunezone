import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test';

import { GUESTS_FULL_CLOSE_CODE, PLAY_PROTOCOL_VERSION } from '../../src/shared/play/protocol';
import { SPECTATOR_SEAT } from '../../src/shared/play/schema';
import { GUEST_PASS, GUEST_USER_ID } from '../../src/shared/play/seatPass';
import { GUEST_ADDRESS_LIMIT } from './connection';
import { realGame, rejected } from './native-real-game.fixture.ts';
import type { NativeConnection, NativePeer, NativeRuntime } from './native-runtime.fixture.ts';
import {
  admitPlayer,
  createPeer,
  createRuntime,
  eventually,
  openGame,
  provision,
  syncView,
} from './native-runtime.fixture.ts';

/* Signed-out visitors watch any game as a spectator does, with no account and no pass (Norbert, 2026-12-14). */
async function admitGuest(runtime: NativeRuntime, headers: Record<string, string> = {}) {
  const connection = await openGame(runtime, undefined, headers);
  connection.send({ type: 'admit', protocol: PLAY_PROTOCOL_VERSION, pass: GUEST_PASS });
  return connection;
}

const guestsSeenBy = async (connection: NativeConnection) => (await syncView(connection)).snapshot.controls?.guests;

describe('Signed-out guests watch a game', () => {
  let peer: NativePeer, runtime: NativeRuntime;
  afterEach(async () => {
    await runtime?.close();
    await peer?.close();
  });

  describe('at a real game', () => {
    beforeEach(async () => {
      ({ peer, runtime } = await realGame());
    });

    it('sees the spectators’ table as the one shared guest, counted for everyone and never asked about in Convex', async () => {
      const player = await admitPlayer(runtime, 'a');
      await syncView(player);
      const before = peer.requests.length;
      const guest = await admitGuest(runtime);
      const view = await guest.message('view');
      expect(view.viewer).toMatchObject({ userId: GUEST_USER_ID, viewerSeat: SPECTATOR_SEAT });
      /* A guest holds no hand, and is named nowhere. */
      expect(view.snapshot.hand ?? []).toEqual([]);
      expect(view.snapshot.controls?.spectators).toEqual([]);
      await eventually(async () => (await guestsSeenBy(player)) === 1, 'player counts the guest');
      expect(await guestsSeenBy(guest)).toBe(1);
      expect(peer.requests.slice(before).map((request) => request.function)).not.toContain(
        'playAdmission:seatLimitReached'
      );
      guest.socket.close();
      await eventually(async () => (await guestsSeenBy(player)) === 0, 'guest leaves the count');
    });

    it('never closes another guest’s table, though every guest shares one account', async () => {
      const first = await admitGuest(runtime);
      const { viewer } = await first.message('view');
      const second = await openGame(runtime);
      second.send({ type: 'admit', protocol: PLAY_PROTOCOL_VERSION, pass: GUEST_PASS, replaces: viewer.connectionId });
      await second.message('view');
      await syncView(first);
      expect(first.closed).toBe(false);
    });

    it('reads the game log but is refused anything that needs an account', async () => {
      const guest = await admitGuest(runtime);
      await guest.message('view');
      guest.send({ type: 'log-history', tab: 'game', before: 1_000_000 });
      await guest.message('log-history');
      expect(await rejected(guest, { kind: 'seat-request' })).toBe('Sign in to take part at the table.');
      guest.send({ type: 'nudge', requestId: 'nudge', toSeat: 'seat-1' });
      await guest.message('rejected', (message) => message.requestId === 'nudge');
      /* Still watching: a refusal is not a reason to close the table. */
      expect(guest.closed).toBe(false);
      await syncView(guest);
    });
  });

  it('takes only a few guests from one address, so they never crowd out the table', async () => {
    peer = await createPeer();
    /* Per-address limits apply only on the public site's origin. */
    runtime = await createRuntime(peer, 'game', { APPLICATION_ORIGIN: 'https://dune.zone' });
    expect((await provision(runtime)).status).toBe(200);
    const from = (address: string) => admitGuest(runtime, { 'CF-Connecting-IP': address });
    for (let index = 0; index < GUEST_ADDRESS_LIMIT; index++) {
      await (await from('203.0.113.7')).message('view');
    }
    const turnedAway = await from('203.0.113.7');
    await eventually(() => turnedAway.closed, 'extra guest closed');
    expect(turnedAway.closeCode).toBe(GUESTS_FULL_CLOSE_CODE);
    /* Another visitor still watches, and a player is still admitted. */
    await (await from('2001:db8::7')).message('view');
    await syncView(await admitPlayer(runtime, 'a'));
  });
});
