import { stripMarkup } from './label';
import type { Opening, Step } from './openingState';
import { stepOf } from './openingSteps';
import type { OrderPlay } from './order';
import type { Declaration } from './result';
import type { createTurnOrder } from './turnOrder';

export type Arrange = ReturnType<typeof createTurnOrder>['phases'];
export type PhaseEntry = Parameters<Arrange>[0][number] & {
  id: string;
  label: string;
  symbol?: string;
  instructions?: string;
};
export type PhasePlay = Omit<OrderPlay, 'phases' | 'opening' | 'result'> & {
  map?: string;
  storm: number;
  opening?: Opening;
  phases: PhaseEntry[];
  regularPhases?: PhaseEntry[];
  result?: Declaration;
  phaseHistory?: Record<string, number[]>;
};

const pageSize = 11;
const suddenLength = 3;

export function setup(play: PhasePlay) {
  return stepOf(play.opening) ? play.opening : undefined;
}

/* The saved setup index and the physical coin numbers start at one. Phase steps start at zero. */
export function view(play: PhasePlay) {
  const opening = setup(play);
  const index = opening ? opening.index - 1 : (play.phaseStep ?? 0) % play.phases.length;
  const first = index - (index % pageSize);
  const total = opening ? opening.steps.length : play.phases.length;
  return { first, count: Math.min(pageSize, total - first), current: index - first + 1 };
}

/* The original labels keep a single leading or trailing space. */
export function phaseLabel(text: string) {
  const plain = stripMarkup(text);
  let name = '';
  let gap = false;
  for (const char of plain) {
    const space = ' \t\r\n\v\f'.includes(char);
    if (!gap || !space) {
      name += space ? ' ' : char;
    }
    gap = space;
  }
  return name;
}

function continuation(byte: number) {
  return byte >= 128 && byte <= 191;
}

/* Match the saved track's byte limit. In Lua, drop the last UTF-8 lead byte and its continuations together. */
export function shortTitle(name: string) {
  if (name.length <= 32) {
    return name;
  }
  let end = 31;
  while (end > 0 && continuation(name.charCodeAt(end - 1))) {
    end--;
  }
  const lead = name.charCodeAt(end - 1);
  return name.slice(0, lead >= 194 && lead <= 244 ? end - 1 : 31) + '…';
}

export function setupLabel(opening: Pick<Opening, 'manualTraitors' | 'count'>, step: Step) {
  if (step.kind === 'traitors' && !opening.manualTraitors) {
    return opening.count === 1 ? 'Deal 1 traitor' : `Deal ${opening.count} traitors`;
  }
  return phaseLabel(step.title ?? '');
}

export function setupHeading(play: PhasePlay, opening: Opening) {
  if (play.queue) {
    return 'Setting out pieces';
  }
  const label = shortTitle(setupLabel(opening, opening.steps[opening.index - 1]));
  return play.turns ? `${label}  /  ${play.turns.done.length} of ${play.order.length} ready` : 'Setup  /  ' + label;
}

/* A new turn sorts declarations by storm order. Going back restores the original declaration IDs,
   even if the storm and the seats have both moved since then. */
function changeTurn(play: PhasePlay, turn: number, next: number, order: Arrange) {
  const slots: number[] = [];
  const entries: Record<number, PhaseEntry> = {};
  const sequence: number[] = [];
  for (let i = 0; i < play.phases.length; i++) {
    const entry = play.phases[i];
    if (entry.before !== undefined && entry.order !== undefined) {
      slots.push(i);
      entries[entry.order] = entry;
      sequence.push(entry.order);
    }
  }
  if (slots.length < 2) {
    return;
  }
  const history = (play.phaseHistory ??= {});
  history[String(turn)] = sequence;
  const saved = history[String(next)];
  if (saved !== undefined) {
    for (let i = 0; i < slots.length; i++) {
      play.phases[slots[i]] = entries[saved[i]];
    }
  } else if (next > turn) {
    order(play.phases, play.storm, play.count);
  }
}

/* Setup placed the first storm. A faction may still act just before that storm. */
export function skipStorm(play: PhasePlay, index: number, delta: number) {
  const entry = play.phases[index];
  return play.opening && entry?.id === 'storm' && !entry.before ? index + delta : index;
}

function suddenPhases(play: PhasePlay): PhaseEntry[] | undefined {
  const standard: Record<string, PhaseEntry> = {};
  for (const entry of play.phases) {
    if (!entry.before) {
      standard[entry.id] = entry;
    }
  }
  const movement = standard['shipment-and-movement'];
  if (standard.revival !== undefined && movement !== undefined && standard.battle !== undefined) {
    const symbol = play.order?.find((row) => row.fremenTroop !== undefined)?.fremenTroop ?? '/vector/troop/fremen.svg';
    return [{ id: 'revival', label: 'Fremen revival', symbol }, movement, standard.battle];
  }
  return undefined;
}

function resume(play: PhasePlay) {
  if (play.phases && play.opening && !setup(play)) {
    play.phaseStep = skipStorm(play, play.phaseStep ?? 0, 1);
  }
}

export function createTrack(lastTurn: number, order: Arrange) {
  const suddenStart = lastTurn * suddenLength;

  function prepareFirstTurn(play: PhasePlay) {
    if (play.phases && play.phases.length > 0) {
      order(play.phases, play.storm, play.count);
      play.phaseStep = skipStorm(play, 0, 1);
    }
  }

  /* Only a page change or turn boundary replaces the physical faces. */
  function select(play: PhasePlay, target: number) {
    if (play.suddenDeath) {
      if (target < suddenStart && play.regularPhases) {
        play.phases = play.regularPhases;
        play.regularPhases = undefined;
        play.suddenDeath = undefined;
        play.phaseStep = lastTurn * play.phases.length - 1;
        return true;
      }
      play.phaseStep = target;
      return false;
    }
    const turn = Math.floor((play.phaseStep ?? 0) / play.phases.length);
    const next = Math.floor(target / play.phases.length);
    if (next === lastTurn) {
      const phases = suddenPhases(play);
      if (phases) {
        play.suddenDeath = true;
        play.regularPhases = play.phases;
        play.phases = phases;
        // The revival ledger still needs a distinct step for each round of sudden death.
        play.phaseStep = suddenStart;
        return true;
      }
    }
    const { first } = view(play);
    play.phaseStep = target;
    if (turn !== next) {
      changeTurn(play, turn, next, order);
      return true;
    }
    return view(play).first !== first;
  }

  function controls(play: PhasePlay) {
    const step = play.phaseStep ?? 0;
    const turn = 1 + Math.floor(step / play.phases.length);
    const index = step % play.phases.length;
    let forward = 'Next phase';
    let back = 'Previous phase';
    let keys = 'Hover here and press E to advance or Q to go back.';
    if (!play.suddenDeath && index === play.phases.length - 1) {
      const next = turn === lastTurn ? 'sudden death' : 'turn ' + (turn + 1);
      forward = 'Start ' + next;
      keys = `Press E to start ${next} or Q to go back.`;
    } else if (play.suddenDeath ? step === suddenStart : index === 0 && turn > 1) {
      const previous = play.suddenDeath ? lastTurn : turn - 1;
      back = 'Back to turn ' + previous;
      keys = `Press E to advance or Q to return to turn ${previous}.`;
    }
    return { forward, back, keys };
  }

  return { prepareFirstTurn, resume, select, controls };
}
