import { KeyedText } from '@ui/content/Kbd';
import { Bullets } from '@ui/list/Bullets';
import {
  Hand,
  Hash,
  Menu,
  RotateCw,
  Search,
  Repeat2,
  Video,
  Coins,
  Eye,
  Gavel,
  BookOpen,
  Swords,
  ArrowRight,
} from 'lucide-react';
import type { ReactNode } from 'react';

import type { GuideStep } from './guide';

const ICONS: Record<string, ReactNode> = {
  'Flip a piece': <Repeat2 size={18} />,
  'Turn a piece': <RotateCw size={18} />,
  'Look closer': <Search size={18} />,
  'Take some of a stack': <Hash size={18} />,
  'See what a piece can do': <Menu size={18} />,
  'Move the camera': <Video size={18} />,
  'Next phase': <ArrowRight size={18} />,
  'Keep a secret': <Eye size={18} />,
  'Pay a player': <Coins size={18} />,
  Bid: <Gavel size={18} />,
  Fight: <Swords size={18} />,
  'Read the full guide': <BookOpen size={18} />,
};

/** PROTOTYPE: short lines about what a key or a gesture does, in columns where there is room. */
export function KeyList({ items, single = false }: Readonly<{ items: readonly GuideStep[]; single?: boolean }>) {
  return (
    <Bullets columns={single ? 1 : { base: 1, sm: 2, lg: 3 }}>
      {items.map((item) => (
        <Bullets.Item
          key={item.title}
          icon={ICONS[item.title] ?? <Hand size={18} />}
          title={item.title}
          detail={<KeyedText>{item.body}</KeyedText>}
        />
      ))}
    </Bullets>
  );
}
