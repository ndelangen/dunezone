import { seatOf } from './hands';
import type { createTableKit } from './tableKit';

type Kit = ReturnType<typeof createTableKit>;
type Services = {
  seats: Kit['seats'];
  table: Pick<Kit['table'], 'notify'>;
  seating: Pick<Kit['seating'], 'occupant'>;
};
type Request = {
  from: PlayerSeatColor;
  sender: number | string;
  to: PlayerSeatColor;
  recipient: number | string;
  started?: number;
};
type Sender = Pick<Player, 'color' | 'steam_id'>;

const cancelPrefix = '!cancel';
const whisperPrefix = '!whisper';

function skipSpaces(text: string, start: number) {
  let index = start;
  while (index < text.length && ' \t\r\n\v\f'.includes(text[index])) {
    index++;
  }
  return index;
}

/* Reserve the whole prefix, even when the command is malformed. */
export function privateCommand(text: string) {
  const start = skipSpaces(text, 0);
  const lower = text.slice(start).toLowerCase();
  if (lower.startsWith(cancelPrefix) && skipSpaces(lower, cancelPrefix.length) === lower.length) {
    return { cancel: true };
  }
  if (lower.startsWith(whisperPrefix)) {
    const end = start + whisperPrefix.length;
    const body = skipSpaces(text, end);
    return { cancel: false, text: body > end && body < text.length ? text.slice(body) : undefined };
  }
  return undefined;
}

/* Preserve the player's punctuation without letting the chat renderer interpret markup. */
const markup: Partial<Record<string, string>> = { '[': '［', ']': '］', '<': '‹', '>': '›' };
export function chatText(text: string) {
  let message = '';
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    message += code < 32 || code === 127 ? ' ' : (markup[text[i]] ?? text[i]);
  }
  return message;
}

export function createWhispers({ seats, table, seating }: Services, title: (seat: number) => string) {
  const requests = new Map<PlayerColor, Request>();

  function present(request: Request) {
    return seating.occupant(request.from) === request.sender && seating.occupant(request.to) === request.recipient;
  }

  /* Rejoining a seat cancels a selection even when the Steam ID stays the same. */
  function changed(color: PlayerColor) {
    // Snapshot first. Deleting a key breaks the next link in TypeScriptToLua's Map iterator.
    for (const request of Array.from(requests.values())) {
      const seatChanged = color === request.from || color === request.to;
      if (seatChanged || !present(request)) {
        requests.delete(request.from);
      }
    }
  }

  function whisper(from: number, to: number) {
    const color = seats()[from - 1];
    const target = seats()[to - 1];
    const sender = seating.occupant(color);
    const recipient = seating.occupant(target);
    requests.delete(color);
    const unoccupied = typeof sender === 'boolean' || typeof recipient === 'boolean';
    if (unoccupied || from === to) {
      table.notify("Whisper unavailable. Choose another seated player's crest. Ordinary chat is public.", color);
      return;
    }
    requests.set(color, { from: color, sender, to: target, recipient, started: Time?.time });
    table.notify(
      'To message ' +
        title(to) +
        ', type !whisper followed by your message within two minutes. ' +
        'Type !cancel to clear the recipient. Ordinary chat is public.',
      color
    );
  }

  function staleRequest(request: Request, sender: Sender) {
    return (
      request.sender !== sender.steam_id ||
      !present(request) ||
      (request.started !== undefined && Time.time - request.started >= 120)
    );
  }

  function destination(color: PlayerColor, sender: Sender, request?: Request) {
    const from = seatOf(seats(), color);
    if (!request) {
      return undefined;
    }
    const to = seatOf(seats(), request.to);
    if (from === undefined || to === undefined) {
      return undefined;
    }
    if (staleRequest(request, sender)) {
      return undefined;
    }
    return { from, to, recipient: request.to };
  }

  function deliver(sender: Sender, cancel: boolean, text?: string) {
    const { color } = sender;
    const request = requests.get(color);
    if (cancel) {
      requests.delete(color);
      table.notify('Whisper cancelled.', color);
      return;
    }
    const target = destination(color, sender, request);
    if (!target) {
      requests.delete(color);
      table.notify("Whisper not sent. Right-click a player's crest and choose Whisper again.", color);
      return;
    }
    if (text === undefined) {
      table.notify('Type !whisper followed by your message, or !cancel.', color);
      return;
    }
    requests.delete(color);
    const message = chatText(text);
    printToColor('Whisper from ' + title(target.from) + '   /   ' + message, target.recipient);
    table.notify('Whisper to ' + title(target.to) + '   /   ' + message, color);
  }

  function chat(text: string, sender: Sender) {
    const command = privateCommand(text);
    if (!command) {
      return false;
    }
    try {
      deliver(sender, command.cancel, command.text);
    } catch {
      try {
        requests.delete(sender.color);
        table.notify('Whisper delivery unconfirmed. Check the seats.', sender.color);
      } catch {
        // Suppress the command in public chat even if both TTS calls failed.
      }
    }
    return true;
  }

  return { chat, whisper, changed, reset: () => requests.clear() };
}
