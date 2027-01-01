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
export function JoinOrHost({ opened = 'join' }: Readonly<{ opened?: GuidePart['id'] }>) {
  const [part, setPart] = useState<GuidePart['id']>(opened);
  return (
    <PageLayout>
      <PageLayout.Header size="hero">
        <GuideTitle lede="Pick what you want to do and follow the steps. Joining takes three of them." />
      </PageLayout.Header>
      <PageLayout.Content>
        <Stack gap="xl">
          <ConnectedTabs
            value={part}
            onValueChange={setPart}
            ariaLabel="What do you want to do?"
            items={PARTS.map((entry) => ({
              value: entry.id,
              label: entry.tab,
              icon: ICON[entry.id],
              panel: <PartPanel part={entry} />,
            }))}
          />
          <Card title="Keys to know">
            <KeyList items={CONTROLS} />
          </Card>
          <LearnMore />
        </Stack>
      </PageLayout.Content>
    </PageLayout>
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
