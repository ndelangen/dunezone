import type { Cards, Kind } from './deal';
import type { createExtras } from './extras';
import { hasHolder, inHandOrHidden } from './hands';
import { busy } from './motion';
import { createInventory } from './openingInventory';
import type { Sources } from './openingSources';
import { traitors } from './openingState';
import type { Opening } from './openingState';
import type { createReturns } from './returns';
import { vector } from './vector';

export type PileServices = {
  seats: (this: void) => readonly PlayerSeatColor[];
  station: (this: void, count: number, seat: number, across: number, depth: number) => { x: number; z: number };
  returns: Pick<ReturnType<typeof createReturns>, 'count' | 'inTransit' | 'restore' | 'leave'>;
  extras: Sources['extras'] & Pick<ReturnType<typeof createExtras>, 'isSkill'>;
};

type Action = Exclude<Kind, 'traitors'> | 'deal' | 'reset' | 'pack';

function inBag(data: GObjectData, role: string): boolean {
  return data.ContainedObjects?.some((child) => child.GMNotes === role || inBag(child, role)) ?? false;
}

function pileProblem(piece: GObject, action: Action, quantity: number) {
  if (quantity !== Math.max(1, piece.getQuantity())) {
    return 'Separate the mixed deck first.';
  }
  if (hasHolder(piece.held_by_color)) {
    return 'Set the cards down first.';
  }
  if (action !== 'reset' && (piece.getLock() || busy(piece))) {
    return 'Unlock the cards on the table first.';
  }
  if (action !== 'reset' && action !== 'pack' && !piece.is_face_down) {
    return 'Turn the draw pile face down first.';
  }
  return undefined;
}

export function shuffle(pile: GObject) {
  if (pile.type === 'Deck') {
    pile.shuffle();
  }
}

export function createPiles({ seats, station, returns, extras }: PileServices) {
  const { count, hands, kept } = createInventory(extras.isSkill, returns.inTransit);

  /* Never lift a private choice out of an old save. Only unopened faction packs may leave a shield. */
  function unopened(piece: GObject) {
    if (piece.getGMNotes() !== traitors || piece.getData().Nickname !== 'Traitors') {
      return false;
    }
    const p = piece.getPosition();
    const n = seats().length;
    for (let seat = 1; seat <= n; seat++) {
      const anchor = station(n, seat, -5.04, -1.07);
      if ((p.x - anchor.x) ** 2 + (p.z - anchor.z) ** 2 < 0.1 ** 2) {
        return true;
      }
    }
    return false;
  }

  /* TTS can lose a deck's tag when the last two cards separate. Count its members first. */
  function available(
    piece: GObject,
    role: string,
    action: Action,
    privateIds: Record<string, boolean>,
    firstDeal?: boolean,
    returned?: Opening['returned']
  ) {
    const n = count(piece, role);
    if (n === 0 || action === 'reset') {
      return n;
    }
    const hidden = privateIds[piece.getGUID()] || inHandOrHidden(piece);
    if (hidden && !(firstDeal && unopened(piece))) {
      return 0;
    }
    if (action !== 'deal') {
      return n;
    }
    const seen = returns.count(piece, returned);
    if (seen > 0 && seen < n) {
      return 'Separate returned traitors from the draw pile first.';
    }
    return n - seen;
  }

  function scan(role: string, action: Action, original?: boolean, returned?: Opening['returned']): Cards | string {
    const { privateIds, held } = hands(role);
    const piles: GObject[] = [];
    let total = 0;
    const firstDeal = action === 'deal' && original && Object.keys(held).length === 0;
    for (const piece of getObjects()) {
      if (
        action === 'reset' &&
        (piece.type === 'Bag' || piece.type === 'Custom_Model_Bag') &&
        inBag(piece.getData(), role)
      ) {
        return `Take the ${extras.titles[role] ?? 'Treachery'} cards out of their bags before resetting.`;
      }
      const n = available(piece, role, action, privateIds, firstDeal, returned);
      if (typeof n === 'string') {
        return n;
      }
      if (n > 0) {
        const problem = pileProblem(piece, action, n);
        if (problem) {
          return problem;
        }
        piles.push(piece);
        total += n;
      }
    }
    return { piles, count: total, held };
  }

  function stack({ piles }: Cards, role: string) {
    if (piles.length === 0) {
      return undefined;
    }
    for (const piece of piles) {
      piece.setRotation(vector(0, 180, 180));
    }
    const grouped = piles.length === 1 ? piles : group(piles);
    if (grouped?.length !== 1) {
      return undefined;
    }
    const deck = grouped[0];
    const title = extras.titles[role];
    if (title) {
      deck.setGMNotes(role);
      if (deck.type === 'Deck') {
        deck.setName(title);
      }
    }
    return deck;
  }
  return { scan, stack, count, kept };
}
