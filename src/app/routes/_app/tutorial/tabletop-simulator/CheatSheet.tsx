import { Stack } from '@mantine/core';
import { AsymmetricSplitLayout } from '@ui/layout/AsymmetricSplitLayout';
import { PageLayout } from '@ui/layout/PageLayout';
import { Card } from '@ui/surface/Card';

import { AT_THE_TABLE, CONTROLS, PARTS } from './guide';
import { GuideTitle, LearnMore, StepList } from './guideParts';
import { KeyList } from './KeyList';

/** PROTOTYPE, cheat sheet: no pictures, all steps and keys at once, to keep open beside the game. */
export function CheatSheet() {
  return (
    <PageLayout>
      <PageLayout.Header>
        <GuideTitle lede="Everything at a glance, to keep open beside the game." />
      </PageLayout.Header>
      <PageLayout.Content>
        <Stack gap="xl">
          <AsymmetricSplitLayout>
            <AsymmetricSplitLayout.Wide>
              <Stack gap="lg">
                {PARTS.map((part) => (
                  <Card key={part.id} title={part.title}>
                    <StepList steps={part.steps} />
                  </Card>
                ))}
              </Stack>
            </AsymmetricSplitLayout.Wide>
            <AsymmetricSplitLayout.Narrow>
              <Stack gap="lg">
                <Card title="Keys on any table">
                  <KeyList items={CONTROLS} single />
                </Card>
                <Card title="On the Dune Zone table">
                  <KeyList items={AT_THE_TABLE} single />
                </Card>
              </Stack>
            </AsymmetricSplitLayout.Narrow>
          </AsymmetricSplitLayout>
          <LearnMore />
        </Stack>
      </PageLayout.Content>
    </PageLayout>
  );
}
