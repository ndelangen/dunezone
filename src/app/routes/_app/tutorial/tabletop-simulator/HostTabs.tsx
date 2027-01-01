import { Stack, Text } from '@mantine/core';
import { Section } from '@ui/block/Section';
import { AsymmetricSplitLayout } from '@ui/layout/AsymmetricSplitLayout';
import { ConnectedTabs } from '@ui/surface/ConnectedTabs';
import { Gamepad2, Wrench } from 'lucide-react';
import { useState } from 'react';

import { HOSTING } from './guide';
import type { GuidePart } from './guide';
import { GuideImage, StepList } from './guideParts';

const ICON = { host: <Gamepad2 />, 'host-mod': <Wrench /> } as const;

/** Hosting our table or another Dune mod, one tab each. */
export function HostTabs() {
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
