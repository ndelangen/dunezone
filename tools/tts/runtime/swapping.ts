import type { Occupant } from './seatPlan';
import { createSwapBoard, held, home } from './swappingBoard';
import type { Board, Draw, Progress, Services } from './swappingBoard';
import { createTradeLines } from './swappingLines';
import { proposal, settled, valid } from './swappingOffers';
import type { Offer, SwapState } from './swappingOffers';
import { reveal } from './swappingReveal';
import { createSwapView, offerKey } from './swappingView';
import { tablePlayer } from './tablePlayer';

type Guests = Partial<Record<number, boolean>>;
type SwapItem = ReturnType<Board['put']>;
type Warning = { move: NonNullable<ReturnType<Services['seating']['pending']>>; allowed?: boolean };
const departed = { disconnected: true } as const;

function isDealControl(key: string | undefined) {
  return key === 'start' || key === 'redraft';
}

export function createSwapping(kit: Services, progress: Progress) {
  const { seats, seating, inlay } = kit;
  const board = createSwapBoard(kit);
  const { stage, locate, write, message } = board;
  const lines = createTradeLines(kit, board, check, accept, allowed);
  const view = createSwapView(kit, board, progress, seated);
  let occupants: Partial<Record<number, Occupant | typeof departed>> = {};
  let redraft = false;
  let warning: Warning | undefined;
  let advance: (() => void) | undefined;

  function seated(seat: number) {
    return !!seating.occupant(seats()[seat - 1]);
  }

  /* Players act for their own faction.
   * A seat nobody sits in is open to everyone. */
  function may(seat: number, color: PlayerColor) {
    return color === seats()[seat - 1] || !seated(seat);
  }

  /* Names the seat's player when someone else tries to act for it. */
  function allowed(seat: number, color: PlayerColor) {
    if (may(seat, color)) {
      return true;
    }
    message('Only ' + seats()[seat - 1] + ' can do that.');
    return false;
  }

  function refresh(state: SwapState) {
    if (stage.repair) {
      return;
    }
    // A replacement crest can arrive while setup is still fetching the board.
    if (state.busy) {
      view.pause();
      return;
    }
    redraft = false;
    warning = undefined;
    if (!view.refresh(state)) {
      advance = undefined;
    }
  }

  function loading(enabled: boolean) {
    if (stage.active && !stage.repair) {
      if (enabled) {
        lines.cancel();
        view.pause();
      } else {
        refresh(stage.active);
      }
    }
  }

  // A timed-out color change can still land. Confirm the current seats before dealing private cards.
  function confirmColors() {
    const move = seating.pending();
    if (!move) {
      return true;
    }
    if (warning) {
      if (!warning.allowed) {
        return false;
      }
      warning = undefined;
      return true;
    }
    const prompt: Warning = { move };
    warning = prompt;
    write('help', `TTS is switching ${move.from} to ${move.to}.`);
    message('Waiting for TTS');
    Wait.time(() => {
      if (warning === prompt) {
        prompt.allowed = true;
        write('reply', `If TTS moves you later, return to ${move.from}.`);
        message('Click Start again to keep ' + move.from);
      }
    }, 2);
    return false;
  }

  function seatPlayers(state: SwapState) {
    seating.assign(state.picks, () => {
      if (stage.active !== state) {
        return;
      }
      if (stage.repair) {
        create(state, true);
        return;
      }
      check(state);
      if (stage.dealing) {
        stage.dealing = false;
        for (let seat = 1; seat <= seats().length; seat++) {
          const piece = stage.objects['crest:' + seat].object;
          piece.setLock(false);
          piece.interactable = true;
        }
      }
      refresh(state);
    });
    if (seating.busy() && !state.busy) {
      view.pause();
      progress.stage('Assigning seat colors');
    }
  }

  function expire(state: SwapState, predicate: (this: void, offer: Offer) => boolean) {
    for (let i = state.offers.length - 1; i >= 0; i--) {
      const offer = state.offers[i];
      if (predicate(offer)) {
        state.offers.splice(i, 1);
        view.withdraw(offer);
      }
    }
  }

  // Save only guest status. Steam identities stay in memory for this deal.
  function guest(seat: number) {
    const holder = tablePlayer(seats()[seat - 1]);
    return holder?.seated && !holder.host ? true : undefined;
  }

  function checkSeats(state: SwapState, savedGuests?: Guests) {
    const changed: number[] = [];
    const colors = seats();
    for (let seat = 1; seat <= colors.length; seat++) {
      const current = seating.occupant(colors[seat - 1]);
      const previous = occupants[seat];
      // Hotseat can announce the same color again when control changes.
      if ((savedGuests && (savedGuests[seat] || guest(seat))) || (previous !== undefined && previous !== current)) {
        changed.push(seat);
        state.picks[seat - 1].ready = false;
      }
      occupants[seat] = current;
    }
    if (changed.length === 0) {
      return false;
    }
    lines.cancel();
    for (const seat of changed) {
      view.closeSheets(seat);
    }
    expire(state, (offer) => changed.includes(offer.origin) || changed.includes(offer.target));
    state.busy = false;
    return true;
  }

  function check(state: SwapState, color?: PlayerColor, disconnected?: boolean) {
    // A disconnect can precede the roster update, including during a trade.
    if (disconnected) {
      const colors = seats();
      for (let i = 0; i < colors.length; i++) {
        if (colors[i] === color) {
          occupants[i + 1] = departed;
        }
      }
    }
    if (color) {
      lines.cancel();
    }
    const reseated = seating.observe(color);
    if (seating.busy() || stage.active !== state) {
      return;
    }
    // A late switch invalidates any private hands assigned to the old color.
    if (reseated) {
      state.busy = false;
      lines.cancel();
    }
    const resolved = warning && warning.move !== seating.pending();
    if ((checkSeats(state) || reseated || resolved) && !stage.dealing) {
      refresh(state);
    }
  }

  function accept(state: SwapState, offer: Offer) {
    if (!valid(state, offer)) {
      return;
    }
    const { origin: a, target: b } = offer;
    const first = stage.objects['crest:' + a].object;
    const second = stage.objects['crest:' + b].object;
    if (held(first) || held(second) || first.getLock() || second.getLock()) {
      message('Set both crests down first.');
      return;
    }
    lines.cancel(a, b);
    expire(state, ({ origin, target }) => origin === a || origin === b || target === a || target === b);
    view.closeSheets(a);
    view.closeSheets(b);
    const picks = state.picks;
    [picks[a - 1], picks[b - 1]] = [picks[b - 1], picks[a - 1]];
    board.exchange(a, b);
    view.identify(picks[a - 1], a);
    view.identify(picks[b - 1], b);
    seatPlayers(state);
  }

  function propose(state: SwapState, origin: number, target: number) {
    if (state.picks[origin - 1].ready) {
      message('Flip your crest to reopen trading.');
      return;
    }
    if (state.picks[target - 1].ready) {
      message(seats()[target - 1] + ' is ready.');
      return;
    }
    const existing = state.offers.find((offer) => offer.origin === origin && offer.target === target);
    if (existing) {
      expire(state, (offer) => offer === existing);
    } else {
      state.offers.push(proposal(state, origin, target));
    }
    refresh(state);
  }

  function hitsOffer({ origin, target }: Offer, p: Vector) {
    const item = stage.objects[offerKey(origin, target)];
    const piece = item?.object;
    if (!piece || piece.isDestroyed() || held(piece) || piece.getLock() || item.width === undefined) {
      return false;
    }
    const q = piece.getPosition();
    return (p.x - q.x) ** 2 + (p.z - q.z) ** 2 <= (item.width / 2) ** 2;
  }

  /*
   * A sender's crest identifies the trade.
   * Elsewhere accept only an unambiguous hit.
   */
  function incomingAt(state: SwapState, seat: number, p: Vector, target?: number) {
    if (target !== undefined && target !== seat) {
      return stage.objects[offerKey(target, seat)]?.offer;
    }
    let match: Offer | undefined;
    for (const offer of state.offers) {
      if (offer.target === seat && hitsOffer(offer, p)) {
        if (match) {
          return undefined;
        }
        match = offer;
      }
    }
    return match;
  }

  function dropOffer(state: SwapState, color: PlayerColor, offer: Offer, p: Vector) {
    const seat = offer.target;
    if (board.droppedOn(p, true)?.seat === seat) {
      view.read(state, seat, color, offer);
    }
  }

  function dropCrest(state: SwapState, color: PlayerColor, seat: number, p: Vector) {
    const target = board.droppedOn(p)?.seat;
    /* Offers sit close to the ring, so only a direct hit on the sender's crest picks its offer. */
    const offer = incomingAt(state, seat, p, board.droppedOn(p, true)?.seat);
    if ((offer || (target !== undefined && target !== seat)) && !allowed(seat, color)) {
      return;
    }
    if (offer) {
      accept(state, offer);
    } else if (target !== undefined && target !== seat) {
      propose(state, seat, target);
    }
  }

  function drop(state: SwapState, color: PlayerColor, object: GObject) {
    if (stage.dealing) {
      return;
    }
    const item = locate(object);
    if (!item || object.getLock()) {
      return;
    }
    if (seating.busy()) {
      home(item);
      return;
    }
    check(state);
    if (stage.objects[item.key] !== item) {
      return;
    }
    const p = object.getPosition();
    const original = item.object;
    if (!state.busy && item.offer && valid(state, item.offer)) {
      dropOffer(state, color, item.offer, p);
    } else if (!state.busy && item.seat !== undefined) {
      dropCrest(state, color, item.seat, p);
    }
    /* A reciprocal trade already sent this crest to its new seat. */
    if (item.object === original) {
      home(item);
    }
  }

  function press(state: SwapState, object?: GObject) {
    if (stage.active !== state || stage.dealing || state.busy || seating.busy() || !object || object.isDestroyed()) {
      return undefined;
    }
    const key = locate(object)?.key;
    if (!isDealControl(key)) {
      return undefined;
    }
    check(state);
    if (board.held()) {
      message('Set all crests down first.');
      return undefined;
    }
    advance = undefined;
    if (key === 'redraft') {
      if (redraft) {
        return 'redraft';
      }
      if (warning) {
        refresh(state);
      }
      redraft = true;
      message('Click Redraft again to undo the deal.');
      return undefined;
    }
    redraft = false;
    const { missing, startable } = settled(state, seated);
    if (!startable) {
      view.showWaiting(state, missing);
    } else if (confirmColors()) {
      return 'start';
    }
    return undefined;
  }

  function settleAfterRotation(item: SwapItem) {
    const original = item.object;
    Wait.frames(() => {
      if (stage.objects[item.key] === item && item.object === original) {
        home(item);
      }
    }, 16);
  }

  function toggleReady(state: SwapState, seat: number) {
    const pick = state.picks[seat - 1];
    pick.ready = !pick.ready;
    lines.cancel(seat);
    expire(state, (other) => other.origin === seat || other.target === seat);
    refresh(state);
    if (pick.ready && settled(state, seated).done) {
      return 'ready' as const;
    }
    return undefined;
  }

  /* Turning an offer accepts it.
   * Flipping declines it, or withdraws it for the sender. */
  function rotateOffer(state: SwapState, offer: Offer, color: PlayerColor, flipped: boolean, spun: boolean) {
    if (flipped) {
      if (may(offer.origin, color) || allowed(offer.target, color)) {
        expire(state, (other) => other === offer);
        refresh(state);
      }
    } else if (spun && allowed(offer.target, color)) {
      accept(state, offer);
    }
    return undefined;
  }

  function rotateTrade(
    state: SwapState,
    { seat, offer }: SwapItem,
    color: PlayerColor,
    flipped: boolean,
    spun: boolean
  ) {
    if (offer) {
      rotateOffer(state, offer, color, flipped, spun);
      return undefined;
    }
    if (seat === undefined) {
      return undefined;
    }
    /* Reading is public, so anyone may turn a crest; only its player may flip it. */
    if (flipped) {
      return allowed(seat, color) ? toggleReady(state, seat) : undefined;
    }
    if (spun) {
      view.read(state, seat, color);
    }
    return undefined;
  }

  function rotate(
    state: SwapState,
    object: GObject,
    spin: number,
    flip: number,
    color: PlayerColor,
    oldSpin: number,
    oldFlip: number
  ) {
    if (stage.dealing) {
      return undefined;
    }
    const item = locate(object);
    if (isDealControl(item?.key) && flip !== oldFlip) {
      return press(state, object);
    }
    if (!item || object.getLock()) {
      return undefined;
    }
    check(state);
    if (stage.objects[item.key] !== item) {
      return undefined;
    }
    settleAfterRotation(item);
    if (state.busy || seating.busy()) {
      return undefined;
    }
    return rotateTrade(state, item, color, flip !== oldFlip, spin !== oldSpin);
  }

  // Only the final flip arms automatic setup. A manual action cancels it, and a failed setup waits for a retry.
  function whenReady(state: SwapState, start: (this: void) => void) {
    function attempt() {
      if (advance !== attempt || stage.active !== state || state.busy || stage.dealing) {
        return;
      }
      if (stage.repair || board.held()) {
        Wait.time(attempt, 0.2);
      } else if (press(state, stage.objects.start.object) === 'start') {
        start();
      }
    }
    advance = attempt;
    Wait.time(attempt, 1.2);
  }

  function clear(keepInlays?: boolean, sameDeal?: boolean) {
    if (!sameDeal) {
      advance = undefined;
    }
    if (stage.active && !stage.active.busy) {
      progress.clear();
    }
    stage.active = undefined;
    stage.objects = {};
    stage.dealing = false;
    stage.repair = false;
    lines.cancel();
    warning = undefined;
    occupants = {};
    if (!sameDeal) {
      seating.cancel();
    }
    if (!keepInlays) {
      inlay.clear();
    }
    view.clearSheets();
    board.clear();
  }

  function create(state: SwapState, restoring: boolean, savedGuests?: Guests, draw?: Draw) {
    // Repairing a physical crest can't cancel a color change already sent to TTS.
    const sameDeal = stage.active === state;
    const previous = sameDeal ? occupants : {};
    clear(false, sameDeal);
    stage.active = state;
    occupants = previous;
    state.offers ??= [];
    stage.dealing = !restoring;
    if (checkSeats(state, savedGuests) && sameDeal) {
      progress.clear();
    }
    expire(state, (offer) => !valid(state, offer));
    view.mount(state, draw);
    if (stage.dealing) {
      view.pause();
      reveal(kit, { board, progress, identify: view.identify, seatPlayers }, state, draw?.origins ?? {});
    } else {
      // A save can predate preferred colors or interrupt a seat change.
      refresh(state);
      seatPlayers(state);
    }
  }

  function destroy(state: SwapState, object: GObject) {
    const item = locate(object);
    if (!item || stage.active !== state) {
      return;
    }
    lines.cancel();
    // Rebuild once after the destruction callbacks settle.
    const previous = stage.objects;
    stage.dealing = false;
    stage.repair = true;
    delete previous[item.key];
    if (!seating.busy()) {
      Wait.frames(() => {
        if (stage.active === state && stage.objects === previous) {
          create(state, true);
        }
      }, 1);
    }
  }

  return {
    held: board.held,
    message,
    loading,
    preparing: view.preparing,
    assembled: view.assembled,
    guest,
    check,
    bind: lines.bind,
    drop,
    press,
    rotate,
    whenReady,
    clear,
    create,
    destroy,
  };
}
