import { TABLE_PHASES } from '@shared/play/phases';
import type { TablePhaseId } from '@shared/play/phases';
import { BATTLE_DIALING_OPTIONS } from '@shared/rulesets/battleDialing';
import type { BattleDialing } from '@shared/rulesets/battleDialing';
import type { TopicIconTopic } from '@ui/content/TopicIcon';

import type { FactionToken } from '@app/widgets/faction-token/FactionTokenFace';

/** Where a house rule applies: a phase of the turn, the setup before the first turn, or the whole game. */
export type RulePhase = TablePhaseId | 'setup' | 'general';

/** One rule the ruleset's author wrote for this table, in short plain prose. */
export type HouseRule = Readonly<{ id: string; phase: RulePhase; title: string; text: string }>;

/** A faction at the table, with the lines of its captured sheet a ruleset reference quotes; the texts are formatted text. */
export type ReferenceFaction = Readonly<{
  token: FactionToken;
  revivalText: string;
  startText: string;
  spiceCount: number;
}>;

type RulebookPage = Readonly<{ title: string; href: string }>;

/** A published rulebook of the ruleset; its links open the reader. */
export type ReferenceRulebook = Readonly<{ name: string; href: string; pages: readonly RulebookPage[] }>;

/** Everything the Ruleset reference Panel shows, handed in whole: the Panel reads no table and no client. */
export type RulesetReferenceModel = Readonly<{
  ruleset: Readonly<{ name: string; slug: string; about: string }>;
  dialing: BattleDialing;
  houseRules: readonly HouseRule[];
  factions: readonly ReferenceFaction[];
  rulebooks: readonly ReferenceRulebook[];
  /** The phase the table is in, so the Panel can lead with what matters now; null before play starts. */
  phase: TablePhaseId | null;
}>;

/** A place a rule can belong to, as the Panel names and draws it: a phase's own symbol, or a topic's glyph. */
export type ReferencePhase = Readonly<{
  id: RulePhase;
  label: string;
  symbol: string | null;
  topic: TopicIconTopic | null;
}>;

/** Setup, the nine phases in turn order, then the rules that hold all game. */
export const REFERENCE_PHASES: readonly ReferencePhase[] = [
  { id: 'setup', label: 'Setup', symbol: null, topic: 'setup' },
  ...TABLE_PHASES.map(({ id, label, symbol }) => ({ id, label, symbol, topic: null })),
  { id: 'general', label: 'All game', symbol: null, topic: 'rules' },
];

export function referencePhase(id: RulePhase): ReferencePhase {
  return REFERENCE_PHASES.find((phase) => phase.id === id)!;
}

/** Which line of every faction's sheet belongs to a phase: free revival in Revival, the start in Setup. */
export type FactionLine = 'revival' | 'start';
const FACTION_LINES: Partial<Record<RulePhase, FactionLine>> = { revival: 'revival', setup: 'start' };

/** What the ruleset says about one phase: its house rules, the battle dialing in Battle, and the factions' line where one belongs. */
export type PhaseContent = Readonly<{
  phase: ReferencePhase;
  houseRules: readonly HouseRule[];
  dialing: BattleDialing | null;
  factionLine: FactionLine | null;
}>;

export function phaseContent(model: RulesetReferenceModel, id: RulePhase): PhaseContent {
  const line = FACTION_LINES[id] ?? null;
  return {
    phase: referencePhase(id),
    houseRules: model.houseRules.filter((rule) => rule.phase === id),
    dialing: id === 'battle' ? model.dialing : null,
    factionLine: model.factions.length > 0 ? line : null,
  };
}

function hasContent(content: PhaseContent) {
  return [content.houseRules.length > 0, content.dialing !== null, content.factionLine !== null].some(Boolean);
}

/** The phases this ruleset has something to say about, in turn order. */
export function phasesWithContent(model: RulesetReferenceModel): PhaseContent[] {
  return REFERENCE_PHASES.map((phase) => phaseContent(model, phase.id)).filter(hasContent);
}

/** The dialing mechanism as a rule: its name, and its description one thought a line. */
export function dialingRule(dialing: BattleDialing) {
  const { label, description } = BATTLE_DIALING_OPTIONS[dialing];
  return { title: `${label} dialing`, lines: description.split('\n') };
}

/** How a faction's start reads on one line: where its troops begin, as its sheet words it. */
export function factionLineText(faction: ReferenceFaction, line: FactionLine) {
  return line === 'revival' ? faction.revivalText : faction.startText;
}

/**
 * One thing the reference can show on its own: a house rule, the dialing, a faction's line, or a rulebook page.
 * The card and search variants list every entry alike, so each carries what it needs to stand alone.
 */
export type ReferenceEntry = Readonly<{
  id: string;
  kind: 'house' | 'dialing' | 'faction' | 'page';
  phase: RulePhase | null;
  title: string;
  /** Plain prose, or formatted text where `formatted` is set. */
  text: string;
  formatted?: boolean;
  faction?: FactionToken;
  href?: string;
}>;

function factionEntries(model: RulesetReferenceModel): ReferenceEntry[] {
  return model.factions.flatMap((faction) => [
    {
      id: `revival:${faction.token.id}`,
      kind: 'faction' as const,
      phase: 'revival' as const,
      title: `${faction.token.name}: free revival`,
      text: faction.revivalText,
      formatted: true,
      faction: faction.token,
    },
    {
      id: `start:${faction.token.id}`,
      kind: 'faction' as const,
      phase: 'setup' as const,
      title: `${faction.token.name}: at start`,
      text: faction.startText,
      formatted: true,
      faction: faction.token,
    },
  ]);
}

function pageEntries(model: RulesetReferenceModel): ReferenceEntry[] {
  return model.rulebooks.flatMap((rulebook) =>
    rulebook.pages.map((page) => ({
      id: `page:${page.href}`,
      kind: 'page' as const,
      phase: null,
      title: page.title,
      text: rulebook.name,
      href: page.href,
    }))
  );
}

/** Every entry of the reference: house rules in the author's order, the dialing, each faction's lines, then the rulebook pages. */
export function referenceEntries(model: RulesetReferenceModel): ReferenceEntry[] {
  const dialing = dialingRule(model.dialing);
  return [
    ...model.houseRules.map((rule) => ({ ...rule, kind: 'house' as const })),
    { id: 'dialing', kind: 'dialing', phase: 'battle', title: dialing.title, text: dialing.lines.join(' ') },
    ...factionEntries(model),
    ...pageEntries(model),
  ];
}

/** Whether an entry answers a search: every word of the query appears in its title, its text or its phase's name. */
export function entryMatches(entry: ReferenceEntry, query: string) {
  const phase = entry.phase ? referencePhase(entry.phase).label : '';
  const haystack = `${entry.title} ${entry.text} ${phase}`.toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => haystack.includes(word));
}

/** The ruleset's page on the site. */
export function rulesetHref(slug: string) {
  return `/rulesets/${slug}`;
}
