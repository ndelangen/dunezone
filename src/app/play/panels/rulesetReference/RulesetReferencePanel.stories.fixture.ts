import { snapshotFactionLabels } from '@shared/play/factionLabels';
import { rosterFactionIds } from '@shared/play/protocol';

import { capturedFactions, playingSnapshot } from '../../../routes/_app/play/product.stories.fixture';
import { snapshotFactionToken } from '../../seats/FactionTokenFace';
import { panelMeta } from '../PanelFrame.stories.fixture';
import { PANEL_INFO } from '../panelInfo';
import type { HouseRule, ReferenceFaction, ReferenceRulebook, RulesetReferenceModel } from './rulesetReference';

/** Every variant's story frame: the Ruleset Panel at the centre size, as the compass would open it. */
export const rulesetReferenceMeta = {
  ...panelMeta(PANEL_INFO.rulesetReference),
  parameters: { layout: 'fullscreen' as const, panelFrame: 'centre' },
};

/* A homebrew a play group might keep: a few rules a phase, each short enough to read at the table. */
const HOUSE_RULES: readonly HouseRule[] = [
  {
    id: 'traitor-draft',
    phase: 'setup',
    title: 'Traitor draft',
    text: 'Deal four traitors each and keep one. Harkonnen keeps two and shuffles the other two back.',
  },
  {
    id: 'storm-first-turn',
    phase: 'storm',
    title: 'First storm is dialed in the open',
    text: 'On turn 1 the two players nearest the storm start dial face up, 0 to 10 each.',
  },
  {
    id: 'bidding-hand-limit',
    phase: 'bidding',
    title: 'Pass once, out for the card',
    text: 'A player who passes may not bid again on the same card, whatever the price falls to.',
  },
  {
    id: 'revival-cost',
    phase: 'revival',
    title: 'Paid revival',
    text: 'Revival costs 2 spice per troop beyond your free revivals; at most 3 troops a turn.',
  },
  {
    id: 'revival-leaders',
    phase: 'revival',
    title: 'Leaders wait their turn',
    text: 'A leader revives only once all your leaders are in the tanks. Pay its strength in spice.',
  },
  {
    id: 'shipment-polar',
    phase: 'shipment-and-movement',
    title: 'No shipping into the storm',
    text: 'You may not ship into a sector under the storm, with or without a Guild discount.',
  },
  {
    id: 'battle-leader-optional',
    phase: 'battle',
    title: 'Cheap Hero stands in once',
    text: 'A Cheap Hero may replace a leader only when you have a leader available and choose to keep it back.',
  },
  {
    id: 'general-deals',
    phase: 'general',
    title: 'Deals are binding for the turn',
    text: 'A deal said aloud holds until the next Mentat Pause. Spice may change hands at any time.',
  },
];

function rulebook(slug: string, name: string, titles: readonly string[]): ReferenceRulebook {
  const href = `/rulesets/sietch-tabr-house-rules/rulebooks/${slug}`;
  return { name, href, pages: titles.map((title, index) => ({ title, href: `${href}?page=${index + 1}` })) };
}

const RULEBOOKS: readonly ReferenceRulebook[] = [
  rulebook('core', 'Core rules', [
    'Object of the game',
    'Setup',
    'The game turn',
    'Battles and the wheel',
    'Alliances',
    'Winning',
  ]),
  rulebook('house', 'House rules explained', [
    'Why we changed revival',
    'KISS dialing, with examples',
    'Traitor draft walkthrough',
    'Deals and bribes',
  ]),
];

/** The six factions of the playing table, each with its token as the table has it and the lines of its captured sheet. */
function tableFactions(): ReferenceFaction[] {
  const snapshot = playingSnapshot();
  const names = snapshotFactionLabels(snapshot);
  const sheets = capturedFactions();
  return rosterFactionIds(snapshot.roster).map((id) => {
    const { revivalText, startText, spiceCount } = sheets[id]!.rules;
    return { token: snapshotFactionToken(snapshot, id, names), revivalText, startText, spiceCount };
  });
}

/** A homebrew ruleset mid-game, in Revival: KISS dialing, eight house rules across the turn, six factions and two rulebooks. */
export function homebrewReference(): RulesetReferenceModel {
  return {
    ruleset: {
      name: 'Sietch Tabr house rules',
      slug: 'sietch-tabr-house-rules',
      about: 'Classic Dune with simple dialing, paid revival and a traitor draft. Tuned for six players in an evening.',
    },
    dialing: 'kiss',
    houseRules: HOUSE_RULES,
    factions: tableFactions(),
    rulebooks: RULEBOOKS,
    phase: 'revival',
  };
}

/** A plain ruleset: the same table with no house rules written and no rulebook published. */
export function plainReference(): RulesetReferenceModel {
  return {
    ...homebrewReference(),
    ruleset: { name: 'Classic rules', slug: 'classic-rules', about: 'The game as its rulebook has it.' },
    dialing: 'advanced',
    houseRules: [],
    rulebooks: [],
  };
}
