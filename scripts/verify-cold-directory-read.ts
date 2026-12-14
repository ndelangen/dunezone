import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

import { api } from '../convex/_generated/api';
import { verifyColdPlayRead } from './lib/cold-play-read';

/** Checks directory initialization before a regular flow warms it, with the native UDF deadline unchanged. */
export function verifyColdDirectoryRead(
  url: string,
  backendPid: number | undefined,
  directory = api.playGameDirectory.getGameByAddress
) {
  return verifyColdPlayRead({
    url,
    backendPid,
    activeMs: 4,
    pauseMs: 49,
    read: async (client) => {
      const result = await client.query(directory, { address: `cold-read-${randomUUID()}` });
      /* Signed-out visitors may watch (Norbert, 2026-12-14), so an unsigned read looks the address up and finds no game there. */
      assert.deepEqual(result, { status: 'not_found' }, 'An unsigned read of an unknown address must find no game.');
    },
  });
}
