import { Divider, Stack, Text } from '@mantine/core';
import { Section } from '@ui/block/Section';
import { StatusBadge } from '@ui/content/StatusBadge';
import { IconAction } from '@ui/control/IconAction';
import { SelectableRow } from '@ui/control/SelectableRow';
import { AsymmetricSplitLayout } from '@ui/layout/AsymmetricSplitLayout';
import { PageLayout } from '@ui/layout/PageLayout';
import { Bullets } from '@ui/list/Bullets';
import { Card } from '@ui/surface/Card';
import { GraduationCap, Play } from 'lucide-react';
import { useState } from 'react';

import styles from './FirstGame.module.css';
import { CONNECT, CONTROLS, GET, HOST, HOST_MOD, PICTURES, TUTORIAL } from './guide';
import type { GuidePicture } from './guide';
import { GuideImage, GuideTitle, LearnMore, StepList } from './guideParts';
import { GuideTabs } from './JoinOrHost';
import { KeyList } from './KeyList';

/* A suggested running order: no video exists yet, so there are no times to show. */
const SCENES: readonly { title: string; picture: GuidePicture }[] = [
  { title: 'A look at the table', picture: PICTURES.battle },
  { title: 'Load it and invite players', picture: PICTURES.rulesets },
  { title: 'Draft your factions', picture: PICTURES.draft },
  { title: 'Cards, traitors and your shield', picture: PICTURES.table },
  { title: 'Fight a battle', picture: PICTURES.battle },
];

/** PROTOTYPE, first game: one path in the order a new player needs it, our table with its video after joining, and hosting last. */
export function FirstGame() {
  return (
    <PageLayout>
      <PageLayout.Header size="hero">
        <GuideTitle lede="Never used Tabletop Simulator? Start at the top, and you will be at a table by the third step." />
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
              <KeyList items={CONTROLS} />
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
            <GuideTabs opened="host" parts={[HOST, HOST_MOD]} />
          </Section>
          <LearnMore />
        </Stack>
      </PageLayout.Content>
    </PageLayout>
  );
}

/* Our own table: the showcase video, with its scenes beside it. */
function Showcase() {
  const [scene, setScene] = useState(0);
  const picture = SCENES[scene]?.picture ?? PICTURES.battle;
  return (
    <Card title="4. Play on the Dune Zone table">
      <AsymmetricSplitLayout>
        <AsymmetricSplitLayout.Wide>
          <div className={styles.screen}>
            <img src={picture.src} alt={picture.alt} />
            <span className={styles.mark}>
              <StatusBadge tone="pending">Placeholder video</StatusBadge>
            </span>
            <div className={styles.play}>
              <IconAction
                label="Play the showcase video"
                icon={<Play size={28} />}
                size="xl"
                emphasis="strong"
                disabledReason="The video is not recorded yet"
              />
            </div>
          </div>
        </AsymmetricSplitLayout.Wide>
        <AsymmetricSplitLayout.Narrow>
          <Section title="In this video">
            <Stack gap="xs">
              {SCENES.map((entry, index) => (
                <SelectableRow key={entry.title} selected={index === scene} onSelect={() => setScene(index)}>
                  <Text component="span" size="sm" fw={600}>
                    {entry.title}
                  </Text>
                </SelectableRow>
              ))}
            </Stack>
          </Section>
        </AsymmetricSplitLayout.Narrow>
      </AsymmetricSplitLayout>
    </Card>
  );
}
