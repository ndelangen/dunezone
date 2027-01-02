import type { BidPlay } from './bidHistory';
import type { BidJournal, BidOption, JournalPlay } from './bidJournal';
import { frame } from './bidPanel';
import type { BidTable, Round } from './bidRound';
import { receipt } from './bidSettlement';
import { modal, modalHeader, modalRule } from './modal';

type BidSettings = BidTable['auction'];
type CurrentBid = Partial<Round>;
export type ModeratorPlay = BidPlay & { auction: BidSettings; bidder?: CurrentBid; queue?: object };
type Services = { journal: Pick<BidJournal, 'viewer' | 'options'>; duration: number };
type Control = [label: string, command: BidOption];

/* Only a live, unpaid card can be corrected. */
function correcting(play: ModeratorPlay) {
  const { auction, bidder: bid } = play;
  if (
    auction.prepared !== undefined ||
    bid?.lot === undefined ||
    bid.lot !== auction.current ||
    bid.unsold ||
    auction.award ||
    auction.returning
  ) {
    return false;
  }
  return !receipt(play, bid.lot);
}

function corrections(bid?: CurrentBid) {
  const rows: Control[][] = [];
  if (!bid) {
    return rows;
  }
  if (bid.turn !== undefined) {
    rows.push([
      bid.paused ? ['Resume bidding', 'resume'] : ['Pause bidding', 'pause'],
      ['Back one bidder', 'back'],
      [bid.start ? 'Accept this bid' : 'Skip bidder', 'skip'],
    ]);
  }
  const row: Control[] = [];
  if (bid.opener !== undefined) {
    row.push(['Restart this lot', 'restart']);
  }
  if (bid.high === undefined) {
    row.push(['End bidding without a sale', 'close']);
  } else if (bid.turn !== undefined) {
    row.push(['Confirm winner', 'confirm']);
  }
  if (row.length > 0) {
    rows.push(row);
  }
  return rows;
}

function hint({ standalone, count, fewer }: BidSettings) {
  if (standalone) {
    return 'Pick a faction to start each bid.';
  }
  if (count === 0) {
    return 'Pick a faction to start each bid. Move cards by hand.';
  }
  if (count !== undefined) {
    return `The dial is set to ${count}${count === 1 ? ' card.' : ' cards.'}`;
  }
  return fewer ? 'Deal one fewer card than the number of eligible bidders.' : 'Deal one card per eligible bidder.';
}

function panel(color: PlayerColor, auction: BidSettings, controls: Control[][], duration: number, serial: number) {
  const offset = auction.standalone ? 52 : 0;
  const height = 286 - offset + (controls.length > 0 ? 46 + controls.length * 50 : 0);
  const top = height / 2;
  const id = `bidOptions_${color}`;
  const xml = [modalHeader(516, top, 'Bidding options')];
  const actions: Record<string, BidOption> = {};

  function text(
    x: number,
    y: number,
    width: number,
    size: number,
    value: string,
    ink = modal.ink,
    align = 'MiddleCenter'
  ) {
    xml.push(`            <Text position="${x} ${top - y} 0" width="${width}" height="36" fontSize="${size}" alignment="${align}"
                color="${ink}" raycastTarget="false">${value}</Text>
`);
  }
  function button(x: number, y: number, width: number, label: string, command: BidOption, selected?: boolean) {
    const key = `bidOption${serial}_${command}`;
    actions[key] = command;
    const close = command === 'dismiss';
    const colors = close ? modal.accent : selected ? modal.selected : modal.grey;
    xml.push(`            <Button id="${key}" onClick="bidChoice" position="${x} ${top - y} 0" width="${width}" height="36"
                colors="${colors}" textColor="${close ? modal.background : modal.ink}" fontSize="17">${label}</Button>
`);
  }

  text(-196, 86, 124, 18, 'Bid timer', undefined, 'MiddleLeft');
  button(-30, 86, 184, `${duration} seconds`, 'timed', !auction.untimed);
  button(164, 86, 184, 'Unlimited', 'untimed', auction.untimed);
  if (!auction.standalone) {
    text(-196, 138, 124, 18, 'Deal', undefined, 'MiddleLeft');
    button(-62, 138, 120, 'Auto', 'auto', auction.count === undefined && !auction.fewer);
    button(67, 138, 120, 'One fewer', 'fewer', auction.fewer);
    button(196, 138, 120, 'Manual', 'manual', auction.count === 0);
  }
  text(0, 181 - offset, 516, 16, hint(auction), modal.muted);
  if (controls.length > 0) {
    text(0, 223 - offset, 516, 20, 'Current lot', modal.gold);
  }
  for (let i = 0; i < controls.length; i++) {
    const row = controls[i];
    const pitch = 528 / row.length;
    for (let j = 0; j < row.length; j++) {
      const [label, command] = row[j];
      button((j - (row.length - 1) / 2) * pitch, 268 - offset + i * 50, pitch - 10, label, command);
    }
  }
  xml.push(modalRule(516, 66 - top));
  button(199, height - 32, 118, 'Close', 'dismiss');
  return { id, xml: frame(id, color, 572, height, xml.join('')), actions };
}

/* Timeouts, payments and hand changes can advance the lot behind the panel. */
function unchangedSettings(play: ModeratorPlay, auction: BidSettings, bid?: CurrentBid) {
  const { current, prepared, count, fewer, untimed } = auction;
  const turn = bid?.turn;
  const amount = bid?.amount;
  const paused = bid?.paused;
  return () =>
    auction.current === current &&
    auction.prepared === prepared &&
    play.bidder === bid &&
    auction.count === count &&
    auction.fewer === fewer &&
    auction.untimed === untimed &&
    bid?.turn === turn &&
    bid?.amount === amount &&
    bid?.paused === paused;
}

export function createBidModerator({ journal, duration }: Services) {
  let serial = 0;

  function open(play: ModeratorPlay, color: PlayerColor) {
    const owner = journal.viewer(color);
    if (owner === undefined) {
      return;
    }
    const { auction, bidder: bid, phaseStep } = play;
    const correct = correcting(play);
    const view = panel(color, auction, corrections(correct ? bid : undefined), duration, ++serial);

    const unchanged = unchangedSettings(play, auction, bid);
    function valid(active?: JournalPlay) {
      return (
        active === play &&
        !play.queue &&
        play.phaseStep === phaseStep &&
        play.auction === auction &&
        unchanged() &&
        journal.viewer(color) === owner &&
        (!correct || correcting(play))
      );
    }
    journal.options(color, { ...view, valid });
  }

  return { open };
}
