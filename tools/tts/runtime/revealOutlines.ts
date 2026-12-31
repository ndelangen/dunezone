import { inHandOrHidden, isHandOrHidden } from './hands';
import { counts, role } from './treachery';

export type FanServices = {
  seats: (this: void) => readonly PlayerSeatColor[];
  find: (this: void, id: string) => GObject | undefined;
  tint: (this: void, color: string) => ColorInput;
};

type Mark = { color: string; loose?: boolean; left?: number };
type Outlines = Partial<Record<string, Mark>>;
type Play = { cardOutlines?: Outlines; order?: { seat: number; color?: string }[] };

function awaitingContact(mark: Mark) {
  return mark.loose && mark.left === undefined;
}

function removeOutline(piece: GObject, mark: Mark) {
  if (piece.isDestroyed()) {
    return;
  }
  if (awaitingContact(mark)) {
    piece.unregisterCollisions?.();
  }
  piece.highlightOff();
}

function colorFor(play: Play, seats: readonly PlayerSeatColor[], owner: PlayerSeatColor) {
  for (const row of play.order ?? []) {
    if (seats[row.seat - 1] === owner && row.color) {
      return row.color;
    }
  }
}

/* The outline survives pickup. Keep its timer separate from the memo that pickup restores. */
export function createOutlines({ seats, find, tint }: FanServices) {
  let outlines: Outlines = {};

  function forget(piece: GObject, zone?: GObject) {
    const id = piece.getGUID();
    const mark = outlines[id];
    if (!mark) {
      return;
    }
    if (zone && !isHandOrHidden(zone)) {
      return;
    }
    outlines[id] = undefined;
    removeOutline(piece, mark);
  }

  /* Save remaining seconds so a reload resumes the same countdown. An old timer belongs only to its mark. */
  function expire(piece: GObject, id: string, mark: Mark) {
    Wait.time(() => {
      if (outlines[id] !== mark || mark.left === undefined) {
        return;
      }
      if (piece.isDestroyed()) {
        outlines[id] = undefined;
        return;
      }
      mark.left--;
      if (mark.left <= 0) {
        forget(piece);
      } else {
        expire(piece, id, mark);
      }
    }, 1);
  }

  function touch(piece: GObject) {
    const id = piece.getGUID();
    const mark = outlines[id];
    if (!mark?.loose || mark.left !== undefined) {
      return;
    }
    piece.unregisterCollisions?.();
    mark.left = 4;
    expire(piece, id, mark);
  }

  function outline(piece: GObject, loose: boolean) {
    const mark = outlines[piece.getGUID()];
    if (mark) {
      mark.loose = loose;
      piece.highlightOn(tint(mark.color));
      if (awaitingContact(mark)) {
        piece.registerCollisions?.(false);
      }
    }
  }

  function resume(id: string) {
    const piece = find(id);
    if (piece?.type !== 'Card') {
      outlines[id] = undefined;
      return;
    }
    if (inHandOrHidden(piece)) {
      forget(piece);
      return;
    }
    /* Floating cards resume when the wheel finishes turning or importing. */
    const mark = outlines[id];
    if (mark?.loose) {
      outline(piece, true);
      if (mark.left !== undefined) {
        expire(piece, id, mark);
      }
    }
  }

  function start(play: Play) {
    play.cardOutlines ??= {};
    outlines = play.cardOutlines;
    for (const id in outlines) {
      resume(id);
    }
  }

  function mark(play: Play, owner: PlayerSeatColor, piece: GObject, spot: { fan?: Record<string, unknown> }) {
    const tag = piece.getGMNotes();
    if (!counts(tag) && !tag.startsWith(role + '|')) {
      return;
    }
    const color = colorFor(play, seats(), owner);
    if (color) {
      forget(piece);
      const id = piece.getGUID();
      outlines[id] = { color };
      if (!spot.fan?.[id]) {
        outline(piece, true);
      }
    }
  }

  return { forget, touch, start, mark, outline };
}
