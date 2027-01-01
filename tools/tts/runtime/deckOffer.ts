import type { Action } from './bidder';
import { canDraw, checkPiles, inOrder, inspected, matches, position, recordPile } from './deckPiles';
import { closed } from './deckState';
import type { DeckPlay, Table } from './deckState';
import { inHandOrHidden, isCardOrDeck } from './hands';
import { arc } from './motion';
import { cardsIn, counts } from './treachery';
import { vector } from './vector';

function keepPreparedLot(play: DeckPlay) {
  const { auction } = play;
  /* Before Start the first lot stays the same even if a player inspects it. */
  if (auction.prepared !== undefined) {
    const original = auction.order && auction.order.step === play.phaseStep ? auction.order.current : undefined;
    auction.preparedLot ??= original?.guid ?? auction.current;
    auction.current = auction.preparedLot;
  }
}

export function createOffer({ automated, piles, wellAt, transfer, update }: Table) {
  const { stop } = transfer;

  function current(play: DeckPlay, action?: Action) {
    const { auction, bidder } = play;
    if (transfer.busy()) {
      return undefined;
    }
    if (closed(play)) {
      auction.current = undefined;
      return undefined;
    }
    keepPreparedLot(play);
    if (auction.current && inspected(getObjectFromGUID(auction.current))) {
      if (action !== 'opener' && action !== 'moderate' && bidder?.turn && bidder.lot === auction.current) {
        return { ready: true };
      }
      return undefined;
    }
    const { current: lot, conflicts, waiting } = piles();
    const guid = !conflicts.current && lot?.type === 'Card' && canDraw(lot) ? lot.getGUID() : undefined;
    if (auction.prepared === undefined) {
      auction.current = guid;
    }
    const ready = guid !== undefined && guid === auction.current && lot?.resting !== false && bidder?.lot === guid;
    const queued = waiting && !conflicts.waiting && canDraw(waiting);
    if (ready && action === 'opener' && !bidder?.turn && !queued) {
      return undefined;
    }
    return { ready, waiting: queued };
  }

  function createDelivery(
    play: DeckPlay,
    source: 'waiting' | 'treachery',
    cards: ReturnType<typeof cardsIn>,
    draw: ReturnType<typeof recordPile>
  ) {
    const { auction } = play;
    function orderAt(piece: GObject, now: ReturnType<typeof piles>) {
      if (
        now.conflicts.waiting ||
        now.conflicts.treachery ||
        !inOrder(piece, cards, 0, 1) ||
        !inOrder(now[source], cards, 1)
      ) {
        return undefined;
      }
      if (source === 'waiting' ? !matches(now.treachery, draw) : !!now.waiting) {
        return undefined;
      }
      return {
        step: play.phaseStep,
        current: recordPile(piece),
        waiting: recordPile(now.waiting),
        treachery: recordPile(now.treachery),
      };
    }

    const token = transfer.moving(240);
    let elapsed = false;
    let landed = false;
    /* Keep phase changes on hold until both the flight and its settling interval finish. */
    function ready() {
      if (token === transfer.token() && elapsed && landed) {
        transfer.finish();
        update(play);
      }
    }
    Wait.frames(() => {
      elapsed = true;
      ready();
    }, 24);
    function deliver(piece: GObject) {
      if (token !== transfer.token()) {
        return;
      }
      if (
        !automated(play) ||
        piece.isDestroyed() ||
        piece.getLock() ||
        !isCardOrDeck(piece) ||
        !counts(piece.getGMNotes())
      ) {
        stop();
        return;
      }
      /* TTS updates is_face_down after takeObject returns. Turn the card before moving it. */
      piece.setRotation(vector(0, 180, 180));
      auction.order = undefined;
      auction.flight = orderAt(piece, piles(piece.getGUID()));
      arc(piece, position('current'), 0, 0.32, 0.55, () => {
        const now = piles();
        auction.flight = undefined;
        if (
          !canDraw(piece) ||
          now.conflicts.current ||
          now.current?.getGUID() !== piece.getGUID() ||
          now.conflicts.waiting ||
          now.conflicts.treachery
        ) {
          stop();
          return;
        }
        auction.order = orderAt(piece, now);
        landed = true;
        auction.current = piece.getGUID();
        ready();
      });
    }
    return deliver;
  }

  function offer(play: DeckPlay, pile?: GObject) {
    if (!automated(play) || closed(play) || !canDraw(pile)) {
      return;
    }
    const { auction } = play;
    const slots = piles();
    const previous = auction.order;
    if (slots.current || slots.conflicts.waiting || slots.conflicts.treachery || inHandOrHidden(pile)) {
      stop();
      return;
    }
    if (previous && previous.step === play.phaseStep && !checkPiles(previous, slots, 'current')) {
      stop();
      return;
    }
    const location = wellAt(pile.getPosition());
    const cards = cardsIn(pile);
    if (location !== 'waiting' && location !== 'treachery') {
      stop();
      return;
    }
    const draw = location === 'waiting' ? recordPile(slots.treachery) : undefined;
    const deliver = createDelivery(play, location, cards, draw);
    if (pile.type === 'Card') {
      deliver(pile);
      return;
    }
    const p = pile.getPosition();
    pile.takeObject({
      index: 0,
      position: vector(p.x, p.y + pile.getBoundsNormalized().size.y / 2 + 0.14, p.z),
      rotation: vector(0, 180, 180),
      smooth: false,
      callback_function: deliver,
    });
  }
  return { current, offer };
}
