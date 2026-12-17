import { TABLE_PHASES } from '@shared/play/phases';
import type { GameSnapshot } from '@shared/play/protocol';

import { capturedFactions, playingSnapshot } from '../../../routes/_app/play/product.stories.fixture';
import { panelMeta, tableOf } from '../PanelFrame.stories.fixture';
import { PANEL_INFO } from '../panelInfo';
import { RulesetPanel } from './RulesetPanel';
import type { RulesetPanelProps } from './RulesetPanel';
import { rulesetPanelProps } from './useRulesetPanel';
import type { RulesetSources } from './useRulesetPanel';

/* The ruleset the story game was created from, as its admission names it and as its page on the site reads. */
const RULESET = { slug: 'dreamrules', name: 'Dreamrules' };
const REFERENCE: RulesetSources['reference'] = {
  about: 'Classic Dune with simple battle dialing, for six players in an evening.',
  rulebooks: [
    { slug: 'core-rules', name: 'Core rules' },
    { slug: 'quick-reference', name: 'Quick reference' },
  ],
};

/** The six-seat game in Revival, counting its battles by KISS dialing. */
function revivalSnapshot(): GameSnapshot {
  const snapshot = playingSnapshot();
  snapshot.phase = TABLE_PHASES.findIndex((phase) => phase.id === 'revival');
  snapshot.battleDialing = 'kiss';
  return snapshot;
}

/** The Panel's props as the table hands them for this snapshot, with every seated faction's captured sheet read. */
function rulesetArgs(sources: Pick<RulesetSources, 'ruleset' | 'reference'>): RulesetPanelProps {
  return rulesetPanelProps(tableOf(revivalSnapshot()), { ...sources, sheets: capturedFactions() });
}

/** A game created from a homebrew ruleset: its About, KISS dialing, six factions and two published rulebooks. */
export const homebrewArgs = () => rulesetArgs({ ruleset: RULESET, reference: REFERENCE });

/** The same table created from no ruleset: nothing names one, and no rulebook is linked. */
export const noRulesetArgs = () => rulesetArgs({ ruleset: null, reference: null });

/** The Ruleset Panel at the centre size, as the compass opens it. */
export const rulesetPanelMeta = {
  ...panelMeta(PANEL_INFO.ruleset),
  component: RulesetPanel,
  parameters: { layout: 'fullscreen' as const, panelFrame: 'centre' },
  args: homebrewArgs(),
};
