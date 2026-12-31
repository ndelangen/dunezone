import { names } from './bidHistory';
import type { Auction, Bid, BidPlay } from './bidHistory';
import { asciiWords } from './label';

type Variant = { name?: string; slug?: string };
type Kit = {
  seat: number;
  variant?: Variant;
  definition: { data: { rules: { treacheryTracker?: boolean } } };
};
type Powers = { peek: number[]; bonus: Partial<Record<string, boolean>> };
type Notice = { step?: number; lot: string; sent: Partial<Record<string, boolean>> };
type Assets = Auction & {
  limits?: Partial<Record<PlayerSeatColor, number>>;
  powers?: Powers;
  order?: { current?: { guid: string } };
  notice?: Notice;
  award?: object;
};
type Play = BidPlay & { auction: Assets; order?: readonly (Variant & { seat: number })[] };
type Services = {
  seats: (this: void) => readonly PlayerSeatColor[];
  notify: (this: void, message: string, color: PlayerSeatColor) => void;
};

function include(roles: Powers, seat: number, variant: Variant, tracker?: boolean) {
  const name = asciiWords(variant.name ?? '');
  let slug = variant.slug ?? '';
  for (const suffix of ['-dreamrules', '-kiss', '-gf9']) {
    if (slug.endsWith(suffix)) {
      slug = slug.slice(0, -suffix.length);
    }
  }
  if (tracker ?? (name === 'atreides' || name === 'house atreides' || slug === 'atreides')) {
    roles.peek.push(seat);
  }
  if (name === 'harkonnen' || name === 'house harkonnen' || slug === 'harkonnen') {
    roles.bonus[String(seat)] = true;
  }
}

function prepare(kits: Kit[], auction: Assets) {
  const options: Powers = { peek: [], bonus: {} };
  for (const kit of kits) {
    include(options, kit.seat, kit.variant ?? {}, kit.definition.data.rules.treacheryTracker);
  }
  auction.powers = options;
  return auction;
}

// Older saves know the faction names and variants, but lack the published tracker setting.
function optionsFor(play: Play) {
  if (!play.auction.powers) {
    const options: Powers = { peek: [], bonus: {} };
    for (const row of play.order ?? play.tanks ?? []) {
      include(options, row.seat, row);
    }
    play.auction.powers = options;
  }
  return play.auction.powers;
}

function bonus(play: Play, bid?: Bid) {
  const { current, order } = play.auction;
  return (
    !!bid?.high &&
    !bid.turn &&
    !!bid.lot &&
    bid.lot === current &&
    !!order &&
    order.step === play.phaseStep &&
    order.current?.guid === bid.lot &&
    !!order.treachery &&
    optionsFor(play).bonus[String(bid.high)] === true
  );
}

function sentNotices(auction: Assets, phaseStep: number | undefined, lot: string) {
  if (!auction.notice || auction.notice.step !== phaseStep || auction.notice.lot !== lot) {
    auction.notice = { step: phaseStep, lot, sent: {} };
  }
  return auction.notice.sent;
}

export function createBidPowers({ seats, notify }: Services) {
  function remind(sent: Notice['sent'], seat: number, kind: string, message: string) {
    const color = seats()[seat - 1];
    const key = kind + seat;
    if (!sent[key] && color && Player[color]?.seated) {
      sent[key] = true;
      notify(message, color);
    }
  }

  function hint(play: Play, bid?: Bid) {
    const { auction, phaseStep } = play;
    if (!bid?.lot || bid.lot !== auction.current || bid.unsold || auction.award) {
      return;
    }
    const options = optionsFor(play);
    const sent = sentNotices(auction, phaseStep, bid.lot);
    if (bid.turn) {
      const seen = names(play, bid.lot);
      for (const seat of options.peek) {
        if (!seen.includes(seat)) {
          remind(sent, seat, 'peek', 'A new card is up for bid. Peek now if your rules allow it.');
        }
      }
    } else if (bid.high && options.bonus[String(bid.high)]) {
      remind(
        sent,
        bid.high,
        'bonus',
        'If offered, choose Take + bonus while your ability is active. Take alone skips the bonus.'
      );
    }
  }
  return { prepare, bonus, hint };
}
