import { createAward } from './deckAward';
import { createDeckBidding } from './deckBidding';
import { createDeckControls } from './deckControls';
import { createDeckCrests } from './deckCrests';
import { createCardEvents } from './deckEvents';
import { createOffer } from './deckOffer';
import { checkPiles, createPiles, position, publicDraw } from './deckPiles';
import { createDeckQueue } from './deckQueue';
import { createUnsoldReturn } from './deckReturn';
import { closed, createTransfer } from './deckState';
import type { Bids, DeckPlay, Table, Update } from './deckState';
import { createHandDrop } from './handDrop';
import { busy } from './motion';
import { phaseAt } from './order';
import { createSupplyBays } from './supplyBays';
import type { SupplyServices } from './supplyBays';
import type { SupplyStage } from './supplyLayout';
import type { Advance, createWeather, WeatherPlay } from './weather';
import type { Point } from './weatherSpot';

type Hands = Parameters<typeof createHandDrop<DeckPlay>>[0];
type Weather = ReturnType<typeof createWeather>;
type Services = Omit<SupplyServices<DeckPlay>, 'shown' | 'update' | 'sync' | 'publicDraw' | 'drawOccupied'> & {
  seats: Hands['seats'];
  table: Hands['table'] & Pick<Table, 'notify'>;
  planPieces: Hands['planPieces'] & Parameters<typeof createCardEvents>[1];
  bids: Bids;
  ring: Parameters<typeof createDeckCrests>[1];
  weather: Weather;
};

export function createDecks(services: Services) {
  const { bids, seats, weather, planPieces, table } = services;
  let shown: SupplyStage | undefined;
  const placed = () => shown === 'all';
  const { piles, wellAt } = createPiles(placed);
  const transfer = createTransfer();
  function bidding(play: DeckPlay) {
    if (!placed()) {
      return false;
    }
    const phase = phaseAt(play.phases, play.phaseStep ?? 0);
    return phase?.id === 'bidding' && !phase.before;
  }
  function dialOpen(play: DeckPlay) {
    const extra = play.auction?.standalone;
    return bidding(play) || (extra !== undefined && extra.step === play.phaseStep);
  }
  function automated(play: DeckPlay) {
    return play.auction.count !== 0 && bidding(play);
  }

  /* Native events can arrive during an auction. Their callbacks all refresh the same live table. */
  const update: Update = (play, action, color, value) => round.update(play, action, color, value);
  const hand = createHandDrop<DeckPlay>({
    seats,
    table,
    planPieces,
    bidding,
    drop: (piece, play) => events.drop(piece, play),
    refreshHands: (play) => events.refreshHands(play),
  });
  const context: Table = {
    bids,
    seats,
    hand,
    transfer,
    update,
    bidding,
    dialOpen,
    automated,
    piles,
    wellAt,
    participating: table.participating,
    notify: table.notify,
  };
  const trays = createSupplyBays<DeckPlay>({
    ...services,
    shown: () => shown,
    update,
    sync: (play) => {
      bids.bidder.sync(play);
    },
    publicDraw,
    drawOccupied: () => piles().treachery !== undefined,
  });
  const crests = createDeckCrests(context, services.ring);
  const { current, offer } = createOffer(context);
  const returnUnsold = createUnsoldReturn(context);
  const { awaitHand, awardCard } = createAward(context, offer);
  const { deal, resumeSplit, resumeRefill } = createDeckQueue(context, offer);
  const round = createDeckBidding(context, placed, trays.reserve, crests.participants, current, returnUnsold);
  const events = createCardEvents(context, planPieces, offer);
  const choose = createDeckControls(context, deal, awardCard);

  function setup(play: DeckPlay, initial?: boolean, done?: () => void) {
    const stage = trays.stage(play);
    if (!initial && shown === stage) {
      done?.();
      return;
    }
    shown = stage;
    if (initial && play.opening) {
      trays.landed(play.opening);
    }
    trays.bays(play, !initial && placed(), () => {
      done?.();
    });
  }

  function resumeFlight(
    play: DeckPlay,
    auction: DeckPlay['auction'],
    flight: NonNullable<DeckPlay['auction']['flight']>
  ) {
    const slots = piles();
    auction.flight = undefined;
    if (
      play.queue ||
      !automated(play) ||
      closed(play) ||
      flight.step !== play.phaseStep ||
      !checkPiles(flight, slots)
    ) {
      transfer.stop();
      return;
    }
    if (flight.current) {
      auction.order = flight;
      auction.current = flight.current.guid;
    } else {
      offer(play, slots.waiting);
    }
  }

  function start(play: DeckPlay) {
    events.restore(play);
    play.auction ??= {};
    const { auction } = play;
    if (auction.count === 0) {
      auction.award = undefined;
    }
    transfer.cancel();
    if (auction.award) {
      transfer.moving();
    }
    setup(play, true);
    if (auction.award) {
      awaitHand(play, auction.award);
    } else if (auction.returning) {
      returnUnsold(play);
    } else if (auction.refill) {
      resumeRefill(play, auction.refill);
    } else if (auction.split) {
      resumeSplit(play, auction.split);
    } else if (auction.flight) {
      resumeFlight(play, auction, auction.flight);
    }
  }

  function phase(play: DeckPlay) {
    if (!bidding(play)) {
      hand.clear();
    }
    if (play.auction !== undefined) {
      update(play);
    }
  }
  function dealing() {
    const draw = trays.centering();
    return transfer.busy() || (shown === 'treachery' && !!draw && !draw.isDestroyed() && busy(draw));
  }
  function weatherFlip<T extends WeatherPlay>(
    play: T,
    refresh: Parameters<Weather['flip']>[1],
    advanceStorm: Advance<T> | undefined
  ) {
    weather.flip(play, refresh, advanceStorm, piles(), position);
  }
  function weatherDrop(play: WeatherPlay, point: Point) {
    const s = play.weather;
    if (!s?.blow || s.step !== (play.phaseStep ?? 0)) {
      return false;
    }
    weather.flip(play, undefined, undefined, piles(), position, point);
    return true;
  }
  return {
    start,
    phase,
    setup,
    placed,
    dealing,
    choose,
    plan: trays.plan,
    stage: trays.stage,
    dealSpot: trays.dealSpot,
    treacherySpot: trays.treacherySpot,
    defer: trays.defer,
    prepare: round.prepare,
    tick: round.tick,
    openBidder: round.openBidder,
    observe: round.observe,
    tryRotate: crests.tryRotate,
    rotate: crests.rotate,
    handDrop: hand.handDrop,
    manualPayment: events.manualPayment,
    cancelPayment: events.cancelPayment,
    liftCard: events.liftCard,
    releaseCard: events.releaseCard,
    handChange: events.handChange,
    number: events.number,
    drop: events.drop,
    annotate: weather.annotate,
    weather: weather.title,
    weatherTurn: weather.turn,
    weatherFlip,
    weatherDrop,
  };
}
