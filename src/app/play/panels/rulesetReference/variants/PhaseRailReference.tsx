import { Group, Stack, Text } from '@mantine/core';
import { TABLE_PHASES } from '@shared/play/phases';
import { Section } from '@ui/block/Section';
import { EmptyNote } from '@ui/content/EmptyNote';
import { TopicIcon } from '@ui/content/TopicIcon';
import { SelectableRow } from '@ui/control/SelectableRow';
import { useState } from 'react';
import type { ReactNode } from 'react';

import { PhaseBody, PhaseGlyph, Rulebooks, RulesetIdentity } from '../ReferenceParts';
import { REFERENCE_PHASES, phaseContent, phasesWithContent } from '../rulesetReference';
import type { PhaseContent, RulePhase, RulesetReferenceModel } from '../rulesetReference';
import styles from './PhaseRailReference.module.css';

/* The rail's last stop is not a phase: the rulebooks, for when the short rules are not enough. */
type Stop = RulePhase | 'rulebooks';

function RailRow({
  glyph,
  label,
  count,
  now,
  selected,
  onSelect,
}: Readonly<{
  glyph: ReactNode;
  label: string;
  count: number;
  now: boolean;
  selected: boolean;
  onSelect: () => void;
}>) {
  return (
    <li className={styles.stop} data-now={now || undefined} data-quiet={count === 0 || undefined}>
      <SelectableRow selected={selected} onSelect={onSelect}>
        <span className={styles.row}>
          {glyph}
          <span className={styles.label}>{label}</span>
          {count > 0 && <span className={styles.count}>{count}</span>}
        </span>
      </SelectableRow>
    </li>
  );
}

/* What a phase asks of the table, as the turn tracker says it, so the rules below it read in context. */
function instructionsOf(id: RulePhase) {
  return TABLE_PHASES.find((phase) => phase.id === id)?.instructions;
}

function PhaseStop({ content, model }: Readonly<{ content: PhaseContent; model: RulesetReferenceModel }>) {
  const empty = !phasesWithContent(model).some((entry) => entry.phase.id === content.phase.id);
  return (
    <Section
      title={content.phase.label}
      eyebrow={content.phase.id === model.phase ? 'Right now' : undefined}
      icon={<PhaseGlyph phase={content.phase} />}
    >
      <Stack gap="sm">
        <Text size="sm" c="dimmed">
          {instructionsOf(content.phase.id)}
        </Text>
        {empty ? (
          <EmptyNote>This ruleset changes nothing here: play it as the rulebook says.</EmptyNote>
        ) : (
          <PhaseBody content={content} factions={model.factions} />
        )}
      </Stack>
    </Section>
  );
}

function StopContent({ stop, model }: Readonly<{ stop: Stop; model: RulesetReferenceModel }>) {
  if (stop === 'rulebooks') {
    return (
      <Section title="Rulebooks" icon={<TopicIcon topic="rulesets" size={18} />}>
        <Rulebooks rulebooks={model.rulebooks} />
      </Section>
    );
  }
  return <PhaseStop content={phaseContent(model, stop)} model={model} />;
}

/* How many things the ruleset says about a phase: the number beside it on the rail. */
function countOf(content: PhaseContent) {
  return content.houseRules.length + Number(content.dialing !== null) + Number(content.factionLine !== null);
}

/**
 * The Ruleset reference by phase: the turn down a rail on the left, the current phase selected, and everything the ruleset says about the selected phase beside it.
 * A phase the ruleset leaves alone stays on the rail, dimmed, so the turn reads whole.
 */
export function PhaseRailReference(model: RulesetReferenceModel) {
  const [stop, setStop] = useState<Stop>(model.phase ?? 'setup');
  return (
    <div className={styles.root}>
      <RulesetIdentity ruleset={model.ruleset} />
      <div className={styles.columns}>
        <nav aria-label="Phases">
          <ul className={styles.rail}>
            {REFERENCE_PHASES.map((phase) => (
              <RailRow
                key={phase.id}
                glyph={<PhaseGlyph phase={phase} size={16} />}
                label={phase.label}
                count={countOf(phaseContent(model, phase.id))}
                now={phase.id === model.phase}
                selected={phase.id === stop}
                onSelect={() => setStop(phase.id)}
              />
            ))}
            <RailRow
              glyph={<TopicIcon topic="rulesets" size={16} />}
              label="Rulebooks"
              count={model.rulebooks.length}
              now={false}
              selected={stop === 'rulebooks'}
              onSelect={() => setStop('rulebooks')}
            />
          </ul>
        </nav>
        <Group align="flex-start" className={styles.detail}>
          <StopContent stop={stop} model={model} />
        </Group>
      </div>
    </div>
  );
}
