import { createHash } from 'node:crypto';

import type { BoardCapture } from '../../src/shared/play/capture';
import type { ServerClock, ServerMessage } from '../../src/shared/play/protocol';

export class BoardDelivery {
  private readonly hashes = new WeakMap<BoardCapture, string>();

  /** A page can name the exact retained board it holds, even over a new socket. */
  pack<T extends ServerMessage & ServerClock>(frame: T, knownBoardHash?: string) {
    if (frame.type !== 'view' && frame.type !== 'history') {
      return frame;
    }
    const { board } = frame.snapshot;
    if (!board) {
      return frame;
    }
    let boardHash = this.hashes.get(board);
    if (!boardHash) {
      boardHash = createHash('sha256').update(JSON.stringify(board)).digest('hex');
      this.hashes.set(board, boardHash);
    }
    if (knownBoardHash === boardHash) {
      const { board: _board, ...snapshot } = frame.snapshot;
      return { ...frame, boardHash, snapshot };
    }
    return { ...frame, boardHash };
  }
}
