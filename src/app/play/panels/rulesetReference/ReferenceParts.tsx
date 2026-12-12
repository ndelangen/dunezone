import { Anchor, Group, Stack, Text } from '@mantine/core';
import type { BattleDialing } from '@shared/rulesets/battleDialing';
import { EmptyNote } from '@ui/content/EmptyNote';
import { Eyebrow } from '@ui/content/Eyebrow';
import { FormattedTextSource, InlineFormattedTextSource } from '@ui/content/FormattedText';
import { TopicIcon } from '@ui/content/TopicIcon';
import { IconAction } from '@ui/control/IconAction';
import { ExternalLink } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';

import { FactionTokenFace } from '@app/widgets/faction-token/FactionTokenFace';

import styles from './ReferenceParts.module.css';
import { dialingRule, factionLineText, referencePhase, rulesetHref } from './rulesetReference';
import type {
  FactionLine,
  HouseRule,
  PhaseContent,
  ReferenceEntry,
  ReferenceFaction,
  ReferencePhase,
  ReferenceRulebook,
  RulesetReferenceModel,
} from './rulesetReference';

/* The pieces every Ruleset reference variant is built from, so the variants differ in arrangement and never in how a rule reads. */

function maskStyle(src: string, size: number): CSSProperties {
  const mask = `url(${src}) center / contain no-repeat`;
  return { width: size, height: size, mask, WebkitMask: mask };
}

/** A phase's own symbol in the text colour, or its topic's glyph where it has no symbol; decorative, beside the phase's name. */
export function PhaseGlyph({ phase, size = 18 }: Readonly<{ phase: ReferencePhase; size?: number }>) {
  return phase.symbol ? (
    <span className={styles.glyph} style={maskStyle(phase.symbol, size)} aria-hidden />
  ) : (
    <TopicIcon topic={phase.topic ?? 'rules'} size={size} />
  );
}

/** Marks what belongs to the phase the table is in. */
export function RightNow() {
  return <Eyebrow tone="accent">Right now</Eyebrow>;
}

/** Which ruleset this table plays: its name, what it is about, and the way to its page. */
export function RulesetIdentity({ ruleset }: Readonly<Pick<RulesetReferenceModel, 'ruleset'>>) {
  return (
    <Group justify="space-between" align="flex-start" wrap="nowrap" gap="sm">
      <Stack gap={2} miw={0}>
        <Text fw={700}>{ruleset.name}</Text>
        <Text size="sm" c="dimmed">
          {ruleset.about}
        </Text>
      </Stack>
      <IconAction
        emphasis="standard"
        intent="neutral"
        label={`Open the ${ruleset.name} page in a new tab`}
        icon={<ExternalLink size={16} />}
        href={rulesetHref(ruleset.slug)}
        target="_blank"
        rel="noreferrer"
      />
    </Group>
  );
}

/** One rule as it reads everywhere: its name, then its words. */
function Rule({ title, children }: Readonly<{ title: string; children: ReactNode }>) {
  return (
    <li className={styles.rule}>
      <Text size="sm" fw={700}>
        {title}
      </Text>
      {children}
    </li>
  );
}

/** House rules in the author's order. */
export function HouseRules({ rules }: Readonly<{ rules: readonly HouseRule[] }>) {
  return (
    <ul className={styles.rules}>
      {rules.map((rule) => (
        <Rule key={rule.id} title={rule.title}>
          <Text size="sm">{rule.text}</Text>
        </Rule>
      ))}
    </ul>
  );
}

/** How this ruleset counts the battle dial, one thought a line. */
export function DialingRule({ dialing }: Readonly<{ dialing: BattleDialing }>) {
  const rule = dialingRule(dialing);
  return (
    <ul className={styles.rules}>
      <Rule title={rule.title}>
        {rule.lines.map((line) => (
          <Text key={line} size="sm">
            {line}
          </Text>
        ))}
      </Rule>
    </ul>
  );
}

/** Every faction at the table with one line of its sheet: its free revival, or where it starts. */
export function FactionLines({
  factions,
  line,
}: Readonly<{ factions: readonly ReferenceFaction[]; line: FactionLine }>) {
  return (
    <ul className={styles.factions}>
      {factions.map((faction) => (
        <li key={faction.token.id} className={styles.faction}>
          <FactionTokenFace token={faction.token} size={28} aria-hidden />
          <Text size="sm" fw={600}>
            {faction.token.name}
          </Text>
          <Text size="sm" className={styles.factionText}>
            <InlineFormattedTextSource source={factionLineText(faction, line)} />
          </Text>
        </li>
      ))}
    </ul>
  );
}

const FACTION_LINE_TITLES: Record<FactionLine, string> = { revival: 'Free revival', start: 'At start' };

/** A faction line's name, for the part that heads it. */
export function factionLineTitle(line: FactionLine) {
  return FACTION_LINE_TITLES[line];
}

/** The ruleset's rulebooks, each with its pages; every link opens the reader in a new tab. */
export function Rulebooks({ rulebooks }: Readonly<{ rulebooks: readonly ReferenceRulebook[] }>) {
  if (rulebooks.length === 0) {
    return <EmptyNote>This ruleset has no published rulebook.</EmptyNote>;
  }
  return (
    <div className={styles.rulebooks}>
      {rulebooks.map((rulebook) => (
        <Stack key={rulebook.href} gap={4}>
          <Anchor size="sm" fw={700} href={rulebook.href} target="_blank" rel="noreferrer">
            {rulebook.name}
          </Anchor>
          <ul className={styles.pages}>
            {rulebook.pages.map((page) => (
              <li key={page.href}>
                <Anchor size="sm" href={page.href} target="_blank" rel="noreferrer">
                  {page.title}
                </Anchor>
              </li>
            ))}
          </ul>
        </Stack>
      ))}
    </div>
  );
}

/** Everything the ruleset says about one phase: the dialing, its house rules, then the factions' line. */
export function PhaseBody({
  content,
  factions,
}: Readonly<{ content: PhaseContent; factions: readonly ReferenceFaction[] }>) {
  return (
    <Stack gap="sm">
      {content.dialing && <DialingRule dialing={content.dialing} />}
      {content.houseRules.length > 0 && <HouseRules rules={content.houseRules} />}
      {content.factionLine && (
        <Stack gap="xs">
          <Text size="xs" c="dimmed" fw={600}>
            {factionLineTitle(content.factionLine)}
          </Text>
          <FactionLines factions={factions} line={content.factionLine} />
        </Stack>
      )}
    </Stack>
  );
}

function EntryText({ entry }: Readonly<{ entry: ReferenceEntry }>) {
  return entry.formatted ? <FormattedTextSource source={entry.text} size="sm" /> : <Text size="sm">{entry.text}</Text>;
}

function EntryTitle({ entry }: Readonly<{ entry: ReferenceEntry }>) {
  return entry.href ? (
    <Anchor size="sm" fw={700} href={entry.href} target="_blank" rel="noreferrer">
      {entry.title}
    </Anchor>
  ) : (
    <Text size="sm" fw={700}>
      {entry.title}
    </Text>
  );
}

/** One entry standing alone: what it is drawn with (a phase's symbol or a faction's token), its name and its words. */
export function Entry({ entry }: Readonly<{ entry: ReferenceEntry }>) {
  return (
    <div className={styles.entry}>
      <span className={styles.entryMark}>
        <EntryMark entry={entry} />
      </span>
      <Stack gap={2} miw={0}>
        <EntryTitle entry={entry} />
        <EntryText entry={entry} />
      </Stack>
    </div>
  );
}

/** What an entry is drawn with: its faction's token, its phase's symbol, or the rulebook glyph for a page. */
export function EntryMark({ entry }: Readonly<{ entry: ReferenceEntry }>) {
  if (entry.faction) {
    return <FactionTokenFace token={entry.faction} size={26} aria-hidden />;
  }
  return entry.phase ? <PhaseGlyph phase={referencePhase(entry.phase)} /> : <TopicIcon topic="rulesets" size={18} />;
}
