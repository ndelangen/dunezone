import { KeyedText } from '@ui/content/Kbd';
import { Bullets } from '@ui/list/Bullets';
import { Hash, Menu, Repeat2, RotateCw, Search, Video } from 'lucide-react';

/** The keys and gestures that work on every table in Tabletop Simulator, in columns where there is room. */
const CONTROLS = [
  { icon: <Repeat2 size={18} />, title: 'Flip a piece', body: 'Point at it and press {F}.' },
  { icon: <RotateCw size={18} />, title: 'Turn a piece', body: 'Press {Q} or {E}.' },
  { icon: <Search size={18} />, title: 'Look closer', body: 'Hold {Alt} over a card.' },
  { icon: <Hash size={18} />, title: 'Take some of a stack', body: 'Point at it and type a number.' },
  { icon: <Menu size={18} />, title: 'See what a piece can do', body: 'Right-click it.' },
  {
    icon: <Video size={18} />,
    title: 'Move the camera',
    body: 'Drag with the right mouse button, and scroll to zoom. {Space} resets it.',
  },
];

export function KeyList() {
  return (
    <Bullets columns={{ base: 1, sm: 2, lg: 3 }}>
      {CONTROLS.map((control) => (
        <Bullets.Item
          key={control.title}
          icon={control.icon}
          title={control.title}
          detail={<KeyedText>{control.body}</KeyedText>}
        />
      ))}
    </Bullets>
  );
}
