import { canDraw, checkPiles, inOrder, inspected, matches, merge, position, recordPile } from './deckPiles';
import type { DeckPlay, Table } from './deckState';
import { arc, find } from './motion';
import { inside, outside, row } from './supplyLayout';
import type { Card } from './treachery';
import { vector } from './vector';

type ReturnSlot = 'current' | 'waiting';
type Stop = (this: void, message?: string) => void;

function stackPosition(piece: GObject, draw?: GObject) {
  const target = position('treachery');
  if (draw) {
    target[1] =
      draw.getPosition().y + draw.getBoundsNormalized().size.y / 2 + piece.getBoundsNormalized().size.y / 2 + 0.35;
  }
  return target;
}

function holdClear(piece: GObject, stop: Stop) {
  piece.setLock(true);
  piece.interactable = true;
  arc(piece, vector(-(inside + outside) / 2, 4.5, row / 2), 0, 0.3, 0.3, () => {
    stop('Both treachery slots filled. Unlock the floating cards and return them by hand.');
  });
}

/* Return the queue first so the unsold lot stays on top even after a reload. */
export function createUnsoldReturn({ transfer, piles, wellAt, update }: Table) {
  function recover(piece: GObject, key: ReturnSlot, guid: string, occupied: GObject | undefined, stop: Stop) {
    if (occupied) {
      holdClear(piece, stop);
      return;
    }
    arc(piece, position(key), 0, 0.38, 0.84, () => {
      if (piles(guid)[key]) {
        holdClear(piece, stop);
        return;
      }
      stop();
    });
  }

  function createStackCheck(
    key: ReturnSlot,
    expected: Card[],
    returning: (this: void) => boolean,
    complete: (this: void, key: ReturnSlot, draw: GObject) => void,
    stop: Stop
  ) {
    let checks = 0;
    function confirm() {
      if (!returning()) {
        return;
      }
      const slots = piles();
      const draw = slots.treachery;
      /* TTS may report the consumed object beside the merged deck for several frames. */
      if (slots.conflicts.treachery || !draw || draw.spawning) {
        if (++checks < 12) {
          Wait.frames(confirm, 3);
          return;
        }
        stop();
        return;
      }
      if (slots[key] || !canDraw(draw) || !inOrder(draw, expected)) {
        stop();
        return;
      }
      complete(key, draw);
    }
    return confirm;
  }

  return function returnUnsold(play: DeckPlay) {
    const { auction, bidder } = play;
    if (transfer.busy() || !bidder?.unsold || !bidder.lot || inspected(getObjectFromGUID(bidder.lot))) {
      return;
    }
    const bid = bidder;
    function stop(
      message = 'Check the treachery piles. Return the waiting cards to the deck, then put the unsold card on top.'
    ) {
      transfer.finish();
      auction.returning = undefined;
      bid.unsold = undefined;
      printToAll(message);
    }
    const saved = auction.order;
    if (!saved || saved.step !== play.phaseStep || bid.lot !== saved.current?.guid) {
      stop();
      return;
    }
    const order = saved;
    const token = transfer.moving();
    function returning() {
      return transfer.token() === token && auction.returning !== undefined;
    }
    /* Destroying a piece during a flight cancels the arrival callback. */
    Wait.frames(() => {
      if (returning()) {
        stop();
      }
    }, 240);
    function complete(key: ReturnSlot, draw: GObject): void {
      order[key] = undefined;
      order.treachery = recordPile(draw);
      auction.returning = undefined;
      if (key === 'waiting') {
        advance();
        return;
      }
      auction.current = undefined;
      auction.order = undefined;
      bid.lot = undefined;
      bid.unsold = undefined;
      auction.closed = play.phaseStep;
      transfer.finish();
      update(play);
      return undefined;
    }

    function advance(): void {
      const key = order.waiting ? 'waiting' : 'current';
      const original = order[key];
      if (!original) {
        stop();
        return;
      }
      const source = original;
      const expected = [...source.cards, ...(order.treachery?.cards ?? [])];
      const confirm = createStackCheck(key, expected, returning, complete, stop);
      function stack() {
        if (!returning()) {
          return;
        }
        const piece = find(source.guid);
        const slots = piles(source.guid);
        if (!piece || !matches(piece, source)) {
          stop();
          return;
        }
        if (!checkPiles(order, slots, key) || order.step !== play.phaseStep || play.bidder !== bid) {
          recover(piece, key, source.guid, slots[key], stop);
          return;
        }
        if (slots.treachery && !merge(piece, slots.treachery)) {
          stop();
          return;
        }
        Wait.frames(confirm, 3);
      }
      if (auction.returning) {
        const piece = find(source.guid);
        if (piece && wellAt(piece.getPosition()) === 'treachery' && matches(piece, source)) {
          stack();
          return;
        }
        confirm();
        return;
      }
      const slots = piles();
      const piece = slots[key];
      if (!piece || !checkPiles(order, slots)) {
        stop();
        return;
      }
      const target = stackPosition(piece, slots.treachery);
      auction.returning = key;
      arc(piece, target, 0, 0.38, 0.84, stack);
      return undefined;
    }
    advance();
  };
}
