import { Anchor, Group, Stack, Text } from '@mantine/core';
import { Link } from '@tanstack/react-router';
import { PageTitle } from '@ui/block/PageTitle';
import { Breadcrumb } from '@ui/content/Breadcrumb';
import { KeyedText } from '@ui/content/Kbd';
import { PublishedImage } from '@ui/content/PublishedImage';
import { LabeledAction } from '@ui/control/LabeledAction';
import { Bullets } from '@ui/list/Bullets';
import { Card } from '@ui/surface/Card';
import { ArrowUpRight, BookOpen, Download, GraduationCap, Play, Video } from 'lucide-react';

import { DISCORD_MOD_GUIDE } from './guide';
import type { GuideAction, GuidePicture, GuideStep } from './guide';

/* PROTOTYPE: the pieces the four layouts of the Tabletop Simulator guide share. */

export function GuideTitle({ lede }: Readonly<{ lede: string }>) {
  return (
    <Stack gap="md" miw={0} align="center" ta="center">
      <PageTitle
        breadcrumb={<Breadcrumb to="/tutorial">Learn to play</Breadcrumb>}
        title="Dune in Tabletop Simulator"
        subtitle="Join a table or host your own"
        lede={lede}
      />
    </Stack>
  );
}

export function StepActions({ actions }: Readonly<{ actions: readonly GuideAction[] }>) {
  return (
    <Group gap="sm">
      {actions.map((action) =>
        action.kind === 'download' ? (
          <LabeledAction key={action.href} icon={<Download size={17} />} href={action.href} emphasis="strong">
            {action.label}
          </LabeledAction>
        ) : (
          <LabeledAction
            key={action.href}
            icon={<ArrowUpRight size={17} />}
            href={action.href}
            target="_blank"
            rel="noopener"
          >
            {action.label}
          </LabeledAction>
        )
      )}
    </Group>
  );
}

export function StepList({ steps }: Readonly<{ steps: readonly GuideStep[] }>) {
  return (
    <Bullets gap="xl">
      {steps.map((step, index) => (
        <Bullets.Item
          key={step.title}
          icon={
            <Text component="span" fw={700}>
              {index + 1}
            </Text>
          }
          title={step.title}
          detail={
            <Stack component="span" gap="sm">
              <Text component="span" inherit style={{ whiteSpace: 'pre-line' }}>
                <KeyedText>{step.body}</KeyedText>
              </Text>
              {step.actions ? <StepActions actions={step.actions} /> : null}
            </Stack>
          }
        />
      ))}
    </Bullets>
  );
}

export function GuideImage({ picture }: Readonly<{ picture: GuidePicture }>) {
  return (
    <PublishedImage
      src={picture.src}
      name={picture.alt}
      aspect={picture.aspect}
      radius="var(--mantine-radius-md)"
      raised
    />
  );
}

/** Where to go once the table is open. */
export function LearnMore() {
  return (
    <Card title="Learn more">
      <Bullets columns={{ base: 1, sm: 2 }}>
        <Bullets.Item
          icon={<BookOpen size={18} />}
          title={<Anchor renderRoot={(props) => <Link {...props} to="/rulesets" />}>Read the rules</Anchor>}
          detail="The rulebooks of every ruleset."
        />
        <Bullets.Item
          icon={<Video size={18} />}
          title={
            <Anchor renderRoot={(props) => <Link {...props} to="/videos" search={{ category: 'teaching' }} />}>
              Watch someone teach it
            </Anchor>
          }
          detail="Videos that explain the game."
        />
        <Bullets.Item
          icon={<GraduationCap size={18} />}
          title={
            <Anchor href={DISCORD_MOD_GUIDE} target="_blank" rel="noopener">
              How to play Dune (2019) on TTS
            </Anchor>
          }
          detail="A Steam guide by kkt2002 to the GF9 Discord Mod, phase by phase."
        />
        <Bullets.Item
          icon={<Play size={18} />}
          title={<Anchor renderRoot={(props) => <Link {...props} to="/play" />}>Play in your browser</Anchor>}
          detail="Dune Zone has its own table, without Tabletop Simulator."
        />
      </Bullets>
    </Card>
  );
}
