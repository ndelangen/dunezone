import type { Opening, Step } from './openingState';

const advance = 'Hover over the gold phase icon above the ring.\nTo advance, flip (F) or rotate right (E).';
const dealHint = 'For one faction, click its crest.';
const paired = 4.55;

type Deal = 'deal' | 'treachery' | 'skills' | 'fate';
export type Control = {
  key: Deal | 'reset';
  x: number;
  z: number;
  title: string;
  hint: string;
  active: boolean;
};

function waiting(s: Opening, key: Deal) {
  const ledger = s.dealt?.[key === 'deal' ? 'traitors' : key];
  return s.players.some(
    ({ seat, count }) => ledger?.[String(seat)] === undefined && (key !== 'treachery' || count > 0)
  );
}

function resetControl(z: number, treachery: boolean, fate: boolean): Control {
  let title = 'Redo traitors';
  let cards = 'traitors';
  if (treachery && fate) {
    title = 'Redo both decks';
    cards = 'Treachery and Fate cards';
  } else if (treachery) {
    title = 'Redo treachery';
    cards = 'Treachery cards';
  } else if (fate) {
    title = 'Redo Fate';
    cards = 'Fate cards';
  }
  const shuffle = treachery && fate ? 'Shuffle both decks.' : 'Shuffle a fresh deck.';
  return {
    key: 'reset',
    x: 0,
    z,
    title,
    hint: `Remove all ${cards} from hands, shields and the table. ${shuffle}`,
    active: true,
  };
}

type AddDeal = (this: void, key: Deal, x: number, title: string, hint: string, completed: string) => void;

function traitorControls(s: Opening, add: AddDeal) {
  if (!s.manualTraitors) {
    const title = s.count === 1 ? 'Deal 1 traitor each' : `Deal ${s.count} traitors each`;
    add(
      'deal',
      s.skillBeside ? -paired : 0,
      title,
      'Shuffle and deal to every faction still waiting.',
      'Traitors dealt'
    );
  }
  if (s.skillBeside) {
    add(
      'skills',
      s.manualTraitors ? 0 : paired,
      'Deal 2 skills each',
      'Deal two leader skills to each faction.',
      'Leader skills dealt'
    );
  }
}

function startingHandControls(treachery: boolean, fate: boolean, add: AddDeal) {
  if (treachery) {
    add(
      'treachery',
      fate ? -paired : 0,
      'Deal starting hands',
      'Deal each faction its starting Treachery cards.',
      'Starting hands dealt'
    );
  }
  if (fate) {
    add(
      'fate',
      treachery ? paired : 0,
      'Deal 1 Fate each',
      'Fate cards do not count toward starting hand sizes.',
      'Fate cards dealt'
    );
  }
}

export function controls(s: Opening, traitors: boolean, reset: boolean, count: number) {
  const z = count > 8 ? -5.95 : -4.8;
  const treachery = !traitors && s.treachery !== 0;
  const fate = !traitors && !!s.fate;
  const actions: Control[] = [];
  const add: AddDeal = (key, x, title, hint, completed) => {
    const active = waiting(s, key);
    actions.push({ key, x, z, title: active ? title : completed, hint, active });
  };
  if (reset) {
    actions.push(resetControl(z - 2.85, treachery, fate));
  }
  if (traitors) {
    traitorControls(s, add);
  } else {
    startingHandControls(treachery, fate, add);
  }
  return { actions, crests: traitors ? !s.manualTraitors : treachery };
}

function factionText(text: string) {
  const lines: string[] = [];
  let line = '';
  function appendWord(word: string) {
    if (word === '') {
      return true;
    }
    if (line.length + word.length + 1 > 48 && line !== '') {
      lines.push(line);
      line = '';
    }
    if (word.length > 48 || lines.length === 4) {
      return false;
    }
    line = line === '' ? word : line + ' ' + word;
    return true;
  }
  let start = 0;
  for (let i = 0; i <= text.length; i++) {
    if (i === text.length || ' \t\r\n\v\f'.includes(text[i])) {
      if (!appendWord(text.slice(start, i))) {
        return 'Hover over the gold phase icon for instructions.';
      }
      start = i + 1;
    }
  }
  lines.push(line);
  return lines.join('\n');
}

function dealInstruction(s: Opening, traitors: boolean) {
  if (traitors) {
    if (s.manualTraitors) {
      return 'Deal by hand. Flip to return (F) or drag to the centre.';
    }
    return waiting(s, 'deal') ? dealHint : 'Flip unwanted traitors in your hand (F) or drag them to the centre.';
  }
  if (s.treachery === 0) {
    return 'Each faction gets one Fate card.';
  }
  return waiting(s, 'treachery') ? dealHint : 'Keep your starting hand secret.';
}

/* The map leaves room for instructions beside the phase track once troops arrive. */
export function instructions(
  s: Opening,
  step: Step,
  count: number,
  seats: readonly PlayerSeatColor[],
  phaseHeadingZ: number
) {
  const { kind } = step;
  if (kind === 'traitors' || kind === 'treachery') {
    return { text: dealInstruction(s, kind === 'traitors'), z: count > 8 ? -7.08 : -5.93, next: advance, nextZ: 9.15 };
  }
  if (kind === 'storm') {
    return {
      text: 'The two nearest players secretly pick 0 to 20.\nTheir total moves the storm.',
      z: phaseHeadingZ + 1.52,
    };
  }
  if (kind === 'prediction') {
    const owner = step.seat === undefined ? undefined : seats[step.seat - 1];
    return {
      text: `${owner ?? 'The predicting player'} chooses a faction and turn in private.`,
      z: 2,
      next: 'Seal the prediction, then flip the gold phase icon (F).',
      nextZ: -2,
    };
  }
  return {
    text: factionText(step.text ?? ''),
    z: 2,
    next: step.ready ? 'Flip your crest when ready.\nOnce all are ready, flip the gold phase icon (F).' : advance,
    nextZ: -2,
  };
}
