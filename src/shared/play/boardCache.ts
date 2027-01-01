import type { BoardCapture } from './capture';
import type { ServerMessage } from './protocol';

/** The exact board a page can reuse in full views and history from its authenticated game. */
export class BoardCache {
  private cached?: { hash: string; board: BoardCapture };

  get hash() {
    return this.cached?.hash;
  }

  clear() {
    this.cached = undefined;
  }

  restore(message: ServerMessage): ServerMessage | undefined {
    switch (message.type) {
      case 'view':
      case 'history':
        break;
      default:
        return message;
    }
    if (!message.boardHash) {
      return message;
    }
    const { boardHash, snapshot } = message;
    if (snapshot.board) {
      this.remember(boardHash, snapshot.board, message.type === 'view');
      return message;
    }
    if (this.cached?.hash === boardHash) {
      return { ...message, snapshot: { ...snapshot, board: this.cached.board } };
    }
    return undefined;
  }

  /** A checkpoint can start the cache, and only a live view can replace it. */
  private remember(hash: string, board: BoardCapture, live: boolean) {
    if (live || !this.cached) {
      this.cached = { hash, board };
    }
  }
}
