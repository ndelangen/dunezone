import { canDraw, checkPiles, inOrder, matches, merge, position, publicDraw, recordPile, sameCards } from './deckPiles';
import { closed } from './deckState';
import type { DeckPlay, Split, Refill, Table } from './deckState';
import { inHandOrHidden } from './hands';
import { arc } from './motion';
import { cardsIn } from './treachery';
import { vector } from './vector';

function unsettled(piece?: GObject) {
  return piece && (piece.spawning || piece.resting === false);
}

export function createDeckQueue(
  { automated, piles, transfer, update }: Table,
  offer: (play: DeckPlay, pile?: GObject) => void
) {
  const { moving, stop } = transfer;

  function queue(play: DeckPlay, split?: Split, deck?: GObject, rest?: GObject) {
    const { auction } = play;
    auction.split = undefined;
    if (!publicDraw(deck) || (split && !publicDraw(rest))) {
      stop();
      return;
    }
    if (rest && split) {
      /* The cut halves can land in either order. The original top belongs in waiting. */
      const { cards, count } = split;
      if (!inOrder(deck, cards, 0, count)) {
        [deck, rest] = [rest, deck];
      }
      if (
        !inOrder(deck, cards, 0, count) ||
        !inOrder(rest, cards, count) ||
        (rest.type === 'Card' && deck.getGUID() !== split.guid)
      ) {
        stop();
        return;
      }
    }
    const waiting = deck;
    auction.flight = { step: play.phaseStep, waiting: recordPile(waiting), treachery: recordPile(rest) };
    if (rest) {
      rest.setRotation(vector(0, 180, 180));
      arc(rest, position('treachery'), 0, 0.24, 0.08);
    }
    waiting.setRotation(vector(0, 180, 180));
    arc(waiting, position('waiting'), 0, 0.44, 0.88, () => {
      const flight = auction.flight;
      auction.flight = undefined;
      if (!checkPiles(flight, piles())) {
        stop();
        return;
      }
      offer(play, waiting);
    });
  }

  function open(play: DeckPlay, draw: GObject, requested: number) {
    const quantity = Math.max(1, draw.getQuantity());
    if (quantity < requested) {
      printToAll(`Only ${quantity} treachery cards remain.`);
    }
    play.auction.order = undefined;
    play.auction.flight = undefined;
    if (inHandOrHidden(draw)) {
      stop();
      return;
    }
    const count = Math.min(requested, quantity);
    if (count === 1) {
      offer(play, draw);
      return;
    }
    moving(240);
    if (count === quantity) {
      queue(play, undefined, draw);
      return;
    }
    const split = { ...recordPile(draw), step: play.phaseStep, count };
    play.auction.split = split;
    /* TTS can only cut into two decks. Extract a lone bottom card by its native top-based index. */
    if (count === quantity - 1) {
      const p = draw.getPosition();
      draw.takeObject({
        index: quantity - 1,
        position: vector(p.x, p.y + 0.55, p.z),
        rotation: vector(0, 180, 180),
        smooth: false,
        callback_function: (last) => {
          Wait.frames(() => queue(play, split, draw, last), 2);
        },
      });
      return;
    }
    const halves = draw.cut(quantity - count);
    Wait.frames(() => queue(play, split, halves?.[1], halves?.[0]), 2);
  }

  /* A save can catch a native cut before the original pile disappears. */
  function resumeSplit(play: DeckPlay, split: Split) {
    let frames = 0;
    moving(240);
    function reconcile() {
      if (play.auction.split !== split) {
        return;
      }
      frames += 2;
      const slots = piles();
      const draw = slots.treachery;
      if (
        !play.queue &&
        automated(play) &&
        !closed(play) &&
        split.step === play.phaseStep &&
        !slots.waiting &&
        !slots.current
      ) {
        if (slots.conflicts.treachery && draw) {
          const other = piles(draw.getGUID());
          if (!other.conflicts.treachery && other.treachery && !draw.spawning && !other.treachery.spawning) {
            queue(play, split, draw, other.treachery);
            return;
          }
        } else if (frames >= 8 && draw && !draw.spawning && matches(draw, split)) {
          open(play, draw, split.count);
          return;
        }
        if (frames < 30) {
          Wait.frames(reconcile, 2);
          return;
        }
      }
      play.auction.split = undefined;
      stop();
    }
    Wait.frames(reconcile, 2);
  }

  /* The saved order is also the receipt for putObject. Never merge or shuffle those cards twice. */
  function resumeRefill(play: DeckPlay, refill: Refill) {
    const { auction } = play;
    moving();
    let pending = 0;
    function abandon() {
      auction.refill = undefined;
      stop();
    }
    function retry() {
      if (++pending < 20) {
        Wait.frames(check, 3);
      } else {
        abandon();
      }
    }
    function check(): void {
      if (auction.refill !== refill) {
        return;
      }
      const slots = piles();
      if (
        play.queue ||
        !automated(play) ||
        closed(play) ||
        refill.step !== play.phaseStep ||
        slots.current ||
        slots.waiting
      ) {
        abandon();
        return;
      }
      const { treachery: draw, spent, conflicts } = slots;
      if (unsettled(draw) || unsettled(spent)) {
        retry();
        return;
      }
      if (refill.order) {
        if (!spent && !conflicts.treachery && publicDraw(draw) && inOrder(draw, refill.order)) {
          auction.refill = undefined;
          transfer.finish();
          open(play, draw, refill.count);
          return;
        }
        retry();
        return;
      }
      if (
        conflicts.spent ||
        conflicts.treachery ||
        !matches(draw, refill.draw) ||
        !publicDraw(spent) ||
        spent.getGUID() !== refill.spent.guid ||
        !sameCards(cardsIn(spent), refill.spent.cards)
      ) {
        abandon();
        return;
      }
      refill.order = [...cardsIn(draw), ...cardsIn(spent)];
      /* TTS uses height to decide which cards go on top. */
      if (draw) {
        const p = position('treachery');
        p[1] += (draw.getBoundsNormalized().size.y + spent.getBoundsNormalized().size.y) / 2 + 0.3;
        draw.setPosition(p);
      }
      spent.setPosition(position('treachery'));
      if (draw && !merge(draw, spent)) {
        abandon();
        return;
      }
      Wait.frames(check, 4);
      return undefined;
    }
    Wait.frames(check, 6);
  }

  function drawCards(play: DeckPlay, slots: ReturnType<typeof piles>) {
    const { auction } = play;
    const { conflicts, treachery: draw, spent } = slots;
    const [count] = update(play);
    if (count === 0) {
      return undefined;
    }
    if ((draw && !publicDraw(draw)) || (!draw && !spent)) {
      return printToAll('Place the treachery deck face down in its slot, then click Lay out cards.');
    }
    const refill = spent && (!draw || Math.max(1, draw.getQuantity()) < count);
    if (
      refill &&
      (conflicts.spent || !canDraw(spent, true) || inHandOrHidden(spent) || unsettled(spent) || unsettled(draw))
    ) {
      return printToAll('Check the treachery discards, then click Lay out cards.');
    }
    auction.closed = undefined;
    auction.prepared = play.phaseStep;
    if (refill && spent) {
      auction.refill = { draw: recordPile(draw), spent: recordPile(spent), step: play.phaseStep, count };
      spent.setRotation(vector(0, 180, 180));
      if (spent.type === 'Deck') {
        spent.shuffle();
      }
      resumeRefill(play, auction.refill);
      return undefined;
    }
    if (draw) {
      open(play, draw, count);
    }
    return undefined;
  }

  /* Only an explicit click starts a fresh deal. */
  function deal(play: DeckPlay) {
    const { auction } = play;
    if (transfer.busy() || play.queue || !automated(play) || auction.preparedLot) {
      return undefined;
    }
    const slots = piles();
    const { conflicts, current, waiting } = slots;
    if (conflicts.waiting || conflicts.treachery || conflicts.current) {
      return printToAll('Stack each pile before dealing.');
    }
    if (current) {
      if (closed(play) && current.type === 'Card' && publicDraw(current)) {
        auction.closed = undefined;
        auction.prepared = play.phaseStep;
        auction.preparedLot = current.getGUID();
      }
      update(play);
      return undefined;
    }
    if (waiting) {
      if (!publicDraw(waiting)) {
        return printToAll('Set aside only face-down treachery cards.');
      }
      auction.closed = undefined;
      auction.prepared = play.phaseStep;
      offer(play, waiting);
      return undefined;
    }
    return drawCards(play, slots);
  }
  return { deal, resumeSplit, resumeRefill };
}
