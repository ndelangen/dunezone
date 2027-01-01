import { inspected } from './deckPiles';
import type { DeckPlay, Table } from './deckState';
import { firstHand, isCardOrDeck, isSeatColor } from './hands';
import { find } from './motion';
import { taggedSeat } from './ring';
import { wells } from './supplyLayout';
import { counts } from './treachery';
import { vector } from './vector';

type Plan = {
  owner: (this: void, play: DeckPlay, piece: GObject) => PlayerSeatColor | undefined;
  canPick: (this: void, play: DeckPlay, owner: PlayerSeatColor, color: PlayerColor) => boolean;
};

export function createCardEvents(
  { hand, bids, transfer, update, dialOpen, bidding, automated, wellAt, piles, notify }: Table,
  plan: Plan,
  offer: (play: DeckPlay, pile?: GObject) => void
) {
  let pending = false;
  function refreshHands(play: DeckPlay) {
    if (!play.auction || play.auction.award || pending || !dialOpen(play)) {
      return;
    }
    pending = true;
    function refresh() {
      if (transfer.busy()) {
        Wait.frames(refresh, 4);
        return;
      }
      pending = false;
      if (dialOpen(play)) {
        update(play);
      }
    }
    Wait.frames(refresh, 3);
  }

  function manualPayment(play: DeckPlay, payer: PlayerColor) {
    if (!play.auction?.standalone && bids.bidder.manual(play, payer)) {
      refreshHands(play);
    }
  }

  function cancelPayment(play: DeckPlay) {
    if (bids.bidder.cancel()) {
      refreshHands(play);
    }
  }

  /* Crossing from a private hand to a battle plan must not free a hand slot during the drag. */
  function liftCard(play: DeckPlay, object: GObject, owner: PlayerSeatColor) {
    if (!bidding(play) || object.type !== 'Card' || !counts(object.getGMNotes())) {
      return;
    }
    const guid = object.getGUID();
    if (guid !== undefined && guid !== '') {
      hand.carried[guid] = owner;
    }
  }
  function releaseCard(play: DeckPlay, object: GObject, planChanged?: boolean) {
    if (object.type === 'Card' && (planChanged || hand.carried[object.getGUID()])) {
      refreshHands(play);
    }
  }
  function handChange(zone: GObject, object: GObject, play: DeckPlay, leaving?: boolean) {
    if (!bidding(play) || !isCardOrDeck(object)) {
      return;
    }
    if (zone.type !== 'Hand' && zone.type !== 'HandTrigger' && zone.getGMNotes() !== 'dz:hand') {
      return;
    }
    if (leaving && inspected(object)) {
      const owner = zone.getData().FogColor;
      if (isSeatColor(owner)) {
        liftCard(play, object, owner);
      }
    } else {
      const guid = object.getGUID();
      if (guid !== undefined && guid !== '') {
        delete hand.carried[guid];
      }
    }
    refreshHands(play);
  }

  function number(object: GObject, color: PlayerColor, key: number, play: DeckPlay) {
    if (object.type !== 'Card') {
      return undefined;
    }
    if (play.handDrops?.[object.getGUID()]) {
      return true;
    }
    const owner = plan.owner(play, object);
    if (!owner) {
      return undefined;
    }
    if (key === 1 && plan.canPick(play, owner, color) && !object.getLock() && object.interactable !== false) {
      const target = object.use_hands !== false && firstHand(owner);
      if (target) {
        hand.sendToHand(object, play, owner, target);
      } else {
        notify("This card can't go into your hand. Pick it up to remove it.", owner);
      }
    }
    return true;
  }

  function refreshAfterDrop(play: DeckPlay, object: GObject, slot: ReturnType<typeof wellAt>) {
    const { auction } = play;
    if (!automated(play)) {
      return;
    }
    if (slot === 'current' || auction.prepared !== undefined) {
      Wait.frames(() => {
        if (automated(play)) {
          update(play);
        }
      }, 8);
      return;
    }
    if (object.getGUID() !== auction.current) {
      return;
    }
    const id = transfer.token();
    auction.current = undefined;
    Wait.frames(() => {
      if (id !== transfer.token() || !automated(play) || auction.award) {
        return;
      }
      const slots = piles();
      if (!slots.conflicts.waiting && !slots.current && !slot) {
        offer(play, slots.waiting);
      }
      update(play);
    }, 10);
  }

  function drop(object: GObject, play: DeckPlay) {
    const { auction, bidder } = play;
    if (!auction) {
      return;
    }
    if ((auction.fullCrests || bidding(play)) && taggedSeat(object.getGMNotes()) !== undefined) {
      Wait.frames(() => {
        update(play);
      }, 1);
      return;
    }
    if (!isCardOrDeck(object) || auction.award?.lot === object.getGUID()) {
      return;
    }
    const p = object.getPosition();
    let slot = wellAt(p);
    if (automated(play) && bidder?.unsold && bidder.lot === object.getGUID()) {
      /* Returning an inspected card after the last pass never buys the next lot. */
      if (piles(object.getGUID()).current) {
        update(play);
        return;
      }
      slot = 'current';
    }
    if (slot) {
      const w = wells[slot];
      object.setPosition(vector(w.x, p.y, w.z));
      object.setRotation(vector(0, 180, object.is_face_down ? 180 : 0));
    }
    refreshAfterDrop(play, object, slot);
  }

  function restore(play: DeckPlay) {
    pending = false;
    hand.clear();
    const drops = play.handDrops ?? {};
    for (const guid in drops) {
      const owner = drops[guid];
      if (owner) {
        hand.watchHandDrop(play, guid, owner, find(guid));
      }
    }
  }

  return { restore, refreshHands, manualPayment, cancelPayment, liftCard, releaseCard, handChange, number, drop };
}
