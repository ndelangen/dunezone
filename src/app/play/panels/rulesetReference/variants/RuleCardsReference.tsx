import { Text } from '@mantine/core';
import { Section } from '@ui/block/Section';
import { EmptyNote } from '@ui/content/EmptyNote';
import { TopicIcon } from '@ui/content/TopicIcon';
import { IconAction } from '@ui/control/IconAction';
import { LabeledAction } from '@ui/control/LabeledAction';
import { useState } from 'react';

import { Entry, PhaseGlyph, Rulebooks, RulesetIdentity } from '../ReferenceParts';
import { REFERENCE_PHASES, referenceEntries, referencePhase } from '../rulesetReference';
import type { ReferenceEntry, ReferencePhase, RulePhase, RulesetReferenceModel } from '../rulesetReference';
import styles from './RuleCardsReference.module.css';

type Filter = 'all' | 'now' | RulePhase;

type FilterProps = Readonly<{ filter: Filter; onFilter: (filter: Filter) => void }>;

/* The phases that have a card, each a toggle wearing the phase's symbol alone and named in its tooltip, so the turn fits one row. */
function PhaseFilters({ phases, filter, onFilter }: Readonly<{ phases: readonly ReferencePhase[] }> & FilterProps) {
  return phases.map((phase) => (
    <IconAction
      key={phase.id}
      emphasis="standard"
      intent="neutral"
      label={phase.label}
      icon={<PhaseGlyph phase={phase} size={16} />}
      pressed={filter === phase.id}
      onClick={() => onFilter(phase.id)}
    />
  ));
}

/*
 * The filter is a row of toggles, one pressed at a time.
 * Lint retires SegmentedControl, and Mantine's Chip has no look in this theme, so the kit's pressed actions carry it.
 */
function FilterBar({
  cards,
  now,
  filter,
  onFilter,
}: Readonly<{ cards: readonly ReferenceEntry[]; now: RulesetReferenceModel['phase'] }> & FilterProps) {
  const phases = REFERENCE_PHASES.filter((phase) => cards.some((card) => card.phase === phase.id));
  return (
    <div role="toolbar" aria-label="Show rules for" className={styles.filters}>
      <LabeledAction
        icon={<TopicIcon topic="rules" size={16} />}
        pressed={filter === 'all'}
        onClick={() => onFilter('all')}
      >
        All
      </LabeledAction>
      {now && (
        <LabeledAction
          icon={<TopicIcon topic="turn" size={16} />}
          pressed={filter === 'now'}
          onClick={() => onFilter('now')}
        >
          Right now
        </LabeledAction>
      )}
      <span className={styles.divider} aria-hidden />
      <PhaseFilters phases={phases} filter={filter} onFilter={onFilter} />
    </div>
  );
}

/* The phase a filter stands for; `all` stands for none. */
function phaseOf(filter: Filter, now: RulesetReferenceModel['phase']) {
  return filter === 'now' ? now : filter;
}

function RuleCard({ entry, now }: Readonly<{ entry: ReferenceEntry; now: boolean }>) {
  return (
    <li className={styles.card} data-now={now || undefined}>
      <Entry entry={entry} />
      <Text size="xs" c="dimmed" className={styles.phase}>
        {referencePhase(entry.phase ?? 'general').label}
      </Text>
    </li>
  );
}

/**
 * The Ruleset reference as cards: every rule a small card with its phase's symbol, and a filter along the top for all of them, the current phase, or one phase.
 * Cards of the current phase are lit, so they stand out among all.
 */
export function RuleCardsReference(model: RulesetReferenceModel) {
  const [filter, setFilter] = useState<Filter>('all');
  const cards = referenceEntries(model).filter((entry) => entry.kind !== 'page');
  const phase = phaseOf(filter, model.phase);
  const shown = cards.filter((card) => filter === 'all' || card.phase === phase);
  return (
    <div className={styles.root}>
      <RulesetIdentity ruleset={model.ruleset} />
      <FilterBar cards={cards} now={model.phase} filter={filter} onFilter={setFilter} />
      {model.houseRules.length === 0 && (
        <EmptyNote>This ruleset adds no house rules; these come with the table.</EmptyNote>
      )}
      <ul className={styles.cards}>
        {shown.map((entry) => (
          <RuleCard key={entry.id} entry={entry} now={entry.phase === model.phase} />
        ))}
      </ul>
      <Section title="Rulebooks" icon={<TopicIcon topic="rulesets" size={18} />}>
        <Rulebooks rulebooks={model.rulebooks} />
      </Section>
    </div>
  );
}
