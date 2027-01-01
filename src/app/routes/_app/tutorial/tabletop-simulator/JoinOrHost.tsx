import { Stack, Text } from '@mantine/core';
import { Section } from '@ui/block/Section';
import { AsymmetricSplitLayout } from '@ui/layout/AsymmetricSplitLayout';
import { PageLayout } from '@ui/layout/PageLayout';
import { Card } from '@ui/surface/Card';
import { ConnectedTabs } from '@ui/surface/ConnectedTabs';
import { Gamepad2, LogIn, Wrench } from 'lucide-react';
import { useState } from 'react';

import { CONTROLS, PARTS } from './guide';
import type { GuidePart } from './guide';
import { GuideImage, GuideTitle, LearnMore, StepList } from './guideParts';
import { KeyList } from './KeyList';

const ICON = { join: <LogIn />, host: <Gamepad2 />, 'host-mod': <Wrench /> } as const;

/** PROTOTYPE, tabs: the reader says what they came for and sees only those steps. */
export function JoinOrHost({ opened }: Readonly<{ opened?: GuidePart['id'] }>) {
  return (
    <PageLayout>
      <PageLayout.Header size="hero">
        <GuideTitle lede="Pick what you want to do and follow the steps." />
      </PageLayout.Header>
      <PageLayout.Content>
        <Stack gap="xl">
          <GuideTabs opened={opened} />
          <Card title="Keys to know">
            <KeyList items={CONTROLS} />
          </Card>
          <LearnMore />
        </Stack>
      </PageLayout.Content>
    </PageLayout>
  );
}

/** The three ways in, one tab each. */
export function GuideTabs({
  opened = 'join',
  parts = PARTS,
}: Readonly<{ opened?: GuidePart['id']; parts?: readonly GuidePart[] }>) {
  const [part, setPart] = useState<GuidePart['id']>(opened);
  return (
    <ConnectedTabs
      value={part}
      onValueChange={setPart}
      ariaLabel="What do you want to do?"
      items={parts.map((entry) => ({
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
