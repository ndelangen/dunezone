import type { createKit } from './kit';
import { taggedSeat } from './ring';
import { transform } from './tableGeometry';
import type { createTableKit } from './tableKit';

type Services = Pick<ReturnType<typeof createTableKit>, 'files' | 'pieces' | 'table' | 'ring' | 'spots'>;
type Place = Parameters<typeof createKit>[0]['payments']['place'];
type Order = { token: GObject; amounts: Partial<Record<PlayerColor, number>> };

const dropHint =
  'Drop spice on another crest to leave a stack by their shield. Drop it on your own crest to put it away.';
const offerHint = 'Drop your alliance stand here to offer an alliance.';
const orderHint = 'Type an amount. Drop this crest on another crest or the bank to pay. Flip to cancel.';

/* Replace old instructions in place. A faction may have custom text on the same line. */
function updateLine(line: string) {
  const bribe = line.indexOf('Drop spice on another crest to pay or leave a bribe.');
  if (bribe >= 0) {
    line = line.slice(0, bribe) + dropHint;
  }
  const start = line.indexOf('Type an amount. Drop this crest ');
  const end = 'Turn for a bribe. Flip to cancel.';
  if (start >= 0 && line.includes(end, start)) {
    const suffixes = line.split(end);
    return line.slice(0, start) + orderHint + suffixes.at(-1);
  }
  return line;
}

export function updateCrestText(text: string) {
  return text
    .replaceAll('Turn to receive bribes or payments.', dropHint)
    .replaceAll('During movement, flip when done.', 'During movement or battle, flip when done.')
    .replaceAll('Drop on another crest to offer an alliance.', offerHint)
    .split('\n')
    .map((line) => updateLine(line))
    .join('\n');
}

function mark({ token, amounts }: Order) {
  const back = token.is_face_down;
  const labels: string[] = [];
  for (const [color, amount] of Object.entries(amounts)) {
    labels.push(
      `<Text position="0 62 ${back ? 9 : -17}" rotation="0 ${back ? 180 : 0} 180" visibility="${color}" ` +
        'width="370" height="90" fontSize="66" scale="0.4 0.4 0.4" color="#FFEBB9" outline="#12232B" ' +
        `outlineSize="5 5" raycastTarget="false">Pay ${amount}</Text>`
    );
  }
  token.UI.setXml(labels.join(''));
  return labels.length;
}

function erase({ token }: Order) {
  if (!token.isDestroyed()) {
    token.UI.setXml('');
  }
}

export function createPaymentCrests({ files, pieces, table, ring, spots }: Services) {
  const place: Place = (put, seat, name, definition, spice, warn) => {
    const { data, token } = definition;
    const contents: GObjectData[] = [];
    for (let i = 1; i <= Math.min(500, data.rules.spiceCount); i++) {
      contents.push(pieces.spice(spice.front));
    }
    const purse = pieces.personalCase('Spice', 'dz:purse:' + seat, 'spice', 0.8, contents);
    put(purse, table.caseX, table.leaderRail);
    if (token === undefined) {
      warn('Missing faction token for ' + name);
      return;
    }
    const crest = {
      ...pieces.tile(name, token, undefined, 1.9, false, data.themeColor),
      AttachedDecals: [
        {
          CustomDecal: { Name: 'Sitting out', ImageURL: files.url('/obj/rim/sitting-out.png'), Size: 1 },
          /* The back is at the tile pivot. Project just through that face. */
          Transform: { ...transform(0, -0.01, 0, 0, 2, 2, 0.12), rotX: -90 },
        },
      ],
    };
    crest.CustomImage.CustomTile.Thickness = ring.depth;
    crest.Hands = false;
    crest.HideWhenFaceDown = false;
    crest.GMNotes = 'dz:faction:' + seat;
    crest.Description = [
      dropHint,
      offerHint,
      orderHint,
      'Drop on your shield to open or close your faction sheet.',
      'Drop troops here to return them. Flip to sit out of bidding or rejoin. During movement or battle, flip when done.',
      'At CHOAM Charity, flip for one spice or type your claim.',
      'During collection, drop this crest on a spice pile to collect it.',
      data.rules.startText ?? '',
    ].join('\n');
    /* Ring.stage assigns the public socket after seating. */
    put(crest, 0, 0);
    spots.place(put, seat);
  };

  let orders: Partial<Record<number, Order>> = {};
  const explained = new Set<PlayerColor>();

  function cancel() {
    for (const order of Object.values(orders)) {
      if (order) {
        erase(order);
      }
    }
    orders = {};
  }

  /* Each player can prepare a different payment on the same crest. */
  function setAmount(seat: number, token: GObject, color: PlayerColor, amount?: number) {
    let order = orders[seat];
    if (!order || order.token !== token) {
      if (amount === undefined) {
        return;
      }
      if (order) {
        erase(order);
      }
      order = { token, amounts: {} };
      orders[seat] = order;
    }
    if (amount === undefined) {
      delete order.amounts[color];
    } else {
      order.amounts[color] = amount;
    }
    if (mark(order) === 0) {
      delete orders[seat];
    }
    if (amount !== undefined && !explained.has(color)) {
      table.notify('Drop this crest on another crest or the bank to pay. Flip to cancel.', color);
      explained.add(color);
    }
  }

  function typedAmount(seat: number, color: PlayerColor, token?: GObject) {
    const order = orders[seat];
    if (order && (!token || token === order.token) && !order.token.isDestroyed()) {
      return order.amounts[color];
    }
    return undefined;
  }

  /* Another player's flip moves the private prompt to the face that lands. */
  function refreshPrompt(seat: number, order: Order) {
    Wait.frames(() => {
      if (orders[seat] === order && !order.token.isDestroyed()) {
        mark(order);
      }
    }, 16);
  }

  function tryRotate(token: GObject, color: PlayerColor, flip: number, oldFlip: number) {
    const seat = taggedSeat(token.getGMNotes());
    if (seat === undefined) {
      return true;
    }
    if (!table.participating(color)) {
      return false;
    }
    const order = orders[seat];
    if (!order || order.token !== token) {
      return true;
    }
    if (order.amounts[color] === undefined) {
      if (flip !== oldFlip) {
        refreshPrompt(seat, order);
      }
      return true;
    }
    if (flip !== oldFlip) {
      setAmount(seat, token, color);
      table.notify('Payment cancelled. Flip again to turn the token over.', color);
    }
    return false;
  }

  return { place, cancel, setAmount, typedAmount, tryRotate };
}
