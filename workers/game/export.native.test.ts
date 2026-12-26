import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test';

import type { NativePeer, NativeRuntime } from './native-runtime.fixture.ts';
import { admitPlayer, createPeer, createRuntime, provision } from './native-runtime.fixture.ts';

const CREDENTIALS = { gameId: 'fixture-game', secret: 'a'.repeat(64) };

describe("An operator's export of a game", () => {
  let peer: NativePeer, runtime: NativeRuntime;
  beforeEach(async () => {
    peer = await createPeer();
  });
  afterEach(async () => {
    await runtime?.close();
    await peer?.close();
  });

  const post = (body: unknown, gameId = 'fixture-game') =>
    runtime.fetch(`/__play/games/${gameId}/export`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

  it('answers with the scrubbed game copy for the game credential, and refuses anything else', async () => {
    runtime = await createRuntime(peer, 'game');
    expect((await provision(runtime)).status).toBe(200);
    await admitPlayer(runtime, 'a', { displayName: 'Synthetic A' });

    expect((await post({ ...CREDENTIALS, secret: 'b'.repeat(64) })).status).toBe(403);
    expect((await post({ ...CREDENTIALS, gameId: 'other-game' })).status).toBe(403);
    expect((await post({ ...CREDENTIALS, extra: true })).status).toBe(403);
    expect((await post(CREDENTIALS, 'other-game')).status).toBe(403);

    const answer = await post(CREDENTIALS);
    expect(answer.status).toBe(200);
    const exported = (await answer.json()) as Record<string, unknown>;
    expect(exported).toMatchObject({ format: 'dunezone-game-report-v1', gameId: 'fixture-game' });
    expect(exported).toHaveProperty('state');
    expect(exported).toHaveProperty('events.game');
    expect(exported).toHaveProperty('conversations');
    /* The game's own credential never leaves the room. */
    expect(JSON.stringify(exported)).not.toContain(CREDENTIALS.secret);
  });
});
