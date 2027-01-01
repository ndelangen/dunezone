import { revivalRows } from './orderRows';
import { digits } from './spiceTags';

export type Tank = { seat: number; revival?: string; troops?: unknown[] };
export type Pending = { pending: true; removed?: boolean };
export type Claim = Pending | { count: number } | { passed: true } | { manual: true } | { taken: true };
type Round = { turn: number; claims: Partial<Record<string, Claim>> };
type History = { unrecordedBefore?: number; [turn: `${number}`]: Round | undefined };
export type Claims = Parameters<typeof revivalRows>[0] & {
  revival?: Round;
  revivalHistory?: History;
};

const units = ['force', 'forces', 'troop', 'troops'];
const endings = ['', '/round', ' free', ' free to revive', ' revive for free', ' free; normal total limit 3'];
const free = ['free revival', 'free revivals', 'free revives'];

function normalize(source: string) {
  let text = '';
  let gap = false;
  for (const char of source) {
    if (' \t\r\n\v\f'.includes(char)) {
      gap = text !== '';
    } else {
      if (gap) {
        text += ' ';
        gap = false;
      }
      text += char.toLowerCase();
    }
  }
  return text.endsWith('.') ? text.slice(0, -1) : text;
}

/* A conditional rule may start with the same number as a flat allowance.
   Only whole published phrases authorize an automatic withdrawal. */
export function allowance(source = '') {
  const text = normalize(source);
  if (text === '0 revivals') {
    return 0;
  }
  const split = text.indexOf(' ');
  const count = split < 0 ? text : text.slice(0, split);
  const number = count.length <= 2 ? digits(count) : undefined;
  if (number === undefined || split < 0) {
    return number;
  }
  const phrase = text.slice(split + 1);
  if (
    free.includes(phrase) ||
    units.some((unit) => phrase.startsWith(unit) && endings.includes(phrase.slice(unit.length)))
  ) {
    return number;
  }
  return undefined;
}

export function instructions(
  row: Tank,
  claim: Claim | undefined,
  occupied: boolean | undefined,
  sending: ReadonlySet<Claim>
) {
  if (claim) {
    if ('pending' in claim) {
      return sending.has(claim)
        ? 'Wait for the troops to land.'
        : 'Check your reserves. Finish by hand, then right-click and choose Mark as revived.';
    }
    return undefined;
  }
  if (!occupied) {
    return undefined;
  }
  const n = allowance(row.revival);
  let prompt: string;
  if (n === 0) {
    prompt = 'No free troops.';
  } else if (n !== undefined && row.troops?.length === 1) {
    prompt = 'Click the tile by the Tanks for up to ' + n + ' free.';
  } else {
    prompt = 'Type your free count on a troop stack in the Tanks.';
  }
  return prompt + '\nRight-click to pass or mark a revival by hand.\n' + (row.revival ?? '');
}

/* Older saves kept only the most recent Revival.
   Check unknown earlier turns by hand so a rewind can't grant a second free revival. */
function newRound(play: Claims, turn: number, unrecordedBefore?: number): Round {
  const claims: Round['claims'] = {};
  if (unrecordedBefore !== undefined && turn < unrecordedBefore) {
    for (const row of revivalRows(play)) {
      claims[String(row.seat)] = { pending: true };
    }
  }
  return { turn, claims };
}

export function restoreClaims(play: Claims, turn: number) {
  const previous = play.revival;
  const history: History = (play.revivalHistory ??= { unrecordedBefore: previous?.turn });
  if (previous?.turn === turn) {
    return;
  }
  if (previous) {
    history[`${previous.turn}`] = previous;
  }
  const key: `${number}` = `${turn}`;
  play.revival = history[key] || newRound(play, turn, history.unrecordedBefore);
  delete history[key];
}
