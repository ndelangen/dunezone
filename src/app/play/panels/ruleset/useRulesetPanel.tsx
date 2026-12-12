import type { PublicFaction } from '@shared/play/capture';
import { snapshotFactionLabels } from '@shared/play/factionLabels';
import { STANDARD_PHASES, phaseAt } from '@shared/play/phases';
import type { PhaseEntry } from '@shared/play/phases';
import { rosterFactionIds } from '@shared/play/protocol';
import { useEffect, useSyncExternalStore } from 'react';

import { useRulesetReference } from '@db/rulesets';

import type { TableProjection, TableSession } from '../../../db/tabletop/TableSession';
import { snapshotFactionToken } from '../../seats/FactionTokenFace';
import { RulesetPanel, SETUP_STOP } from './RulesetPanel';
import type { RulesetFaction, RulesetPanelProps, RulesetPhase } from './RulesetPanel';

/** The ruleset a game was created from, as its admission names it. */
export type TableRuleset = Readonly<{ slug: string; name: string }>;

/** What the site holds of the ruleset now: its About, and its published rulebooks by slug. */
type RulesetReference = Readonly<{ about: string; rulebooks: readonly TableRuleset[] }>;

/** What the Panel reads beyond the table: the game's ruleset, what the site says of it, and the seated factions' captured sheets. */
export type RulesetSources = Readonly<{
  ruleset: TableRuleset | null;
  /* Undefined while it loads and null once the ruleset is gone; the Panel then names the ruleset alone. */
  reference: RulesetReference | null | undefined;
  sheets: Readonly<Record<string, PublicFaction | null | undefined>>;
}>;

const rulesetHref = (slug: string) => `/rulesets/${encodeURIComponent(slug)}`;

/* A ruleset that is gone keeps its name, but no link to a page that no longer exists. */
function identityOf({ ruleset, reference }: RulesetSources): RulesetPanelProps['ruleset'] {
  const page = reference === null ? {} : { href: rulesetHref(ruleset?.slug ?? '') };
  return ruleset && { name: ruleset.name, about: reference?.about ?? '', ...page };
}

/* Null while the ruleset's page loads, so the Panel never calls a ruleset bookless before it knows. */
function rulebooksOf({ ruleset, reference }: RulesetSources): RulesetPanelProps['rulebooks'] {
  const books = reference?.rulebooks.map((book) => ({
    name: book.name,
    href: `${rulesetHref(ruleset?.slug ?? '')}/rulebooks/${encodeURIComponent(book.slug)}`,
  }));
  return books ?? (reference === undefined ? null : []);
}

/* A phase as the rail names it; a faction's own phase carries the faction's name as the table shows it. */
function phaseOf(entry: PhaseEntry, names: Readonly<Record<string, string>>): RulesetPhase {
  const { id, label, symbol, instructions, factionId } = entry;
  return { id, label, symbol, instructions, ...(factionId ? { owner: names[factionId] ?? factionId } : {}) };
}

/* Where the table stands on the rail: at Setup while it sets up, at its phase in play (a fixture plays from its first view), nowhere otherwise. */
function currentStop({ stage, phase, phases }: TableProjection['snapshot']) {
  const playing = phaseAt(phase, phases).id;
  const stops: Record<string, string> = { setup: SETUP_STOP, play: playing };
  return stops[stage ?? 'play'] ?? null;
}

/* The seated factions whose sheets have arrived, in seat order, each with its token as the table has it. */
function factionsOf({ snapshot }: TableProjection, sheets: RulesetSources['sheets'], names: Record<string, string>) {
  return rosterFactionIds(snapshot.roster).flatMap((id): RulesetFaction[] => {
    const rules = sheets[id]?.rules;
    return rules
      ? [
          {
            token: snapshotFactionToken(snapshot, id, names),
            revivalText: rules.revivalText,
            startText: rules.startText,
            spiceCount: rules.spiceCount,
          },
        ]
      : [];
  });
}

/** The Ruleset Panel's props from a table, the same for a seated player and a spectator: it shows only what everyone may read. */
export function rulesetPanelProps(table: TableProjection, sources: RulesetSources): RulesetPanelProps {
  const names = snapshotFactionLabels(table.snapshot);
  return {
    ruleset: identityOf(sources),
    dialing: table.snapshot.battleDialing ?? null,
    phases: (table.snapshot.phases ?? STANDARD_PHASES).map((entry) => phaseOf(entry, names)),
    current: currentStop(table.snapshot),
    factions: factionsOf(table, sources.sheets, names),
    rulebooks: rulebooksOf(sources),
  };
}

/* The seated factions' captured sheets, each asked of the table once the connection is authorized, as Faction info asks for one. */
function useFactionSheets(client: TableSession, table: TableProjection) {
  const { status, factions } = useSyncExternalStore(client.subscribe, client.getSnapshot, client.getSnapshot);
  const ids = rosterFactionIds(table.snapshot.roster).join('\n');
  useEffect(() => {
    if (status === 'authorized') {
      ids.split('\n').filter(Boolean).forEach(client.readFaction);
    }
  }, [client, ids, status]);
  return factions;
}

type Props = Readonly<{ client: TableSession; table: TableProjection; ruleset: TableRuleset | null }>;

function TablePanel({ client, table, ruleset, reference }: Props & Pick<RulesetSources, 'reference'>) {
  const sheets = useFactionSheets(client, table);
  return <RulesetPanel {...rulesetPanelProps(table, { ruleset, reference, sheets })} />;
}

/* The Panel of a game with a ruleset reads the ruleset's page while it is open. */
function RulesetTablePanel(props: Props & Readonly<{ ruleset: TableRuleset }>) {
  return <TablePanel {...props} reference={useRulesetReference(props.ruleset.slug)} />;
}

/** The Ruleset Panel at a live table; a game created from no ruleset shows its dialing and factions alone. */
export function ConnectedRulesetPanel({ client, table, ruleset }: Props) {
  return ruleset ? (
    <RulesetTablePanel client={client} table={table} ruleset={ruleset} />
  ) : (
    <TablePanel client={client} table={table} ruleset={null} reference={null} />
  );
}
