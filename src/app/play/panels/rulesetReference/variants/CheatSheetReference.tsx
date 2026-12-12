import { Group, Stack, Text } from '@mantine/core';
import { Section } from '@ui/block/Section';
import { EmptyNote } from '@ui/content/EmptyNote';

import { HouseRules, PhaseBody, PhaseGlyph, RightNow, Rulebooks, RulesetIdentity } from '../ReferenceParts';
import { phasesWithContent } from '../rulesetReference';
import type { PhaseContent, RulePhase, RulesetReferenceModel } from '../rulesetReference';
import styles from './CheatSheetReference.module.css';

/* The topics a new player asks about first, each with a section of its own; every other phase's house rules follow together. */
const LEAD_TOPICS: readonly RulePhase[] = ['battle', 'revival', 'setup'];

type Current = Pick<RulesetReferenceModel, 'phase'>;

function eyebrowFor(content: PhaseContent, phase: Current['phase']) {
  return content.phase.id === phase ? 'Right now' : undefined;
}

function LeadTopic({ content, model }: Readonly<{ content: PhaseContent; model: RulesetReferenceModel }>) {
  return (
    <div className={styles.topic} data-now={content.phase.id === model.phase || undefined}>
      <Section
        title={content.phase.label}
        eyebrow={eyebrowFor(content, model.phase)}
        icon={<PhaseGlyph phase={content.phase} />}
      >
        <PhaseBody content={content} factions={model.factions} />
      </Section>
    </div>
  );
}

function OtherPhase({ content, phase }: Readonly<{ content: PhaseContent } & Current>) {
  return (
    <Stack gap="xs">
      <Group gap="xs">
        <PhaseGlyph phase={content.phase} size={16} />
        <Text size="sm" fw={600} c="dimmed">
          {content.phase.label}
        </Text>
        {content.phase.id === phase && <RightNow />}
      </Group>
      <HouseRules rules={content.houseRules} />
    </Stack>
  );
}

function OtherHouseRules({ others, phase }: Readonly<{ others: readonly PhaseContent[] } & Current>) {
  if (others.length === 0) {
    return <EmptyNote>This ruleset adds no other house rules.</EmptyNote>;
  }
  return (
    <Stack gap="md">
      {others.map((content) => (
        <OtherPhase key={content.phase.id} content={content} phase={phase} />
      ))}
    </Stack>
  );
}

/**
 * The Ruleset reference as a cheat sheet: one scroll, a section for each topic a new player asks about, then the other house rules and the rulebooks.
 * The section for the phase the table is in says so.
 */
export function CheatSheetReference(model: RulesetReferenceModel) {
  const contents = phasesWithContent(model);
  const leads = LEAD_TOPICS.flatMap((id) => contents.filter((content) => content.phase.id === id));
  const others = contents.filter((content) => !LEAD_TOPICS.includes(content.phase.id));
  return (
    <div className={styles.root}>
      <RulesetIdentity ruleset={model.ruleset} />
      {leads.map((content) => (
        <LeadTopic key={content.phase.id} content={content} model={model} />
      ))}
      <Section title="Other house rules">
        <OtherHouseRules others={others} phase={model.phase} />
      </Section>
      <Section title="Rulebooks">
        <Rulebooks rulebooks={model.rulebooks} />
      </Section>
    </div>
  );
}
