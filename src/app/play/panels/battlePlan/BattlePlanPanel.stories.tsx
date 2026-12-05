import preview from '@sb/preview';

import { battlePlanPanelMeta, PLAN_PANEL, planArgs } from './BattlePlanPanel.stories.fixture';

/* The Battle plan panel on its own: the viewer's private plan for the battle on the table, or why there is none. */
const meta = preview.meta({ ...battlePlanPanelMeta, title: 'Play/Panels/Battle plan' });

/* A plan fills its panel under the wheel, as the table shows it. */
const inPlanPanel = { panelInfo: PLAN_PANEL };

/** A fresh plan for Harkonnen against the Atreides: nothing chosen yet. */
export const Fresh = meta.story({ parameters: inPlanPanel });

/**
 * A plan with a leader, a card, troops and spice chosen.
 * One of the two stories Chromatic snapshots (ADR-0007): the Play page stand-in, a Panel on its own.
 */
export const Planned = meta.story({
  parameters: { ...inPlanPanel, chromatic: { disableSnapshot: false } },
  args: planArgs('planned'),
});

/** The plan locked in, waiting on the other side. */
export const Ready = meta.story({ parameters: inPlanPanel, args: planArgs('ready') });

/** The Fremen fight at full strength without spice, so the plan has no spice row and no Custom mode. */
export const Fremen = meta.story({ parameters: inPlanPanel, args: planArgs('fremen') });

/** A Basic ruleset: every troop fights at full strength and spice plays no part, so the dial is troops alone. */
export const BasicDialing = meta.story({ parameters: inPlanPanel, args: planArgs('basic') });

/** A GF9 2.0 ruleset: troops at full strength, and 4 spice buys +2 spice strength once the dial reaches 4. */
export const Gf92Dialing = meta.story({ parameters: inPlanPanel, args: planArgs('gf92') });

/** GF9 2.0 with troops that cost nothing to dial (the Fremen's): spice strength comes free, so there is no spice to choose. */
export const Gf92FreeTroopsDialing = meta.story({ parameters: inPlanPanel, args: planArgs('gf92-free') });

/** A KISS ruleset: the first 2 troops dial free, each further troop owes 1 spice, which follows the troops. */
export const KissDialing = meta.story({ parameters: inPlanPanel, args: planArgs('kiss') });

/** Several leaders in one plan: each joins the wheel, and their strengths add up. */
export const SeveralLeaders = meta.story({ parameters: inPlanPanel, args: planArgs('leaders') });

/** No battle on the table: the panel says how to begin one. */
export const NoBattle = meta.story({
  args: { plan: null, notice: 'No battle in progress.', help: 'Drag the battle marker onto a territory to begin.' },
});

/** A battle the viewer has no side in yet. */
export const ClaimASide = meta.story({
  args: { plan: null, notice: 'Claim a side on the table to prepare your private plan.', help: 'Battle at Arrakeen' },
});
