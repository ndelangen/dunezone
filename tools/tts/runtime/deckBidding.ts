import { treacheryHandLimit } from '../../../src/shared/factions/treacheryCards';
import type { Action } from './bidder';
import { observe as noteInspection } from './bidHistory';
import type { Eligible } from './bidRound';
import type { createDeckCrests } from './deckCrests';
import type { createOffer } from './deckOffer';
import { inspected } from './deckPiles';
import type { Bids, DeckPlay, Table, Update } from './deckState';

type Kit = Parameters<Bids['powers']['prepare']>[0][number] & {
  definition: { data: { rules: { handLimit?: number } } };
};

export function createDeckBidding(
  { bids, seats, participating, dialOpen, bidding, transfer, piles }: Table,
  placed: () => boolean,
  reserve: () => GObject | undefined,
  participants: ReturnType<typeof createDeckCrests>['participants'],
  current: ReturnType<typeof createOffer>['current'],
  returnUnsold: (play: DeckPlay) => void
) {
  const { bidder, board, powers, needle } = bids;
  function prepare(kits: Kit[]) {
    const limits: Partial<Record<PlayerSeatColor, number>> = {};
    for (const kit of kits) {
      limits[seats()[kit.seat - 1]] = treacheryHandLimit(kit.definition.data.rules);
    }
    const auction = { limits };
    powers.prepare(kits, auction);
    return auction;
  }

  function prepareRound(play: DeckPlay) {
    const { auction } = play;
    const phase = bidding(play);
    if (auction.standalone && (phase || auction.standalone.step !== play.phaseStep)) {
      auction.untimed = auction.standalone.untimed;
      auction.standalone = undefined;
    }
    const { active, bidders, stations } = participants(play);
    const show = phase || auction.standalone !== undefined;
    const manual = show && (auction.count === 0 || auction.standalone !== undefined);
    if (!phase) {
      auction.preview = undefined;
    }
    if (!show || manual || auction.prepared !== play.phaseStep) {
      auction.prepared = undefined;
      auction.preparedLot = undefined;
    }
    const bid = play.bidder;
    if (
      bid &&
      ((bid.manualStep !== undefined) !== manual || (bid.manualStep !== undefined && bid.manualStep !== play.phaseStep))
    ) {
      bidder.sync(play);
      auction.current = undefined;
    }
    return { show, manual, active, bidders, stations };
  }

  function handoff(play: DeckPlay, show: boolean, manual: boolean) {
    const { auction } = play;
    if (manual && play.bidder?.unsold) {
      bidder.sync(play);
      auction.current = undefined;
    }
    if (manual && !play.bidder) {
      bidder.pickerTurn(play);
    }
    bidder.handoff(play, transfer.busy());
    if (show && !manual) {
      returnUnsold(play);
      if (auction.prepared === undefined) {
        powers.hint(play, play.bidder);
      }
    }
  }

  function manualAction(
    play: DeckPlay,
    bidders: Eligible,
    action?: Action,
    color?: PlayerColor,
    value?: string | number
  ): Action | undefined {
    if (!play.bidder) {
      play.auction.current = undefined;
    }
    if (action !== 'opener') {
      return action;
    }
    if (typeof value === 'number' && color && bidder.startManual(play, bidders, value, color)) {
      return 'start';
    }
    return undefined;
  }

  const update: Update = (play, action, color, value) => {
    const { auction } = play;
    const { show, manual, active, bidders, stations } = prepareRound(play);
    let waiting: boolean | undefined;
    if (manual) {
      action = manualAction(play, bidders, action, color, value);
    } else if (show) {
      /* A hotkey or container can remove the lot without a drop event. */
      const state = current(play, action);
      waiting = state?.waiting;
      if (!state?.ready && action && action !== 'crest') {
        action = 'reset';
      }
    }
    const winner = bidder.sync(play, show ? bidders : undefined, action, color, value, stations, () => {
      update(play);
    });
    handoff(play, show, manual);
    const count = auction.count ?? Math.max(0, active - (auction.fewer ? 1 : 0));
    board.show(reserve(), play, show && stations, transfer.busy(), waiting, count);
    return [count, winner];
  };

  function openBidder(play: DeckPlay, color: PlayerColor) {
    if (!participating(color)) {
      return undefined;
    }
    if (transfer.busy() || play.queue || !play.auction || !play.tanks || !placed() || play.phaseStep === undefined) {
      return printToColor('Wait until the table is ready.', color);
    }
    if (dialOpen(play)) {
      return undefined;
    }
    const opening = play.opening;
    if (opening?.index !== undefined && opening.steps?.[opening.index - 1]) {
      return printToColor('Finish setup before opening the bidder.', color);
    }
    play.auction.standalone = {
      step: play.phaseStep,
      owner: color,
      turn: Turns?.enable ? Turns.turn_color : undefined,
      untimed: play.auction.untimed,
    };
    update(play);
    return undefined;
  }

  function tick(play: DeckPlay, delta?: number) {
    if (delta !== undefined) {
      bidder.handoff(play, transfer.busy(), delta);
    }
    const { bidder: bid, auction } = play;
    if (
      !bid?.turn ||
      bid.paused ||
      !bid.lot ||
      bid.seconds === undefined ||
      delta === undefined ||
      transfer.busy() ||
      play.queue ||
      !auction ||
      auction.untimed ||
      auction.prepared !== undefined ||
      auction.current !== bid.lot ||
      !dialOpen(play)
    ) {
      return;
    }
    if (bid.manualStep === undefined) {
      const lot = getObjectFromGUID(bid.lot);
      if (!lot || (lot.resting === false && !inspected(lot))) {
        return;
      }
    }
    bid.seconds -= delta;
    if (bid.seconds <= 0.00001) {
      bid.seconds = bidder.duration;
      update(play, 'timeout', seats()[bid.turn - 1]);
    } else {
      needle.time(bid.seconds);
    }
  }

  function observe(play: DeckPlay, object: GObject, color: PlayerColor, action: string) {
    if (bidding(play) && noteInspection(play, { object, player: color, action }, piles(), seats())) {
      update(play);
    }
  }
  return { prepare, update, openBidder, tick, observe };
}
