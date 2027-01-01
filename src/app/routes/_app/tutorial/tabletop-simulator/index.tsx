import { Anchor, Divider, Group, Stack, Text, ThemeIcon } from '@mantine/core';
import { createFileRoute, Link } from '@tanstack/react-router';
import { PageTitle } from '@ui/block/PageTitle';
import { Section } from '@ui/block/Section';
import { Breadcrumb } from '@ui/content/Breadcrumb';
import { KeyedText } from '@ui/content/Kbd';
import { PublishedImage } from '@ui/content/PublishedImage';
import { StatusBadge } from '@ui/content/StatusBadge';
import { LabeledAction } from '@ui/control/LabeledAction';
import { AsymmetricSplitLayout } from '@ui/layout/AsymmetricSplitLayout';
import { PageLayout } from '@ui/layout/PageLayout';
import { Bullets } from '@ui/list/Bullets';
import { Card } from '@ui/surface/Card';
import { ConnectedTabs } from '@ui/surface/ConnectedTabs';
import {
  ArrowUpRight,
  BookOpen,
  Dices,
  Gamepad2,
  Gavel,
  GraduationCap,
  Hash,
  Layers,
  LogIn,
  Menu,
  Play,
  Repeat2,
  RotateCw,
  Search,
  Swords,
  Video,
  Wrench,
} from 'lucide-react';
import { useState } from 'react';

import { publicPageHead } from '@app/routes/publicPage';

import { CONNECT, DISCORD_MOD_GUIDE, GET, HOSTING, PICTURES, TUTORIAL } from './guide';
import type { GuideAction, GuidePart, GuidePicture, GuideStep } from './guide';
import styles from './index.module.css';

/*
 * How to play Dune in Tabletop Simulator, for someone who has never opened it.
 * One path in the order a new player needs it: buy it, learn the controls, join a game, our own table, and hosting last (Norbert, 2027-01-01).
 */
export const Route = createFileRoute('/_app/tutorial/tabletop-simulator/')({
  ssr: true,
  /* The component is split from the eager route tree, and this import keeps the guide's media map out of it too. */
  loader: async () => ({ socialImage: (await import('./guide')).PICTURES.discordMod.src }),
  head: ({ loaderData }) =>
    publicPageHead({
      name: 'Dune in Tabletop Simulator',
      kind: 'Dune board game tutorial',
      pathname: '/tutorial/tabletop-simulator',
      description:
        'How to play the Dune board game in Tabletop Simulator: buy it on Steam, learn the controls, join a game someone else hosts, or host your own.',
      image: loaderData?.socialImage,
      social: {
        kind: 'Tutorial · Tabletop Simulator',
        shape: 'landscape',
        text: 'Get Tabletop Simulator, learn the controls, join a game of Dune or host your own.',
      },
      trail: [{ name: 'Learn to play', pathname: '/tutorial' }],
    }),
  component: TabletopSimulatorGuide,
});

function TabletopSimulatorGuide() {
  return (
    <PageLayout>
      <PageLayout.Header size="hero">
        <Stack gap="md" miw={0} align="center" ta="center">
          <PageTitle
            breadcrumb={<Breadcrumb to="/tutorial">Learn to play</Breadcrumb>}
            title="Dune in Tabletop Simulator"
            subtitle="Join a table or host your own"
            lede="Never used Tabletop Simulator? Start at the top, and you will be at a table by the third step."
          />
        </Stack>
      </PageLayout.Header>
      <PageLayout.Content>
        <Stack gap="xl">
          <Card title="1. Get Tabletop Simulator">
            <StepList steps={GET} />
          </Card>
          <Card title="2. Learn the controls">
            <Stack gap="lg">
              <Bullets>
                <Bullets.Item icon={<GraduationCap size={18} />} title={TUTORIAL.title} detail={TUTORIAL.body} />
              </Bullets>
              <Divider label="The ones you will use most" />
              <KeyList />
            </Stack>
          </Card>
          <Card title="3. Join a game">
            <AsymmetricSplitLayout narrowFallback="hide">
              <AsymmetricSplitLayout.Wide>
                <StepList steps={CONNECT} />
              </AsymmetricSplitLayout.Wide>
              <AsymmetricSplitLayout.Narrow>
                <GuideImage picture={PICTURES.table} />
              </AsymmetricSplitLayout.Narrow>
            </AsymmetricSplitLayout>
          </Card>
          <Showcase />
          <Section title="5. Host your own game">
            <HostTabs />
          </Section>
          <LearnMore />
        </Stack>
      </PageLayout.Content>
    </PageLayout>
  );
}

function StepActions({ actions }: Readonly<{ actions: readonly GuideAction[] }>) {
  return (
    <Group component="span" gap="sm">
      {actions.map((action) =>
        action.href === undefined ? (
          <LabeledAction key={action.label} icon={<ArrowUpRight size={17} />} disabledReason={action.missing}>
            {action.label}
          </LabeledAction>
        ) : (
          <LabeledAction
            key={action.label}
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

/** Numbered steps, each with the links it needs. */
function StepList({ steps }: Readonly<{ steps: readonly GuideStep[] }>) {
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

function GuideImage({ picture }: Readonly<{ picture: GuidePicture }>) {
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

/** The keys and gestures that work on every table in Tabletop Simulator, in columns where there is room. */
const CONTROLS = [
  { icon: <Repeat2 size={18} />, title: 'Flip a piece', body: 'Point at it and press {F}.' },
  { icon: <RotateCw size={18} />, title: 'Turn a piece', body: 'Press {Q} or {E}.' },
  { icon: <Search size={18} />, title: 'Look closer', body: 'Hold {Alt} over a card.' },
  { icon: <Hash size={18} />, title: 'Take some of a stack', body: 'Point at it and type a number.' },
  { icon: <Menu size={18} />, title: 'See what a piece can do', body: 'Right-click it.' },
  {
    icon: <Video size={18} />,
    title: 'Move the camera',
    body: 'Drag with the right mouse button, and scroll to zoom. {Space} resets it.',
  },
];

function KeyList() {
  return (
    <Bullets columns={{ base: 1, sm: 2, lg: 3 }}>
      {CONTROLS.map((control) => (
        <Bullets.Item
          key={control.title}
          icon={control.icon}
          title={control.title}
          detail={<KeyedText>{control.body}</KeyedText>}
        />
      ))}
    </Bullets>
  );
}

/**
 * Our own table.
 * Its showcase video is not recorded yet, so an empty frame holds the place and says so (Norbert, 2027-01-01: make it obvious the video is a placeholder).
 */
function Showcase() {
  return (
    <Card title="4. Play on the Dune Zone table">
      <AsymmetricSplitLayout>
        <AsymmetricSplitLayout.Wide>
          <div className={styles.frame}>
            <StatusBadge tone="pending">Placeholder</StatusBadge>
            <ThemeIcon size={56} radius="50%" variant="light" color="dune" aria-hidden>
              <Video />
            </ThemeIcon>
            <Text fw={700}>Video coming later</Text>
            <Text size="sm" c="dimmed" maw="22rem">
              We still have to record it. It will show our table and how to play on it, right here.
            </Text>
          </div>
        </AsymmetricSplitLayout.Wide>
        <AsymmetricSplitLayout.Narrow>
          <Section title="What the video will show">
            <Bullets>
              <Bullets.Item icon={<Dices size={18} />} title="A look at the table" />
              <Bullets.Item icon={<LogIn size={18} />} title="Load it and invite players" />
              <Bullets.Item icon={<Layers size={18} />} title="Draft your factions" />
              <Bullets.Item icon={<Gavel size={18} />} title="Cards, traitors and your shield" />
              <Bullets.Item icon={<Swords size={18} />} title="Fight a battle" />
            </Bullets>
          </Section>
        </AsymmetricSplitLayout.Narrow>
      </AsymmetricSplitLayout>
    </Card>
  );
}

const ICON = { host: <Gamepad2 />, 'host-mod': <Wrench /> } as const;

/** Hosting our table or another Dune mod, one tab each. */
function HostTabs() {
  const [part, setPart] = useState<GuidePart['id']>('host');
  return (
    <ConnectedTabs
      value={part}
      onValueChange={setPart}
      ariaLabel="Which table do you want to host?"
      items={HOSTING.map((entry) => ({
        value: entry.id,
        label: entry.tab,
        icon: ICON[entry.id],
        panel: <PartPanel part={entry} />,
      }))}
    />
  );
}

function PartPanel({ part }: Readonly<{ part: GuidePart }>) {
  return (
    <Section title={part.title}>
      <AsymmetricSplitLayout narrowFallback="hide">
        <AsymmetricSplitLayout.Wide>
          <Stack gap="lg">
            <Text>{part.lede}</Text>
            <StepList steps={part.steps} />
          </Stack>
        </AsymmetricSplitLayout.Wide>
        <AsymmetricSplitLayout.Narrow>
          <GuideImage picture={part.picture} />
        </AsymmetricSplitLayout.Narrow>
      </AsymmetricSplitLayout>
    </Section>
  );
}

/** Where to go once the table is open. */
function LearnMore() {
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
          detail="A Steam guide by kkt2002, phase by phase. It explains the 2019 edition, while the mod it shows now plays the 2nd edition only."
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
