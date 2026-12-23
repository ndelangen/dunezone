import clsx from 'clsx';
import type { ComponentPropsWithRef } from 'react';

import styles from './BarButton.module.css';

export type BarButtonProps = Omit<ComponentPropsWithRef<'button'>, 'type'> &
  Readonly<{
    /** `round` is a well holding one glyph or token, `pill` a well holding words, and `token` a token standing in a group's well with no well of its own. */
    shape: 'round' | 'pill' | 'token';
  }>;

/**
 * The one button of the table's bar: the keyboard shortcuts button, the viewer's own token, the Controls button and every chat token are this component.
 *
 * It owns how a bar button rests, answers the pointer and shows that its Panel is open, so no two of them can answer differently.
 * Under the pointer the edge turns to the brand colour and the ink brightens;
 * nothing moves or grows.
 * A `token` has no edge of its own, so the token it holds takes the edge instead, through `--bar-token-ring`.
 * Any further props, a tooltip's handlers and ref among them, reach the button itself.
 */
export function BarButton({ shape, className, children, ...rest }: BarButtonProps) {
  return (
    <button {...rest} type="button" className={clsx(styles.button, className)} data-bar-button={shape}>
      {children}
    </button>
  );
}
