import { Stack, Text } from '@mantine/core';
import { AsymmetricSplitLayout } from '@ui/layout/AsymmetricSplitLayout';
import { PageLayout } from '@ui/layout/PageLayout';
import { Card } from '@ui/surface/Card';

import { AT_THE_TABLE, CONTROLS, HOST, HOST_MOD, JOIN, PICTURES } from './guide';
import type { GuidePicture, GuideStep } from './guide';
import { GuideImage, GuideTitle, LearnMore, StepActions, StepList } from './guideParts';
import { KeyList } from './KeyList';

/** PROTOTYPE, one long page: every part under the last, a picture beside each, the sides taking turns. */
export function Walkthrough() {
  return (
    <PageLayout>
      <PageLayout.Header size="hero">
        <GuideTitle lede="From buying the game to your first battle, on one page." />
      </PageLayout.Header>
      <PageLayout.Content>
        <Stack gap="xl">
          <Chapter title={JOIN.title} lede={JOIN.lede} steps={JOIN.steps} picture={PICTURES.table} side="end" />
          <Chapter title={HOST.title} lede={HOST.lede} steps={HOST.steps} picture={PICTURES.rulesets} side="start" />
          <Chapter title="Learn the keys" picture={PICTURES.draft} side="end" keys={CONTROLS} />
          <Chapter title="Play your first turn" picture={PICTURES.battle} side="start" keys={AT_THE_TABLE} />
          <Card title={HOST_MOD.title}>
            <Stack gap="md">
              <Text>{HOST_MOD.lede}</Text>
              <Text size="sm" c="dimmed">
                Subscribe to one, open a server as above, then load it from Games, Workshop.
              </Text>
              <StepActions actions={HOST_MOD.steps[0]?.actions ?? []} />
            </Stack>
          </Card>
          <LearnMore />
        </Stack>
      </PageLayout.Content>
    </PageLayout>
  );
}

function Chapter({
  title,
  lede,
  steps,
  keys,
  picture,
  side,
}: Readonly<{
  title: string;
  lede?: string;
  steps?: readonly GuideStep[];
  keys?: readonly GuideStep[];
  picture: GuidePicture;
  side: 'start' | 'end';
}>) {
  return (
    <Card title={title} padding="xl">
      <AsymmetricSplitLayout narrowSide={side}>
        <AsymmetricSplitLayout.Wide>
          <Stack gap="lg">
            {lede ? <Text>{lede}</Text> : null}
            {steps ? <StepList steps={steps} /> : null}
            {keys ? <KeyList items={keys} single /> : null}
          </Stack>
        </AsymmetricSplitLayout.Wide>
        <AsymmetricSplitLayout.Narrow>
          <GuideImage picture={picture} />
        </AsymmetricSplitLayout.Narrow>
      </AsymmetricSplitLayout>
    </Card>
  );
}
