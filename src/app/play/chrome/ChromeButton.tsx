import clsx from 'clsx';
import type { ComponentPropsWithRef } from 'react';

import styles from './ChromeButton.module.css';

export type ChromeButtonProps = Omit<ComponentPropsWithRef<'button'>, 'type'> &
  Readonly<{
    /**
     * `round` is a well holding one glyph or token, `pill` a well holding words, and `token` a token that is itself the button, with no well of its own.
     */
    shape: 'round' | 'pill' | 'token';
    /**
     * Whether the thing it opens is open, for a button that shows or hides something.
     * It sets `aria-pressed` and the open look together;
     * leave it out for a button that only acts.
     */
    open?: boolean;
  }>;

/**
 * The button of Play's own chrome over the table: the bar's buttons, a faction's token wherever it takes a press, the bidder's buttons, an open seat.
 *
 * It owns how such a button rests, answers the pointer, shows that it is open and takes the keyboard's focus, so no two of them can answer differently.
 * Under the pointer a well's edge turns to the brand colour and its ink brightens, and a token takes a soft brand ring;
 * nothing moves or grows.
 * Open, a well wears a full sand edge and a token a sand ring, more than the pointer gives.
 * A place may hand it a class for where it stands and how large it is, and may recolour the well through `--glass`, `--edge` and `--shadow`;
 * it may not restyle a state.
 * A glyph that acts without a well (pin, close, the Panel dock's icons) is the kit's `IconAction` instead.
 * Any further props, a tooltip's handlers and ref among them, reach the button itself.
 */
export function ChromeButton({ shape, open, className, children, ...rest }: ChromeButtonProps) {
  return (
    <button
      aria-pressed={open}
      {...rest}
      type="button"
      className={clsx(styles.button, className)}
      data-chrome-button={shape}
      data-open={open || undefined}
    >
      {children}
    </button>
  );
}
