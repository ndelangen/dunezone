import { Text, ThemeIcon } from '@mantine/core';
import { Section } from '@ui/block/Section';
import { StatusBadge } from '@ui/content/StatusBadge';
import { AsymmetricSplitLayout } from '@ui/layout/AsymmetricSplitLayout';
import { Bullets } from '@ui/list/Bullets';
import { Card } from '@ui/surface/Card';
import { Dices, Gavel, Layers, LogIn, Swords, Video } from 'lucide-react';

import styles from './Showcase.module.css';

/**
 * Our own table.
 * Its showcase video is not recorded yet, so an empty frame holds the place and says so (Norbert, 2027-01-01: make it obvious the video is a placeholder).
 */
export function Showcase() {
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
