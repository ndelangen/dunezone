import { seatColors } from '../seatColors';
import { isSeatColor } from './hands';
import { hasRgb } from './pieceTint';

export type FactionColors = { preferredColors?: readonly string[]; color?: string };
export type Occupant = string | number | boolean;
type Rgb = Pick<Color, 'r' | 'g' | 'b'>;
type Palette = {
  tint: (this: void, hex: string) => Rgb;
  rgb: (this: void, color: PlayerSeatColor) => Rgb;
};
type Move = { seat: number; from: PlayerSeatColor; to: PlayerSeatColor };
type Flags = Partial<Record<PlayerSeatColor, boolean>>;

/* Reserve all valid saved colors before filling gaps, including those in older saves. */
export function resize(count: number, previous?: readonly string[]) {
  const result: PlayerSeatColor[] = [];
  const used: Flags = {};
  for (let seat = 1; seat <= count; seat++) {
    const color = previous?.[seat - 1];
    if (isSeatColor(color) && !used[color]) {
      result[seat - 1] = color;
      used[color] = true;
    }
  }
  let next = 0;
  for (let seat = 1; seat <= count; seat++) {
    if (!result[seat - 1]) {
      while (used[seatColors[next]]) {
        next++;
      }
      result[seat - 1] = seatColors[next];
      next++;
    }
  }
  return result;
}

function costs(
  pick: FactionColors,
  current: PlayerSeatColor,
  colors: readonly PlayerSeatColor[],
  { tint, rgb }: Palette
) {
  const order: Partial<Record<PlayerSeatColor, number>> = {};
  let first: PlayerSeatColor | undefined;
  let rank = 0;
  for (const color of pick.preferredColors ?? []) {
    if (isSeatColor(color) && order[color] === undefined) {
      order[color] = ++rank;
      first ??= color;
    }
  }
  const reference = hasRgb(pick.color) ? tint(pick.color) : first && rgb(first);
  return colors.map((color) => {
    /* Each priority outweighs all lower ones across 16 chairs. Favor first choices,
       then listed choices, then printed order, then closest tint, then staying put. */
    const position = order[color];
    let score = current === color ? 0 : 1;
    if (first && color !== first) {
      score += 1e13;
    }
    if (first && position === undefined) {
      score += 1e11;
    }
    if (position !== undefined) {
      score += position * 1e8;
    }
    if (reference) {
      const { r, g, b } = rgb(color);
      const distance = (reference.r - r) ** 2 + (reference.g - g) ** 2 + (reference.b - b) ** 2;
      score += Math.floor(distance * 65_025 + 0.5) * 20;
    }
    return score;
  });
}

/* Rectangular Hungarian assignment. Column zero starts each search. Rows are seat
   numbers and columns follow palette order, so a tie always takes the same color. */
export function preferredSeats(
  seats: readonly PlayerSeatColor[],
  picks: readonly FactionColors[],
  colors: readonly PlayerSeatColor[],
  palette: Palette
) {
  const matrix = seats.map((color, i) => costs(picks[i], color, colors, palette));
  const owner: Record<number, number> = {};
  const via: Record<number, number> = {};
  const rowPrice: Record<number, number> = {};
  const columnPrice: Record<number, number> = { 0: 0 };
  for (let j = 1; j <= colors.length; j++) {
    owner[j] = 0;
    columnPrice[j] = 0;
  }

  function assignSeat(seat: number) {
    owner[0] = seat;
    rowPrice[seat] = 0;
    const seen: Record<number, boolean> = {};
    const slack: Record<number, number> = {};

    function updatePrices(delta: number) {
      for (let j = 0; j <= colors.length; j++) {
        if (seen[j]) {
          rowPrice[owner[j]] += delta;
          columnPrice[j] -= delta;
        } else {
          slack[j] -= delta;
        }
      }
    }

    function extend(column: number) {
      seen[column] = true;
      const row = owner[column];
      let delta = Infinity;
      let next = 0;
      for (let j = 1; j <= colors.length; j++) {
        if (!seen[j]) {
          const cost = matrix[row - 1][j - 1] - rowPrice[row] - columnPrice[j];
          if (slack[j] === undefined || cost < slack[j]) {
            slack[j] = cost;
            via[j] = column;
          }
          if (slack[j] < delta) {
            delta = slack[j];
            next = j;
          }
        }
      }
      updatePrices(delta);
      return next;
    }

    let column = 0;
    do {
      column = extend(column);
    } while (owner[column] !== 0);
    do {
      const previous = via[column];
      owner[column] = owner[previous];
      column = previous;
    } while (column !== 0);
  }

  for (let seat = 1; seat <= matrix.length; seat++) {
    assignSeat(seat);
  }
  const result: PlayerSeatColor[] = [];
  for (let j = 1; j <= colors.length; j++) {
    if (owner[j] !== 0) {
      result[owner[j] - 1] = colors[j - 1];
    }
  }
  return result;
}

function nextMove(current: Record<number, PlayerSeatColor>, target: readonly PlayerSeatColor[], taken: Flags) {
  let first: number | undefined;
  for (let seat = 1; seat <= target.length; seat++) {
    const color = target[seat - 1];
    if (current[seat] && current[seat] !== color) {
      if (!taken[color]) {
        return { seat, to: color };
      }
      first ??= seat;
    }
  }
  if (first !== undefined) {
    return { seat: first, to: undefined };
  }
  return undefined;
}

/* Move into vacant colors first. A cycle needs a spare player color, even for
   one step. The spectator and game master never enter the candidate list. */
export function schedule(
  seats: readonly PlayerSeatColor[],
  target: readonly PlayerSeatColor[],
  colors: readonly PlayerSeatColor[],
  players: readonly Occupant[]
) {
  const moves: Move[] = [];
  const current: Record<number, PlayerSeatColor> = {};
  const taken: Flags = {};
  for (let seat = 1; seat <= seats.length; seat++) {
    if (players[seat - 1]) {
      const color = seats[seat - 1];
      current[seat] = color;
      taken[color] = true;
    }
  }
  let spare: PlayerSeatColor | undefined;
  while (true) {
    const move = nextMove(current, target, taken);
    if (!move) {
      return { moves, spare };
    }
    const { seat } = move;
    let to = move.to;
    if (to === undefined) {
      spare = colors.find((color) => !taken[color]);
      if (!spare) {
        return undefined;
      }
      to = spare;
    }
    const from = current[seat];
    moves.push({ seat, from, to });
    current[seat] = to;
    taken[from] = false;
    taken[to] = true;
  }
}
