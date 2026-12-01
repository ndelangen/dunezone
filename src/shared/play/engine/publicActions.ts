import type { StoredSpawnContents } from '../inventory';
import type { ClientMessage, CommitMessage, DeckAction, Viewer } from '../protocol';
import { hostNow } from './host';

type Command = Extract<ClientMessage, { type: 'command' }>;
type SpawnAction = Extract<Command['action'], { kind: 'spawn-request' }>;
type Commit = {
  key: string;
  viewer: Viewer;
  message: CommitMessage;
  contents: StoredSpawnContents | undefined;
  factionId: string | undefined;
};

/** Retains deck and spawn audit details inside the session's command transaction. */
export class PublicActions {
  constructor(private readonly storage: DurableObjectStorage) {}

  record(commit: Commit) {
    if (commit.message.type !== 'command') {
      return;
    }
    const action = commit.message.action;
    switch (action.kind) {
      case 'deck-draw':
      case 'deck-shuffle':
        this.recordDeck(commit, action);
        return;
      case 'spawn-request':
        /* A load keeps what it captured, definitions and all, beside who loaded it. */
        this.write(commit, action, JSON.stringify(commit.contents));
    }
  }

  private recordDeck(commit: Commit, action: DeckAction) {
    const recorded =
      action.kind === 'deck-draw' ? { ...action, recipient: action.recipient ?? commit.factionId } : action;
    this.write(commit, recorded, null);
  }

  private write(commit: Commit, action: DeckAction | SpawnAction, contents: string | null | undefined) {
    this.storage.sql.exec(
      'INSERT INTO public_action_history VALUES(?,?,?,?,?,?)',
      commit.key,
      commit.viewer.userId,
      commit.viewer.displayName,
      JSON.stringify(action),
      contents,
      hostNow()
    );
  }
}
