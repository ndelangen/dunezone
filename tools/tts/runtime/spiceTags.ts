const payment = 'dz:payment:';
export const extraPlate = 'dz:spicePlate:';
export const well = 'dz:bribes:';
export const oldLabel = 'dz:receive:';

/* Tags store decimal digits only. A pasted sign, space or decimal point changes the tag. */
export function digits(value: string) {
  if (value === '') {
    return undefined;
  }
  for (let i = 0; i < value.length; i++) {
    if (!'0123456789'.includes(value[i])) {
      return undefined;
    }
  }
  return Number(value);
}

export function seatField(text: string, prefix: string) {
  if (!text.startsWith(prefix)) {
    return undefined;
  }
  const end = text.indexOf(':', prefix.length);
  if (end >= 0) {
    return digits(text.slice(prefix.length, end));
  }
  return undefined;
}

/* Older receipts still identify the recipient even without a current payment group. */
export function recipient(piece: Pick<GObject, 'memo'>) {
  return seatField(piece.memo ?? '', payment);
}

export function plateSeat(tag: string) {
  return seatField(tag, extraPlate);
}

export function plateIndex(tag: string, seat: number) {
  if (plateSeat(tag) === seat) {
    return digits(tag.slice(tag.indexOf(':', extraPlate.length) + 1));
  }
  return undefined;
}

type PaymentTag = { seat: number; index: number; serial: number; group: string };

export function paymentMemo({ seat, index, serial, group }: PaymentTag) {
  return `${payment}${seat}:${index}:${serial}:${group}`;
}

/* A payment can slide into a gap. Its receipt keeps the original plate and serial. */
export function sameGroup(piece: Pick<GObject, 'memo'>, group: string) {
  const memo = piece.memo ?? '';
  if (!memo.startsWith(payment)) {
    return false;
  }
  let start = payment.length;
  for (let field = 0; field < 3; field++) {
    const end = memo.indexOf(':', start);
    if (end < 0 || digits(memo.slice(start, end)) === undefined) {
      return false;
    }
    start = end + 1;
  }
  return start < memo.length && memo.slice(start) === group;
}
