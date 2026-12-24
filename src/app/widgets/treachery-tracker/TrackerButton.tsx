import clsx from 'clsx';
import type { ComponentPropsWithRef } from 'react';

import styles from './TrackerButton.module.css';

export type TrackerButtonProps = Omit<ComponentPropsWithRef<'button'>, 'type'> &
  Readonly<{
    /**
     * What the button shows, which decides how it answers the pointer.
     * `art` is a token or a card glyph, which takes a ring because a tint would hide behind its picture.
     * `line` is words, a count or an empty slot, which takes the hover tint.
     */
    look: 'art' | 'line';
  }>;

/**
 * Every button the treachery tracker draws for itself.
 * How a tracker button answers the pointer and the keyboard is decided here once;
 * the callers place it and say what is inside.
 */
export function TrackerButton({ look, className, children, ...rest }: TrackerButtonProps) {
  return (
    <button {...rest} type="button" className={clsx(styles.button, className)} data-tracker-button={look}>
      {children}
    </button>
  );
}
