import { createWhispers } from './crestMenuWhispers';
import { seatOf } from './hands';
import { cleanName } from './label';
import type { OrderPlay } from './order';
import type { Row } from './orderRows';
import { taggedSeat } from './ring';
import type { createTableKit } from './tableKit';

type Play = Pick<OrderPlay, 'count' | 'queue' | 'tanks' | 'storm'> & { order?: Row[]; manualTanks?: boolean };
type Kit = ReturnType<typeof createTableKit>;
type Services = {
  seats: Kit['seats'];
  table: Pick<Kit['table'], 'notify' | 'participating'>;
  seating: Pick<Kit['seating'], 'occupant'>;
  order: Pick<Kit['order'], 'seats'>;
  sheets: Pick<Kit['sheets'], 'show'>;
  shield: Pick<Kit['shield'], 'sheetPose'>;
};
type Tanks = { toggleSort: (this: void, play: Play) => void };

export function createCrestMenu(kit: Services, tanks: Tanks) {
  const { seats, table, order, sheets, shield } = kit;
  let active: Play | undefined;
  let rows: Partial<Record<number, Row>> = {};
  const whispers = createWhispers(kit, title);

  function title(seat: number) {
    const color = seats()[seat - 1];
    const row = rows[seat];
    return row ? cleanName(row.name, 'preserve') + ' (' + color + ')' : color;
  }

  function ping(from: number, to: number) {
    const color = seats()[from - 1];
    const target = seats()[to - 1];
    if (from === to) {
      table.notify("Choose another player's crest to ping them.", color);
      return;
    }
    if (!Player[target]?.seated) {
      table.notify('Nobody is sitting at ' + title(to) + '.', color);
      return;
    }
    const message = title(from) + ' pinged your crest.';
    if (typeof broadcastToColor === 'function') {
      broadcastToColor(message, target);
    } else {
      table.notify(message, target);
    }
    table.notify('Pinged ' + title(to) + '.', color);
  }

  function stormOrder(play: Play, color: PlayerColor) {
    const { storm, count } = play;
    if (storm === undefined) {
      table.notify('The storm has no starting sector yet.', color);
      return;
    }
    const names = order.seats({ count, storm }).map((seat, i) => i + 1 + '. ' + title(seat));
    table.notify('Storm order from sector ' + (storm + 1) + '\n' + names.join('   '), color);
  }

  function read(play: Play, from: number, to: number) {
    const row = rows[to];
    const color = seats()[from - 1];
    if (row?.id === undefined) {
      table.notify('This save has no faction sheet for ' + title(to) + '.', color);
      return;
    }
    sheets.show('shield:' + from, row, color, shield.sheetPose(play, from));
  }

  function bindAll(play: Play, objects = getObjects()) {
    for (const token of objects) {
      const seat = taggedSeat(token.getGMNotes());
      if (seat !== undefined && seats()[seat - 1]) {
        bind(play, token, seat);
      }
    }
  }

  function canUseMenu(play: Play, token: GObject, tag: string, color: PlayerColor) {
    return (
      active === play && !play.queue && !token.isDestroyed() && token.getGMNotes() === tag && table.participating(color)
    );
  }

  function seatedPlayer(color: PlayerColor) {
    const colors = seats();
    const from = seatOf(colors, color);
    if (from !== undefined && Player[colors[from - 1]]?.seated) {
      return from;
    }
    return undefined;
  }

  function bind(play: Play, token: GObject, to: number) {
    const tag = token.getGMNotes();
    token.clearContextMenu();

    function action(label: string, run: (this: void, color: PlayerColor) => void) {
      token.addContextMenuItem(label, (color) => {
        if (canUseMenu(play, token, tag, color)) {
          run(color);
        }
      });
    }

    function personal(label: string, run: (this: void, from: number, to: number) => void) {
      action(label, (color) => {
        const from = seatedPlayer(color);
        if (from !== undefined) {
          run(from, to);
        }
      });
    }

    personal('Read faction sheet', (from) => read(play, from, to));
    personal('Whisper', whispers.whisper);
    personal('Ping player', ping);
    action('Storm order', (color) => stormOrder(play, color));
    if (play.tanks && play.tanks.length > 0) {
      action(play.manualTanks ? 'Sort the tanks by faction' : 'Arrange the tanks by hand', () => {
        tanks.toggleSort(play);
        bindAll(play);
      });
    }
    action('How to pay and collect', (color) => {
      table.notify(
        "Drop spice on a faction crest. To pay from a case, type the amount on the payer's crest and drop it on the recipient's crest or the bank. " +
          'Flip to cancel. During CHOAM Charity, typing a number claims spice instead.\n' +
          "Payments wait in front of the recipient's shield. Right-click a stack and choose Collect spice, or drop it on the recipient's crest or spice case.",
        color
      );
    });
    action('Bidding and turns', (color) => {
      table.notify(
        "Before bidding, flip a faction's crest face down to skip it. Gold arrows mark the active crest in movement and battle. Flip it when done or flip it back to resume. Movement has a three-minute timer.",
        color
      );
    });
  }

  function start(play: Play, objects = getObjects()) {
    active = play;
    rows = {};
    whispers.reset();
    for (const row of play.order ?? []) {
      rows[row.seat] = row;
    }
    bindAll(play, objects);
  }

  return { start, chat: whispers.chat, changed: whispers.changed };
}
