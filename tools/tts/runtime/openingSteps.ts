import { startingTreacheryCards } from '../../../src/shared/factions/treacheryCards';
import type { StarterSettings } from '../starterSettings';
import { stripMarkup } from './label';
import type { createOpeningCards } from './openingCards';
import type { Sources } from './openingSources';
import { traitors } from './openingState';
import type { Opening, Step } from './openingState';
import type { Arrange } from './phaseTrack';
import { role as treachery } from './treachery';

type Declaration = {
  id: string;
  type?: string;
  allPlayersMustBeReady?: boolean;
  before: string;
  priority?: number;
  label: string;
  symbol: string;
  instructions?: string;
};

export type Kit = {
  seat: number;
  variant: { name: string };
  definition: { data: { rules: { treacheryCount?: number }; leaders: unknown[]; extraPhases?: Declaration[] } };
};

type Rules = StarterSettings['openingRules'];
export type Preparation = {
  rules: Rules;
  pieces: Pick<Sources['pieces'], 'cardFaces'>;
  cards: Pick<ReturnType<typeof createOpeningCards>, 'prepare' | 'centralize'>;
};
type Extras = { traitors: Step[]; forces: Step[] };

const traitorHelp =
  'Click Deal to give cards to everyone or a crest for one faction. Type a number over the gold phase icon to change the count. Keep chosen cards in hand or behind your shield.';
const treacheryHelp = 'Click Deal starting hands for everyone or a crest for one faction.';
const stormLabel = 'Place the storm';
export const stormRandomHint =
  'To skip the choices, rotate the gold phase icon (E) or right-click it and choose Place storm at random.';
export const stormHelp =
  'The two players closest to the storm each choose a number from 0 to 20 in private. The storm moves by their total.\n' +
  stormRandomHint;

export function stepOf(opening?: Opening): Step | undefined {
  return opening?.steps?.[opening.index - 1];
}

function declarations(kit: Kit, extras: Extras, priority: number) {
  const entries = kit.definition.data.extraPhases ?? [];
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (entry.before === 'traitors' || entry.before === 'forces') {
      extras[entry.before].push({
        id: entry.id,
        kind: entry.type ?? 'instruction',
        ready: entry.type !== 'prediction' && entry.allPlayersMustBeReady,
        seat: kit.seat,
        before: entry.before,
        order: i + 1,
        priority: entry.priority ?? priority,
        title: entry.label,
        symbol: entry.symbol,
        text: stripMarkup(`${kit.variant.name}   /   ${entry.instructions ?? entry.label}`),
      });
    }
  }
}

function openingRole(piece: GObjectData) {
  const role = piece.GMNotes;
  if ((role === traitors || role === treachery) && (piece.Name === 'Deck' || piece.Name === 'CardCustom')) {
    return role;
  }
}

/* Only the hidden tag follows a card when TTS merges piles or replaces the last card's GUID. */
function markCards(opening: Opening, plan: GObjectData[], pieces: Preparation['pieces']) {
  let previousBack: string | undefined;
  function countTraitor(card: GObjectData) {
    const [, back] = pieces.cardFaces(card, Object.values(card.CustomDeck ?? {})[0]);
    if (previousBack !== undefined && previousBack !== back) {
      opening.manualTraitors = true;
    }
    previousBack = back;
    opening.traitors++;
  }
  for (const piece of plan) {
    const role = openingRole(piece);
    if (role) {
      for (const card of piece.ContainedObjects ?? [piece]) {
        card.GMNotes = role;
        if (role === treachery) {
          opening.treachery++;
        } else {
          countTraitor(card);
        }
      }
    }
  }
}

function compose(opening: Opening, extras: Extras, wanted: number, symbols: Rules['symbols']) {
  const { steps } = opening;
  steps.push(...extras.traitors);
  if (opening.manualTraitors) {
    steps.push({
      kind: 'traitors',
      title: 'Choose traitors',
      symbol: symbols.traitors,
      text: 'Choose traitors by hand.',
    });
  } else if (opening.traitors > 0) {
    steps.push({ kind: 'traitors', title: 'Deal traitors', symbol: symbols.traitors, text: traitorHelp });
  } else if (extras.traitors.length > 0) {
    // Keep the two groups of declarations separate until Phase.order sorts them.
    steps.push({ kind: 'emptyTraitors' });
  }
  if ((wanted > 0 && opening.treachery > 0) || opening.fate) {
    steps.push({
      kind: 'treachery',
      title: 'Deal treachery',
      symbol: '/vector/icon/treachery.svg',
      text: treacheryHelp,
    });
  }
  for (const step of extras.forces) {
    steps.push(step);
  }
  steps.push(
    {
      kind: 'forces',
      title: 'Place troops',
      symbol: symbols.forces,
      text: 'Turn your crest to find your reserves and any territories named in your starting instructions. Type a number on a reserve stack to draw troops.',
      ready: true,
    },
    { kind: 'storm', title: stormLabel, symbol: symbols.storm, text: stormHelp }
  );
}

export function prepare({ rules, pieces, cards }: Preparation, kits: Kit[], plan: GObjectData[], issues: string[]) {
  const opening: Opening = {
    players: [],
    steps: [],
    cardsFirst: true,
    index: 1,
    count: rules.traitorsPerPlayer,
    traitors: 0,
    treachery: 0,
  };
  const extras: Extras = { traitors: [], forces: [] };
  let wanted = 0;
  let leaders = 0;
  for (const kit of kits) {
    const { data } = kit.definition;
    const count = startingTreacheryCards(data.rules);
    wanted += count;
    leaders += data.leaders.length;
    opening.players.push({ seat: kit.seat, count });
    declarations(kit, extras, rules.priority);
  }
  markCards(opening, plan, pieces);
  cards.prepare(opening, plan);
  if (opening.manualTraitors) {
    issues.push('The traitor cards have different backs. Deal them by hand.');
  } else if (opening.traitors !== leaders) {
    issues.push('The traitor deck is incomplete. Deal by hand.');
    opening.manualTraitors = true;
  }
  cards.centralize(opening, plan);
  compose(opening, extras, wanted, rules.symbols);
  return opening;
}

function combineTraitorSteps(legacy: Step[]) {
  const steps: Step[] = [];
  let selection: Step | undefined;
  let first: number | undefined;
  let deal: number | undefined;
  for (const step of legacy) {
    if (step.kind === 'traitors') {
      selection = step;
      step.ready = undefined;
    } else if (step.kind === 'treachery') {
      deal = steps.length;
    } else if (first === undefined && (step.before === 'forces' || step.kind === 'forces')) {
      first = steps.length;
    }
    if (step.kind !== 'returns') {
      steps.push(step);
    }
  }
  return { steps, selection, first, deal };
}

/* Older saves split the deal and returns. Fold them together and keep the active instruction and votes. */
function upgrade(opening: Opening, turns?: { step: string | number }) {
  let current = stepOf(opening);
  const previous = opening.index;
  const { steps, selection, first, deal } = combineTraitorSteps(opening.steps);
  if (current?.kind === 'returns') {
    current = selection;
    opening.dealt = { traitors: {}, treachery: {} };
    for (const row of opening.players ?? []) {
      opening.dealt.traitors[String(row.seat)] = opening.count;
    }
  }
  // Moving treachery ahead of placement after the map appears would replay the deal.
  const at = current ? steps.indexOf(current) : -1;
  if (first !== undefined && deal !== undefined && first < deal && at >= 0 && at < first) {
    const [treacheryStep] = steps.splice(deal, 1);
    steps.splice(first, 0, treacheryStep);
  }
  opening.index = (at < 0 ? steps.length : at) + 1;
  if (turns?.step === `setup:${previous}`) {
    turns.step = `setup:${opening.index}`;
  }
  opening.steps = steps;
  opening.cardsFirst = true;
}

export type SetupTable = {
  opening?: Opening;
  turns?: { step: string | number };
  inlays?: { seat: number; emblemObj?: string }[];
  storm?: number;
  count: number;
};
export type OrderSteps = Arrange;

function startingHandHelp(opening: Opening) {
  return (opening.fate ? 'Deal one Fate card per faction. ' : '') + (opening.treachery === 0 ? '' : treacheryHelp);
}

function refreshInstructions(opening: Opening, inlays: SetupTable['inlays']) {
  const emblems: Partial<Record<number, string>> = {};
  for (const mark of inlays ?? []) {
    emblems[mark.seat] = mark.emblemObj;
  }
  for (const step of opening.steps) {
    if (step.kind === 'prediction' && step.seat !== undefined) {
      step.symbol = emblems[step.seat] ?? step.symbol;
    } else if (step.kind === 'storm') {
      step.title = stormLabel;
      step.text = stormHelp;
    } else if (step.kind === 'traitors' && !opening.manualTraitors) {
      step.text = traitorHelp;
    } else if (step.kind === 'treachery') {
      step.text = startingHandHelp(opening);
    }
  }
}

export function order(play: SetupTable, sort: OrderSteps) {
  const { opening } = play;
  if (!opening?.steps) {
    return;
  }
  if (!opening.cardsFirst) {
    upgrade(opening, play.turns);
  }
  /* Reload the declaring seat's public emblem even if the steps are already ordered. */
  refreshInstructions(opening, play.inlays);
  if (!opening.ordered) {
    // Only declarations have a before field. These carry the ordering keys allocated above.
    sort(opening.steps as Parameters<Arrange>[0], play.storm!, play.count);
    const boundary = opening.steps.findIndex((step) => step.kind === 'emptyTraitors');
    if (boundary >= 0) {
      opening.steps.splice(boundary, 1);
    }
    opening.ordered = true;
  }
}
