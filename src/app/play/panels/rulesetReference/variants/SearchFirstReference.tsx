import { Stack, TextInput } from '@mantine/core';
import { Section } from '@ui/block/Section';
import { EmptyNote } from '@ui/content/EmptyNote';
import { Search } from 'lucide-react';
import { useState } from 'react';

import { Entry, RulesetIdentity } from '../ReferenceParts';
import { entryMatches, referenceEntries, referencePhase } from '../rulesetReference';
import type { ReferenceEntry, RulesetReferenceModel } from '../rulesetReference';
import styles from './SearchFirstReference.module.css';

type ResultGroup = Readonly<{ title: string; entries: readonly ReferenceEntry[] }>;

const KIND_TITLES: Record<ReferenceEntry['kind'], string> = {
  house: 'House rules',
  dialing: 'Battle dialing',
  faction: 'Factions',
  page: 'Rulebook pages',
};

function byKind(entries: readonly ReferenceEntry[]): ResultGroup[] {
  return (Object.keys(KIND_TITLES) as ReferenceEntry['kind'][])
    .map((kind) => ({ title: KIND_TITLES[kind], entries: entries.filter((entry) => entry.kind === kind) }))
    .filter((group) => group.entries.length > 0);
}

/* With nothing typed, the current phase's entries lead, and every other entry follows by kind. */
function restingGroups(entries: readonly ReferenceEntry[], now: RulesetReferenceModel['phase']): ResultGroup[] {
  if (!now) {
    return byKind(entries);
  }
  const current = entries.filter((entry) => entry.phase === now);
  const lead = { title: `Right now: ${referencePhase(now).label}`, entries: current };
  return [lead, ...byKind(entries.filter((entry) => entry.phase !== now))].filter((group) => group.entries.length > 0);
}

function Results({ groups, query }: Readonly<{ groups: readonly ResultGroup[]; query: string }>) {
  if (groups.length === 0) {
    return <EmptyNote>{`Nothing in this ruleset matches "${query}".`}</EmptyNote>;
  }
  return (
    <Stack gap="md">
      {groups.map((group) => (
        <Section key={group.title} title={group.title}>
          <ul className={styles.results}>
            {group.entries.map((entry) => (
              <li key={entry.id}>
                <Entry entry={entry} />
              </li>
            ))}
          </ul>
        </Section>
      ))}
    </Stack>
  );
}

/**
 * The Ruleset reference behind a search: one field over every house rule, the dialing, each faction's revival and start, and every rulebook page.
 * With nothing typed it leads with the current phase's entries.
 */
export function SearchFirstReference(model: RulesetReferenceModel) {
  const [query, setQuery] = useState('');
  const entries = referenceEntries(model);
  const asked = query.trim();
  const groups = asked
    ? byKind(entries.filter((entry) => entryMatches(entry, asked)))
    : restingGroups(entries, model.phase);
  return (
    <div className={styles.root}>
      <RulesetIdentity ruleset={model.ruleset} />
      <TextInput
        type="search"
        aria-label="Search this ruleset"
        placeholder="Search rules, factions and rulebook pages"
        leftSection={<Search size={16} aria-hidden />}
        value={query}
        onChange={(event) => setQuery(event.currentTarget.value)}
      />
      <Results groups={groups} query={asked} />
    </div>
  );
}
