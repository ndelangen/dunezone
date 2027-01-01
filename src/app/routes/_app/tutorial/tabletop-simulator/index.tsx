import { Divider, Stack } from '@mantine/core';
import { createFileRoute } from '@tanstack/react-router';
import { PageTitle } from '@ui/block/PageTitle';
import { Section } from '@ui/block/Section';
import { Breadcrumb } from '@ui/content/Breadcrumb';
import { AsymmetricSplitLayout } from '@ui/layout/AsymmetricSplitLayout';
import { PageLayout } from '@ui/layout/PageLayout';
import { Bullets } from '@ui/list/Bullets';
import { Card } from '@ui/surface/Card';
import { GraduationCap } from 'lucide-react';

import { publicPageHead } from '@app/routes/publicPage';

import { CONNECT, GET, PICTURES, TUTORIAL } from './guide';
import { GuideImage, StepList } from './guideParts';
import { HostTabs } from './HostTabs';
import { KeyList } from './KeyList';
import { LearnMore } from './LearnMore';
import { Showcase } from './Showcase';

/*
 * How to play Dune in Tabletop Simulator, for someone who has never opened it.
 * One path in the order a new player needs it: buy it, learn the controls, join a game, our own table, and hosting last (Norbert, 2027-01-01).
 */
export const Route = createFileRoute('/_app/tutorial/tabletop-simulator/')({
  ssr: true,
  /* The guide's words resolve pictures through the media map, which stays out of the eager route tree. */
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
