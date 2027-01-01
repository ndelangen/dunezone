import { seatColors } from '../seatColors';
import { setTurn } from './bidHandoff';
import type { createAward } from './deckAward';
import { inspected, publicDraw } from './deckPiles';
import type { DeckPlay, Table } from './deckState';

export function createDeckControls(
  { bids, transfer, participating, dialOpen, piles, update, automated }: Table,
  deal: (play: DeckPlay) => void,
  awardCard: ReturnType<typeof createAward>['awardCard']
) {
  const { bidder, board, journal, moderator } = bids;
  function updatePreview(play: DeckPlay, count?: number) {
    const { auction } = play;
    if (count === 0) {
      transfer.cancel();
      if (auction.preparedLot) {
        auction.preview = { step: play.phaseStep, lot: auction.preparedLot };
      }
      return;
    }
    if (auction.preview) {
      const preview = auction.preview;
      auction.preview = undefined;
      const lot = preview.step === play.phaseStep && getObjectFromGUID(preview.lot);
      if (lot && (inspected(lot) || piles().current === lot)) {
        auction.prepared = preview.step;
        auction.preparedLot = preview.lot;
      }
    }
  }

  function setCount(play: DeckPlay, color: PlayerColor, count?: number, fewer?: boolean) {
    if (transfer.busy() || play.queue) {
      return printToColor('Wait for the cards to land.', color);
    }
    if (bidder.settling(play)) {
      return printToColor('Finish the payment first.', color);
    }
    const { auction } = play;
    updatePreview(play, count);
    auction.count = count;
    auction.fewer = fewer;
    update(play);
    return undefined;
  }

  function option(play: DeckPlay, color: PlayerColor, id: string) {
    const command = journal.takeOption(play, color, id);
    if (!command || command === 'dismiss') {
      return undefined;
    }
    const { auction } = play;
    if (command === 'manual') {
      return setCount(play, color, 0);
    }
    if (command === 'auto' || command === 'fewer') {
      return setCount(play, color, undefined, command === 'fewer' || undefined);
    }
    if (command === 'timed' || command === 'untimed') {
      const untimed = command === 'untimed';
      if (untimed !== (auction.untimed === true)) {
        auction.untimed = untimed;
        if (play.bidder) {
          play.bidder.seconds = bidder.duration;
        }
        update(play);
      }
      return undefined;
    }
    if (play.bidder?.manualStep === undefined) {
      if (!automated(play) || auction.prepared !== undefined) {
        return undefined;
      }
      const card = auction.current && getObjectFromGUID(auction.current);
      if (!card || inspected(card)) {
        return printToColor('Return the card to its slot first.', color);
      }
    }
    update(play, 'moderate', color, command);
    return undefined;
  }

  function start(play: DeckPlay, color: PlayerColor) {
    const { auction, bidder: bid } = play;
    if (auction.prepared !== play.phaseStep || !bid?.turn) {
      return undefined;
    }
    const { current, conflicts } = piles();
    if (
      conflicts.current ||
      !publicDraw(current) ||
      current.resting === false ||
      current.getGUID() !== auction.preparedLot ||
      bid.lot !== auction.preparedLot
    ) {
      return printToColor('Return the first card to its slot before starting.', color);
    }
    const opener = bid.turn;
    update(play);
    if (bid !== play.bidder || bid.turn !== opener) {
      return undefined;
    }
    auction.prepared = undefined;
    auction.preparedLot = undefined;
    update(play, 'start', color);
    return undefined;
  }

  function amountDialog(play: DeckPlay, color: PlayerColor, id: string) {
    const bid = play.bidder;
    const actor = journal.viewer(color);
    if (color === 'Grey' || !actor || !bid?.turn || bid.amount === undefined) {
      return undefined;
    }
    const minimum = (bid.start?.amount ?? bid.amount) + 1;
    const { maximum } = bidder;
    if (minimum > maximum) {
      return printToColor('The bid has reached the limit.', color);
    }
    Player[color].showInputDialog(
      `Bid at least ${minimum} spice`,
      String(Math.min(bid.amount + 1, maximum)),
      (value, sender) => {
        if (
          sender !== color ||
          journal.viewer(color) !== actor ||
          transfer.busy() ||
          play.queue ||
          !dialOpen(play) ||
          board.action(id, play.bidder) !== 'amount'
        ) {
          return undefined;
        }
        const amount = Number(value);
        if (amount < minimum || amount % 1 !== 0 || amount > maximum) {
          return printToColor(`Choose a whole number from ${minimum} to ${maximum}.`, color);
        }
        update(play, 'type', color, amount);
        return undefined;
      }
    );
    return undefined;
  }

  function dismiss(play: DeckPlay, color: PlayerColor, extra: NonNullable<DeckPlay['auction']['standalone']>) {
    const { auction } = play;
    if (bidder.settling(play)) {
      return printToColor('Finish the payment first.', color);
    }
    auction.standalone = undefined;
    auction.untimed = extra.untimed;
    update(play);
    if (extra.turn && Turns?.enable) {
      setTurn(extra.turn);
    }
    return undefined;
  }

  type BidAction = Exclude<ReturnType<typeof board.action>, number | { count: number } | undefined>;
  function chooseBid(play: DeckPlay, color: PlayerColor, id: string, action: BidAction) {
    if (play.auction.prepared !== undefined) {
      return undefined;
    }
    if (action === 'amount') {
      return amountDialog(play, color, id);
    }
    if (action === 'pay') {
      update(play, 'pay', color);
    } else if (typeof action === 'object') {
      update(play, 'pay', color, action.payee);
    } else if (action === 'raise' || action === 'lower') {
      update(play, 'adjust', color, action === 'raise' ? 1 : -1);
    } else {
      const [, winner] = update(play, 'finish', color);
      if (winner && automated(play)) {
        awardCard(play, winner, color, action === 'bonus');
      }
    }
    return undefined;
  }

  function choose(play: DeckPlay, color: PlayerColor, id: string) {
    const { auction } = play;
    if (transfer.busy() || play.queue || !auction || !dialOpen(play) || !participating(color)) {
      return undefined;
    }
    if (id?.startsWith('bidOption')) {
      return option(play, color, id);
    }
    const action = board.action(id, play.bidder);
    if (action === undefined) {
      return undefined;
    }
    switch (action) {
      case 'options':
        moderator.open(play, color);
        return undefined;
      case 'history':
        journal.click(play, color, 'bidHistoryOpen');
        return undefined;
      case 'dismiss':
        if (auction.standalone) {
          return dismiss(play, color, auction.standalone);
        }
        break;
      case 'auto':
        return setCount(play, color);
      case 'layout':
        deal(play);
        return undefined;
      case 'start':
        return start(play, color);
    }
    if (typeof action === 'object' && 'count' in action) {
      return setCount(play, color, Math.max(1, Math.min(seatColors.length, action.count)));
    }
    if (typeof action === 'number') {
      update(play, 'opener', color, action);
      return undefined;
    }
    return chooseBid(play, color, id, action);
  }
  return choose;
}
