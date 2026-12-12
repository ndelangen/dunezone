import { Group, Stack, Tabs, Text } from '@mantine/core';
import { Section } from '@ui/block/Section';
import { EmptyNote } from '@ui/content/EmptyNote';
import { InlineFormattedTextSource } from '@ui/content/FormattedText';
import { TopicIcon } from '@ui/content/TopicIcon';

import { FactionTokenFace } from '@app/widgets/faction-token/FactionTokenFace';

import { DialingRule, HouseRules, PhaseGlyph, RightNow, Rulebooks, RulesetIdentity } from '../ReferenceParts';
import { phasesWithContent, referencePhase } from '../rulesetReference';
import type { PhaseContent, ReferenceFaction, RulesetReferenceModel } from '../rulesetReference';
import styles from './TabsReference.module.css';

function PhaseRules({ content, now }: Readonly<{ content: PhaseContent; now: boolean }>) {
  return (
    <Stack gap="xs">
      <Group gap="xs">
        <PhaseGlyph phase={content.phase} size={16} />
        <Text size="sm" fw={600} c="dimmed">
          {content.phase.label}
        </Text>
        {now && <RightNow />}
      </Group>
      <HouseRules rules={content.houseRules} />
    </Stack>
  );
}

function ThisTable(model: RulesetReferenceModel) {
  const withRules = phasesWithContent(model).filter((content) => content.houseRules.length > 0);
  return (
    <Stack gap="md">
      <Section title="Battle dialing" icon={<PhaseGlyph phase={referencePhase('battle')} />}>
        <DialingRule dialing={model.dialing} />
      </Section>
      <Section title="House rules" icon={<TopicIcon topic="rules" size={18} />}>
        {withRules.length === 0 ? (
          <EmptyNote>This ruleset adds no house rules.</EmptyNote>
        ) : (
          <div className={styles.phases}>
            {withRules.map((content) => (
              <PhaseRules key={content.phase.id} content={content} now={content.phase.id === model.phase} />
            ))}
          </div>
        )}
      </Section>
    </Stack>
  );
}

function FactionCell({ faction }: Readonly<{ faction: ReferenceFaction }>) {
  return (
    <li className={styles.cell}>
      <Group gap="xs" wrap="nowrap">
        <FactionTokenFace token={faction.token} size={32} aria-hidden />
        <Text size="sm" fw={700}>
          {faction.token.name}
        </Text>
      </Group>
      <dl className={styles.facts}>
        <dt>Free revival</dt>
        <dd>
          <InlineFormattedTextSource source={faction.revivalText} />
        </dd>
        <dt>At start</dt>
        <dd>
          <InlineFormattedTextSource source={faction.startText} />
        </dd>
        <dt>Spice</dt>
        <dd>{faction.spiceCount}</dd>
      </dl>
    </li>
  );
}

function Factions({ factions }: Pick<RulesetReferenceModel, 'factions'>) {
  if (factions.length === 0) {
    return <EmptyNote>No faction has been seated yet.</EmptyNote>;
  }
  return (
    <ul className={styles.grid}>
      {factions.map((faction) => (
        <FactionCell key={faction.token.id} faction={faction} />
      ))}
    </ul>
  );
}

/**
 * The Ruleset reference in three tabs: what this table changes, the factions seated at it, and the rulebooks.
 * It opens on This table, where the dialing and the house rules are.
 */
export function TabsReference(model: RulesetReferenceModel) {
  return (
    <div className={styles.root}>
      <RulesetIdentity ruleset={model.ruleset} />
      <Tabs defaultValue="table" keepMounted={false}>
        <Tabs.List mb="md">
          <Tabs.Tab value="table" leftSection={<TopicIcon topic="rules" size={16} />}>
            This table
          </Tabs.Tab>
          <Tabs.Tab value="factions" leftSection={<TopicIcon topic="factions" size={16} />}>
            Factions
          </Tabs.Tab>
          <Tabs.Tab value="rulebooks" leftSection={<TopicIcon topic="rulesets" size={16} />}>
            Rulebooks
          </Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="table">
          <ThisTable {...model} />
        </Tabs.Panel>
        <Tabs.Panel value="factions">
          <Factions factions={model.factions} />
        </Tabs.Panel>
        <Tabs.Panel value="rulebooks">
          <Rulebooks rulebooks={model.rulebooks} />
        </Tabs.Panel>
      </Tabs>
    </div>
  );
}
