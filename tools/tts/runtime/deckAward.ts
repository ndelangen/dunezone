import { canDraw, checkPiles, inOrder, publicDraw, recordPile } from './deckPiles';
import type { Award, DeckPlay, Table } from './deckState';
import { zoneCount } from './hands';
import { bonusCopies } from './treachery';

type Slots = ReturnType<Table['piles']>;

function confirmBonus(play: DeckPlay, award: Award, slots: Slots) {
  const { order } = play.auction;
  const draw = slots.treachery;
  const cards = order?.treachery?.cards;
  if (
    order &&
    cards &&
    !slots.conflicts.treachery &&
    (!draw || (publicDraw(draw) && draw.resting !== false)) &&
    inOrder(draw, cards, 1) &&
    award.before &&
    Object.keys(bonusCopies(award.owner, cards[0])).some((guid) => !award.before?.[guid])
  ) {
    order.treachery = recordPile(draw);
    return true;
  }
  return false;
}

export function createAward(
  { piles, transfer, automated, bids, hand, seats, notify, update }: Table,
  offer: (play: DeckPlay, pile?: GObject) => void
) {
  function canBonus(play: DeckPlay, owner: PlayerSeatColor, slots: Slots, count: number, needed: number) {
    const draw = slots.treachery;
    /* A native deck can deal even when use_hands is false. A single card cannot. */
    return (
      !!draw &&
      draw.resting !== false &&
      !(draw.type === 'Card' && draw.use_hands === false) &&
      bids.powers.bonus(play, play.bidder) &&
      !!play.bidder?.high &&
      seats()[play.bidder.high - 1] === owner &&
      count + needed <= hand.handLimit(play, owner) &&
      checkPiles(play.auction.order, slots, needed === 1 ? 'current' : undefined)
    );
  }

  function offerNext(play: DeckPlay, award: Award, slots: Slots, settling?: boolean) {
    const pile = slots.waiting;
    if (
      !slots.current &&
      !slots.conflicts.waiting &&
      pile &&
      !settling &&
      pile.getGUID() === award.waiting &&
      pile.getQuantity() === award.size &&
      canDraw(pile)
    ) {
      offer(play, pile);
    } else if (award.waiting) {
      printToAll('Check the set-aside cards. Once the bidding space clears, offer the next card from the centre dial.');
    }
  }

  function finishAward(
    play: DeckPlay,
    award: Award,
    slots: Slots | undefined,
    sameAuction: boolean,
    settling?: boolean
  ) {
    const { auction } = play;
    transfer.finish();
    auction.award = undefined;
    if (!slots) {
      printToAll("Check the winner's hand before offering the next card.");
    } else if (sameAuction) {
      auction.current = undefined;
      offerNext(play, award, slots, settling);
    }
    update(play);
  }

  /* Save the request before calling deal. If a reload interrupts delivery, only poll for the receipt. */
  function awaitHand(play: DeckPlay, award: Award) {
    let tries = 0;
    function later() {
      Wait.frames(check, 6);
    }
    function bonus(slots: Slots, count: number, settled: boolean) {
      if (award.bonus === 'requested') {
        const draw = slots.treachery;
        const cards = play.auction.order?.treachery?.cards;
        if (settled && draw && cards && canBonus(play, award.owner, slots, count, 1)) {
          award.before = bonusCopies(award.owner, cards[0]);
          award.bonus = 'sent';
          tries = 0;
          draw.deal(1, award.owner);
          later();
          return false;
        }
        notify('Check your hand and the draw pile. No bonus card was dealt.', award.owner);
        return true;
      }
      if (confirmBonus(play, award, slots)) {
        return true;
      }
      if (tries < 20) {
        later();
      } else {
        transfer.finish();
        play.auction.award = undefined;
        play.auction.current = undefined;
        printToAll('Check the bonus card and draw pile. Choose Manual under Options on the centre dial.');
        update(play);
      }
      return false;
    }
    function check() {
      const { auction } = play;
      if (auction.award !== award) {
        return;
      }
      const [count, received] = hand.held(award.owner, award.lot, play);
      const slots = received ? piles() : undefined;
      const pile = slots?.waiting;
      /* The hand can contain the card while the lot is still visibly departing. */
      const departing = slots?.current?.getGUID() === award.lot;
      const settling = pile && pile.getGUID() === award.waiting && pile.resting === false;
      tries++;
      if (tries < 20 && (!received || departing || settling)) {
        later();
        return;
      }
      const sameAuction = play.phaseStep === award.step && automated(play);
      if (slots && award.bonus && sameAuction && !bonus(slots, count, !departing && !settling)) {
        return;
      }
      finishAward(play, award, slots, sameAuction, settling);
    }
    later();
  }

  function awardCard(play: DeckPlay, owner: PlayerSeatColor, color: PlayerColor, bonus: boolean) {
    if (transfer.busy() || play.queue || !automated(play)) {
      return undefined;
    }
    if (zoneCount(owner) === 0) {
      return printToColor("Check the winner's hand zone before taking the card.", color);
    }
    const [count, received] = hand.held(owner, play.bidder?.lot, play);
    if (received || count >= hand.handLimit(play, owner)) {
      return printToColor('Check the winning hand before taking the card.', color);
    }
    const slots = piles();
    const { current: lot, waiting, conflicts } = slots;
    if (
      conflicts.current ||
      conflicts.waiting ||
      conflicts.treachery ||
      !canDraw(lot) ||
      lot.type !== 'Card' ||
      lot.getGUID() !== play.bidder?.lot ||
      lot.resting === false ||
      lot.use_hands === false ||
      (waiting && (!canDraw(waiting) || waiting.resting === false))
    ) {
      return printToColor('Check the face-down treachery piles before taking the card.', color);
    }
    if (bonus && !canBonus(play, owner, slots, count, 2)) {
      return printToColor("Check the draw pile and the winner's hand limit, or use Take without the bonus.", color);
    }
    const award: Award = {
      owner,
      lot: lot.getGUID(),
      step: play.phaseStep,
      bonus: bonus ? 'requested' : undefined,
      waiting: waiting?.getGUID(),
      size: waiting?.getQuantity(),
    };
    transfer.moving();
    play.auction.award = award;
    awaitHand(play, award);
    lot.deal(1, owner);
    update(play);
    return undefined;
  }
  return { awaitHand, awardCard };
}
