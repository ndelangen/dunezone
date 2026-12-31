import { createBidBoard } from './bidBoard';
import { createBidCounts } from './bidCounts';
import { createBidder } from './bidder';
import { createBidJournal } from './bidJournal';
import { createBidModerator } from './bidModerator';
import { createBidNeedle } from './bidNeedle';
import { createBidPowers } from './bidPowers';
import { createBidType } from './bidType';
import type { createTurnOrder } from './turnOrder';

type Services = Omit<Parameters<typeof createBidder>[0], 'viewer' | 'nextSeat'> &
  Omit<Parameters<typeof createBidNeedle>[0], 'duration'> &
  Parameters<typeof createBidPowers>[0] &
  Parameters<typeof createBidJournal>[0] &
  Parameters<typeof createBidType>[0] &
  Pick<Parameters<typeof createBidCounts>[0], 'api' | 'pieces'> & {
    turnOrder: Pick<ReturnType<typeof createTurnOrder>, 'nextSeat' | 'inOrder'>;
  };

/** The table can replace the seat list on load. Every part of the auction reads the same live list. */
export function createAuction(services: Services) {
  const { api, auction, pieces, seats, tint, turnOrder } = services;
  const journal = createBidJournal(services);
  const type = createBidType(services);
  const counts = createBidCounts({ api, pieces, type, inOrder: turnOrder.inOrder });
  const bidder = createBidder({ nextSeat: turnOrder.nextSeat, tint, seats, viewer: journal.viewer, auction });
  const needle = createBidNeedle({ ...services, duration: bidder.duration });
  const powers = createBidPowers(services);
  const moderator = createBidModerator({ journal, duration: bidder.duration });
  const board = createBidBoard({ counts, type, journal, needle, powers, bidder, seats });
  return { journal, counts, bidder, needle, powers, moderator, board };
}
