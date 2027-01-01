import type { WorkerIdentity } from './protocol';

/*
 * A stand-in for the browser's WebSocket, which Convex's client takes as `webSocketConstructor`.
 * Its frames go to a story's backend instead of a deployment, so the real ConvexReactClient and Convex's own hooks run unchanged.
 */

type SocketBackend = {
  /** `fail` closes the socket from the server's side, as a dropped connection would. */
  open: (connection: number, deliver: (data: string) => void, fail: () => void) => void;
  send: (connection: number, data: string) => void;
  close: (connection: number) => void;
};

let nextConnection = 1;

export function storySocketClass(backend: SocketBackend): typeof WebSocket {
  class StoryWebSocket {
    static readonly CONNECTING = 0;
    static readonly OPEN = 1;
    static readonly CLOSING = 2;
    static readonly CLOSED = 3;
    readonly connection = nextConnection++;
    readyState = StoryWebSocket.CONNECTING;
    onopen: ((event: Event) => void) | null = null;
    onmessage: ((event: MessageEvent) => void) | null = null;
    onclose: ((event: CloseEvent) => void) | null = null;
    onerror: ((event: Event) => void) | null = null;

    constructor(readonly url: string) {
      backend.open(
        this.connection,
        (data) => {
          if (this.readyState === StoryWebSocket.OPEN) {
            this.onmessage?.(new MessageEvent('message', { data }));
          }
        },
        () => {
          if (this.readyState !== StoryWebSocket.CLOSED) {
            this.readyState = StoryWebSocket.CLOSED;
            this.onclose?.(new CloseEvent('close', { code: 1011, reason: 'The story backend stopped.' }));
          }
        }
      );
      queueMicrotask(() => {
        if (this.readyState === StoryWebSocket.CONNECTING) {
          this.readyState = StoryWebSocket.OPEN;
          this.onopen?.(new Event('open'));
        }
      });
    }

    send(data: string) {
      if (this.readyState === StoryWebSocket.OPEN) {
        backend.send(this.connection, data);
      }
    }

    close(code = 1000, reason = '') {
      if (this.readyState === StoryWebSocket.CLOSED) {
        return;
      }
      this.readyState = StoryWebSocket.CLOSED;
      backend.close(this.connection);
      queueMicrotask(() => this.onclose?.(new CloseEvent('close', { code, reason })));
    }
  }
  return StoryWebSocket as unknown as typeof WebSocket;
}

function base64Url(text: string) {
  let binary = '';
  for (const byte of new TextEncoder().encode(text)) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

/** An unsigned JWT carrying the story's identity. Only the story's worker reads it. */
export function storyToken(identity: WorkerIdentity): string {
  const header = base64Url(JSON.stringify({ alg: 'none', typ: 'JWT' }));
  return `${header}.${base64Url(JSON.stringify(identity))}.`;
}

/*
 * The backend of a story with no database: the client connects and its sign-in is accepted,
 * but no query is ever answered and every mutation and action is refused, as Storybook's Convex stand-ins always behaved.
 */
const UNCONFIGURED: Record<string, string> = {
  Mutation: 'Unconfigured Storybook Convex mutation',
  Action: 'Unconfigured Storybook Convex action',
};

function encodeTs(value: number) {
  const bytes = new Uint8Array(8);
  /* The inert server's timestamp never leaves zero. */
  bytes[0] = value & 0xff;
  return btoa(String.fromCharCode(...bytes));
}

export function inertSocketClass(): typeof WebSocket {
  const servers = new Map<
    number,
    {
      deliver: (data: string) => void;
      querySet: number;
      identity: number;
      ts: number;
      ping: ReturnType<typeof setInterval>;
    }
  >();
  const reply = (connection: number, message: Record<string, unknown>) => {
    const server = servers.get(connection);
    if (server) {
      queueMicrotask(() => server.deliver(JSON.stringify(message)));
    }
  };
  const transition = (connection: number, next: { querySet?: number; identity?: number; ts?: number }) => {
    const server = servers.get(connection);
    if (!server) {
      return;
    }
    const start = { querySet: server.querySet, identity: server.identity, ts: encodeTs(server.ts) };
    Object.assign(server, next);
    const end = { querySet: server.querySet, identity: server.identity, ts: encodeTs(server.ts) };
    reply(connection, { type: 'Transition', startVersion: start, endVersion: end, modifications: [] });
  };
  return storySocketClass({
    /* Pings keep an idle client from deciding the server has gone, which it does after a minute of silence. */
    open: (connection, deliver) =>
      servers.set(connection, {
        deliver,
        querySet: 0,
        identity: 0,
        ts: 0,
        ping: setInterval(() => reply(connection, { type: 'Ping' }), 20_000),
      }),
    close: (connection) => {
      clearInterval(servers.get(connection)?.ping);
      servers.delete(connection);
    },
    send: (connection, data) => {
      const message = JSON.parse(data) as {
        type: string;
        newVersion?: number;
        baseVersion?: number;
        requestId?: number;
      };
      if (message.type === 'ModifyQuerySet') {
        transition(connection, { querySet: message.newVersion });
      } else if (message.type === 'Authenticate') {
        transition(connection, { identity: (message.baseVersion ?? 0) + 1 });
      } else if (message.type in UNCONFIGURED) {
        reply(connection, {
          type: `${message.type}Response`,
          requestId: message.requestId,
          success: false,
          result: UNCONFIGURED[message.type],
          logLines: [],
        });
      }
    },
  });
}
