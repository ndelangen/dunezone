import { Anchor } from '@mantine/core';
import { Link } from '@tanstack/react-router';
import { Bullets } from '@ui/list/Bullets';
import { Card } from '@ui/surface/Card';
import { BookOpen, GraduationCap, Play, Video } from 'lucide-react';

import { DISCORD_MOD_GUIDE } from './guide';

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
