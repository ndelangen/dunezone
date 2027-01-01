import type { BidTable } from './bidRound';

type NativeColor = PlayerSeatColor | 'Black';

function occupied(color?: ColorLiteral): color is NativeColor {
  return color !== undefined && color !== 'Grey' && color !== 'Nobody' && !!Player[color]?.seated;
}

export function setTurn(color: ColorLiteral) {
  try {
    Turns.turn_color = color;
  } catch {
    // TTS can reject the change while a player moves seats.
  }
}

export function createBidHandoff(seats: (this: void) => readonly PlayerSeatColor[]) {
  let retry = 0;

  // A hotseat host can occupy several colors. Prefer the one already active.
  function seatedHost() {
    const current = Turns.turn_color;
    if (occupied(current) && Player[current].host) {
      return current;
    }
    return seats().find((color) => Player[color]?.seated && Player[color].host);
  }

  function pickerTurn(play: BidTable) {
    if (!Turns?.enable) {
      return;
    }
    const owner = play.auction.standalone?.owner;
    const color = occupied(owner) ? owner : seatedHost();
    if (color && color !== Turns.turn_color) {
      setTurn(color);
    }
  }

  function retryDue(elapsed: number) {
    if (retry <= 0) {
      return false;
    }
    retry -= elapsed;
    return retry <= 0;
  }

  function activeLot({ auction, bidder }: BidTable) {
    if (!bidder?.lot || bidder.lot !== auction?.current) {
      return undefined;
    }
    if (!bidder.paused && auction.prepared === undefined) {
      return bidder;
    }
    return undefined;
  }

  function liveSeat(play: BidTable, busy?: boolean) {
    if (busy || play.queue) {
      return undefined;
    }
    const bidder = activeLot(play);
    if (bidder && Turns?.enable) {
      return bidder.turn ?? bidder.high;
    }
    return undefined;
  }

  /* A delayed handoff must use the current turn. */
  function handoff(play: BidTable, busy?: boolean, elapsed?: number) {
    if (elapsed !== undefined && !retryDue(elapsed)) {
      return;
    }
    retry = 0;
    const seat = liveSeat(play, busy);
    if (!seat) {
      return;
    }
    const desired = seats()[seat - 1];
    let color: NativeColor | undefined = desired;
    if (!occupied(desired)) {
      retry = 0.5;
      color = seatedHost();
    }
    if (color && color !== Turns.turn_color) {
      setTurn(color);
      if (Turns.turn_color !== color) {
        retry = 0.5;
      }
    }
  }

  return { pickerTurn, handoff };
}
