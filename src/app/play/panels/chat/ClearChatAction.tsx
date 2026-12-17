import { HoldAction } from '@ui/control/HoldAction';
import { Eraser } from 'lucide-react';

import styles from './ClearChatAction.module.css';

/**
 * The eraser in a chat panel's title bar, beside unpin, held like any action that loses something (#2674).
 * The table's chat clears for the viewer only;
 * a private chat is erased for both players, so its hover text says so.
 */
export function ClearChatAction({ onClear, forBoth = false }: Readonly<{ onClear: () => void; forBoth?: boolean }>) {
  return (
    <HoldAction
      label="Clear chat"
      verb="clear"
      hint={forBoth ? 'Hold to erase this chat for both of you' : undefined}
      /* The size of the title bar's own buttons (CompassControls.module.css .iconButton), so it lines up with unpin. */
      size="1.9rem"
      className={styles.eraser}
      pending={false}
      onConfirm={onClear}
      icon={<Eraser size={16} aria-hidden />}
    />
  );
}
