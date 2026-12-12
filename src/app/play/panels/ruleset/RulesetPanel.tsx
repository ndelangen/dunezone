import { Anchor, Group, Stack, Text } from '@mantine/core';
import { BATTLE_DIALING_OPTIONS } from '@shared/rulesets/battleDialing';
import type { BattleDialing } from '@shared/rulesets/battleDialing';
import { Section } from '@ui/block/Section';
import { EmptyNote } from '@ui/content/EmptyNote';
import { FormattedTextSource, InlineFormattedTextSource } from '@ui/content/FormattedText';
import { TopicIcon } from '@ui/content/TopicIcon';
import type { TopicIconTopic } from '@ui/content/TopicIcon';
import { IconAction } from '@ui/control/IconAction';
import { SelectableRow } from '@ui/control/SelectableRow';
import clsx from 'clsx';
import { ExternalLink } from 'lucide-react';
import { useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';

import { FactionTokenFace } from '@app/widgets/faction-token/FactionTokenFace';
import type { FactionToken } from '@app/widgets/faction-token/FactionTokenFace';

import styles from './RulesetPanel.module.css';

/** The stop before the turn: what each faction starts with. */
export const SETUP_STOP = 'setup';
const RULEBOOKS_STOP = 'rulebooks';

/** The ruleset the game was created from: its name, its About as formatted text, and its page on the site while it has one. */
type RulesetIdentity = Readonly<{ name: string; about: string; href?: string }>;

/** One phase of the table's turn, as the turn tracker names it; `owner` names the faction a phase of its own belongs to. */
export type RulesetPhase = Readonly<{
  id: string;
  label: string;
  symbol: string;
  instructions: string;
  owner?: string;
}>;

/** A faction at the table with the lines of its captured sheet the Panel quotes; the texts are formatted text. */
export type RulesetFaction = Readonly<{
  token: FactionToken;
  revivalText: string;
  startText: string;
  spiceCount: number;
}>;

/** A published rulebook of the ruleset; its link opens the reader. */
type RulesetRulebook = Readonly<{ name: string; href: string }>;

export type RulesetPanelProps = Readonly<{
  /** Null at a table created from no ruleset: the Panel then shows the dialing and the factions only. */
  ruleset: RulesetIdentity | null;
  /** How the table counts the battle dial; null until setup has fixed it. */
  dialing: BattleDialing | null;
  /** The table's turn in order, a faction's own phases among the standard ones. */
  phases: readonly RulesetPhase[];
  /** The stop the table is at: a phase's id, or `SETUP_STOP` during setup; null when the game is not at any. */
  current: string | null;
  factions: readonly RulesetFaction[];
  /** The ruleset's published rulebooks; null while they load. */
  rulebooks: readonly RulesetRulebook[] | null;
}>;

/* A place on the rail: Setup, a phase of the turn, or the rulebooks. */
type Stop = Readonly<{
  id: string;
  label: string;
  glyph: ReactNode;
  /* Whether this table has something of its own to read here; a stop without stays on the rail, dimmed, so the turn reads whole. */
  marked: boolean;
}>;

function maskStyle(src: string, size: number): CSSProperties {
  const mask = `url(${src}) center / contain no-repeat`;
  return { width: size, height: size, mask, WebkitMask: mask };
}

/* A phase's own symbol in the text colour; decorative, beside the phase's name. */
function PhaseGlyph({ symbol, size }: Readonly<{ symbol: string; size: number }>) {
  return <span className={styles.glyph} style={maskStyle(symbol, size)} aria-hidden />;
}

const RAIL_GLYPH = 16;
const TITLE_GLYPH = 18;

/* What the Panel reads beside a standard phase: the dialing in Battle, every faction's free revival in Revival. */
function phaseMarked(phase: RulesetPhase, { dialing, factions }: RulesetPanelProps) {
  const marks: Record<string, boolean> = { battle: dialing !== null, revival: factions.length > 0 };
  return marks[phase.id] ?? phase.owner !== undefined;
}

function topicStop(id: string, label: string, topic: TopicIconTopic, marked: boolean): Stop {
  return { id, label, glyph: <TopicIcon topic={topic} size={RAIL_GLYPH} />, marked };
}

/* Setup, then the turn in order. */
function turnStops(props: RulesetPanelProps): Stop[] {
  return [
    topicStop(SETUP_STOP, 'Setup', 'setup', props.factions.length > 0),
    ...props.phases.map((phase) => ({
      id: phase.id,
      label: phase.label,
      glyph: <PhaseGlyph symbol={phase.symbol} size={RAIL_GLYPH} />,
      marked: phaseMarked(phase, props),
    })),
  ];
}

/* The rulebooks, where the table has a ruleset to have any: the rail's foot, which stays in view while the turn above it scrolls. */
function footStops(props: RulesetPanelProps): Stop[] {
  const marked = (props.rulebooks?.length ?? 0) > 0;
  return props.ruleset?.href ? [topicStop(RULEBOOKS_STOP, 'Rulebooks', 'rulesets', marked)] : [];
}

function RailRow({
  stop,
  now,
  selected,
  onSelect,
}: Readonly<{ stop: Stop; now: boolean; selected: boolean; onSelect: () => void }>) {
  return (
    <li className={styles.stop} data-now={now || undefined} data-quiet={!stop.marked || undefined}>
      <SelectableRow selected={selected} onSelect={onSelect}>
        <span className={styles.row}>
          {stop.glyph}
          <span className={styles.label}>{stop.label}</span>
          {stop.marked && <span className={styles.mark} aria-hidden />}
        </span>
      </SelectableRow>
    </li>
  );
}

/* Which ruleset this table plays: its name, what it is about, and the way to its page. */
function Identity({ ruleset }: Readonly<{ ruleset: RulesetIdentity }>) {
  return (
    <Group justify="space-between" align="flex-start" wrap="nowrap" gap="sm">
      <Stack gap={2} miw={0}>
        <Text fw={700}>{ruleset.name}</Text>
        {/* The About is its author's formatted text and may run long: its opening lines stand here, the rest on the ruleset's page. */}
        <div className={styles.about}>
          <FormattedTextSource source={ruleset.about} size="sm" tone="neutral" />
        </div>
      </Stack>
      {ruleset.href && (
        <IconAction
          emphasis="standard"
          intent="neutral"
          label={`Open the ${ruleset.name} page in a new tab`}
          icon={<ExternalLink size={16} />}
          href={ruleset.href}
          target="_blank"
          rel="noreferrer"
        />
      )}
    </Group>
  );
}

/* How this table counts the battle dial, one thought a line. */
function Dialing({ dialing }: Readonly<{ dialing: BattleDialing }>) {
  const { label, description } = BATTLE_DIALING_OPTIONS[dialing];
  return (
    <Section title={`${label} dialing`} help="How this game counts troops and spice on the battle dial.">
      <ul className={styles.lines}>
        {description.split('\n').map((line) => (
          <li key={line}>
            <Text size="sm">{line}</Text>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/* Every faction at the table with one line of its sheet, and a figure at the line's end where the line has one. */
function FactionLines({
  factions,
  text,
  figure,
}: Readonly<{
  factions: readonly RulesetFaction[];
  text: (faction: RulesetFaction) => string;
  figure?: (faction: RulesetFaction) => string;
}>) {
  return (
    <ul className={styles.factions}>
      {factions.map((faction) => (
        <li key={faction.token.id} className={styles.faction}>
          <FactionTokenFace token={faction.token} size={28} aria-hidden />
          <Stack gap={0} miw={0}>
            <Text size="sm" fw={600}>
              {faction.token.name}
            </Text>
            <Text size="sm" className={styles.factionText}>
              <InlineFormattedTextSource source={text(faction)} />
            </Text>
          </Stack>
          <Text size="sm" className={styles.spice}>
            {figure?.(faction)}
          </Text>
        </li>
      ))}
    </ul>
  );
}

const SHEET_HELP = "From each faction's sheet, as the game captured it when the factions were dealt.";

/* What each standard phase shows from the table, by the phase's id; a phase missing here has nothing of the table's. */
const PHASE_PARTS: Readonly<Record<string, (props: RulesetPanelProps) => ReactNode>> = {
  battle: ({ dialing }) => dialing && <Dialing dialing={dialing} />,
  revival: ({ factions }) =>
    factions.length > 0 && (
      <Section title="Free revival" help={SHEET_HELP}>
        <FactionLines factions={factions} text={(faction) => faction.revivalText} />
      </Section>
    ),
};

const QUIET = <EmptyNote>This table has nothing of its own to add here.</EmptyNote>;

function PhaseDetail({ phase, props }: Readonly<{ phase: RulesetPhase; props: RulesetPanelProps }>) {
  const eyebrow = [phase.id === props.current && 'Right now', phase.owner].filter(Boolean).join(' · ');
  const part = PHASE_PARTS[phase.id]?.(props);
  return (
    <Section
      title={phase.label}
      eyebrow={eyebrow || undefined}
      icon={<PhaseGlyph symbol={phase.symbol} size={TITLE_GLYPH} />}
    >
      <Stack gap="sm">
        <Text size="sm" c={phase.owner ? undefined : 'dimmed'}>
          {phase.instructions}
        </Text>
        {part || (phase.owner ? null : QUIET)}
      </Stack>
    </Section>
  );
}

function SetupDetail({ factions, current }: RulesetPanelProps) {
  return (
    <Section
      title="Setup"
      eyebrow={current === SETUP_STOP ? 'Right now' : undefined}
      icon={<TopicIcon topic="setup" size={TITLE_GLYPH} />}
    >
      {factions.length > 0 ? (
        <Section title="At start" help={`Where each faction begins, and its starting spice.\n${SHEET_HELP}`}>
          <FactionLines
            factions={factions}
            text={(faction) => faction.startText}
            figure={(faction) => `${faction.spiceCount} spice`}
          />
        </Section>
      ) : (
        QUIET
      )}
    </Section>
  );
}

/* The ruleset's rulebooks; every link opens the reader in a new tab. */
function RulebooksDetail({ rulebooks }: RulesetPanelProps) {
  return (
    rulebooks && (
      <Section
        title="Rulebooks"
        help="The ruleset's published rulebooks. Each opens in a new tab."
        icon={<TopicIcon topic="rulesets" size={TITLE_GLYPH} />}
      >
        {rulebooks.length > 0 ? (
          <ul className={styles.rulebooks}>
            {rulebooks.map((rulebook) => (
              <li key={rulebook.href}>
                <Anchor size="sm" fw={700} href={rulebook.href} target="_blank" rel="noreferrer">
                  {rulebook.name}
                </Anchor>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyNote>This ruleset has no published rulebook.</EmptyNote>
        )}
      </Section>
    )
  );
}

/*
 * The stop the viewer reads: their own pick while the table stays at the phase they picked it in and the stop is still on the rail,
 * otherwise the stop the table is at, so the Panel follows the turn and never shows a stop the rail has lost.
 */
function useSelectedStop(current: string | null, stops: readonly Stop[]) {
  const [choice, setChoice] = useState<Readonly<{ at: string | null; id: string }> | null>(null);
  const fallback = current ?? SETUP_STOP;
  const kept = choice?.at === current ? choice.id : fallback;
  const id = stops.some((stop) => stop.id === kept) ? kept : fallback;
  return { id, choose: (stop: string) => setChoice({ at: current, id: stop }) };
}

function StopDetail({ stop, props }: Readonly<{ stop: string; props: RulesetPanelProps }>) {
  const phase = props.phases.find((entry) => entry.id === stop);
  if (phase) {
    return <PhaseDetail phase={phase} props={props} />;
  }
  return stop === RULEBOOKS_STOP ? <RulebooksDetail {...props} /> : <SetupDetail {...props} />;
}

/**
 * How this table's ruleset plays, by phase: the turn down a rail on the left, opened at the phase the table is in, and beside it what the table has for the selected phase.
 * Battle shows how the dial is counted, Revival each faction's free revival, Setup where each faction starts and with how much spice, and the last stop links the ruleset's rulebooks.
 * A phase with nothing of the table's stays on the rail, dimmed, so the turn reads whole.
 */
export function RulesetPanel(props: RulesetPanelProps) {
  const turn = turnStops(props);
  const foot = footStops(props);
  const selected = useSelectedStop(props.current, [...turn, ...foot]);
  const rows = (stops: readonly Stop[]) =>
    stops.map((stop) => (
      <RailRow
        key={stop.id}
        stop={stop}
        now={stop.id === props.current}
        selected={stop.id === selected.id}
        onSelect={() => selected.choose(stop.id)}
      />
    ));
  return (
    <div className={styles.root}>
      {props.ruleset && <Identity ruleset={props.ruleset} />}
      <div className={styles.columns}>
        <nav aria-label="Phases" className={styles.railColumn}>
          <ul className={clsx(styles.rail, styles.turn)}>{rows(turn)}</ul>
          <ul className={clsx(styles.rail, styles.foot)}>{rows(foot)}</ul>
        </nav>
        <div className={styles.detail}>
          <StopDetail stop={selected.id} props={props} />
        </div>
      </div>
    </div>
  );
}
