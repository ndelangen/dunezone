import { Accordion, Group, Text } from '@mantine/core';
import { StatusBadge } from '@ui/content/StatusBadge';
import { TopicIcon } from '@ui/content/TopicIcon';

import { PhaseBody, PhaseGlyph, RightNow, Rulebooks, RulesetIdentity } from '../ReferenceParts';
import { phasesWithContent } from '../rulesetReference';
import type { PhaseContent, RulesetReferenceModel } from '../rulesetReference';
import styles from './PhaseAccordionReference.module.css';

function houseRuleCount(count: number) {
  return count === 1 ? '1 house rule' : `${count} house rules`;
}

function PhaseControl({ content, now }: Readonly<{ content: PhaseContent; now: boolean }>) {
  return (
    <Accordion.Control icon={<PhaseGlyph phase={content.phase} />}>
      <Group gap="xs" justify="space-between" wrap="nowrap" pr="xs">
        <Group gap="xs" wrap="nowrap">
          <Text fw={600}>{content.phase.label}</Text>
          {now && <RightNow />}
        </Group>
        {content.houseRules.length > 0 && <StatusBadge>{houseRuleCount(content.houseRules.length)}</StatusBadge>}
      </Group>
    </Accordion.Control>
  );
}

/**
 * The Ruleset reference folded by phase: one item for each phase the ruleset says something about, the current phase open, each naming how many house rules it holds.
 * The rulebooks fold at the foot.
 */
export function PhaseAccordionReference(model: RulesetReferenceModel) {
  const contents = phasesWithContent(model);
  const open = contents.filter((content) => content.phase.id === model.phase).map((content) => content.phase.id);
  return (
    <div className={styles.root}>
      <RulesetIdentity ruleset={model.ruleset} />
      <Accordion multiple defaultValue={open} variant="separated">
        {contents.map((content) => (
          <Accordion.Item key={content.phase.id} value={content.phase.id}>
            <PhaseControl content={content} now={content.phase.id === model.phase} />
            <Accordion.Panel>
              <PhaseBody content={content} factions={model.factions} />
            </Accordion.Panel>
          </Accordion.Item>
        ))}
        <Accordion.Item value="rulebooks">
          <Accordion.Control icon={<TopicIcon topic="rulesets" size={18} />}>
            <Text fw={600}>Rulebooks</Text>
          </Accordion.Control>
          <Accordion.Panel>
            <Rulebooks rulebooks={model.rulebooks} />
          </Accordion.Panel>
        </Accordion.Item>
      </Accordion>
    </div>
  );
}
