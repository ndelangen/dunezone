import { resolveAsset } from '@shared/media/resolveAsset';
import clsx from 'clsx';
import type { ReactNode } from 'react';

import styles from './PrintedSheet.module.css';

/*
 * The sheet the open source post's figures are printed on: the cards' own parchment, with crop marks in its corners like the print and play sheet on the post's cover.
 * A heading in the board game's title face, a corner note, and a line of reading text sit above whatever is drawn on it.
 */
export function PrintedSheet({
  title,
  corner,
  lead,
  children,
}: Readonly<{ title: string; corner: string; lead: string; children: ReactNode }>) {
  return (
    <div
      className={styles.sheet}
      style={{ backgroundImage: `url(${resolveAsset('/image/background/card.jpg', 'large')})` }}
    >
      {CORNERS.map((corner) => (
        <span key={corner} className={clsx(styles.crop, corner)} aria-hidden />
      ))}
      <div className={styles.head}>
        <span className={styles.title}>{title}</span>
        <span className={styles.corner}>{corner}</span>
      </div>
      <p className={styles.lead}>{lead}</p>
      {children}
    </div>
  );
}

const CORNERS = [styles.topLeft, styles.topRight, styles.bottomLeft, styles.bottomRight];

/*
 * What makes a ruled line look inked: a slow drift, so no line is quite straight, and a fine grain along its edges, where the ink spread into the paper.
 * The filter covers the whole drawing, because a ruled line has no box of its own to measure one against.
 */
export function InkFilter({
  id,
  width,
  height,
  drift,
}: Readonly<{ id: string; width: number; height: number; drift: number }>) {
  return (
    <filter id={id} filterUnits="userSpaceOnUse" x="0" y="0" width={width} height={height}>
      <feTurbulence type="fractalNoise" baseFrequency="0.022" numOctaves="2" seed="11" result="drift" />
      <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="1" seed="4" result="grain" />
      <feDisplacementMap in="SourceGraphic" in2="drift" scale={drift} xChannelSelector="R" yChannelSelector="G" />
      <feDisplacementMap in2="grain" scale="0.75" xChannelSelector="G" yChannelSelector="R" />
    </filter>
  );
}

/** A round wheel as part of a path. */
const wheel = (x: number, y: number, r: number) =>
  `M ${x - r} ${y} a ${r} ${r} 0 1 0 ${r * 2} 0 a ${r} ${r} 0 1 0 ${-r * 2} 0 Z`;

/** A steam engine seen from the side, heading left, 30 wide and standing on the rail at 16, with its cab window cut out; the stack and dome differ from engine to engine. */
const engine = (stack: string, dome: string) =>
  [
    `M 3.4 10.1 V 6.6 Q 3.5 4.5 5.5 4.6 ${stack} ${dome} H 18.5 V 2.3 H 17.6 V 0.9 H 29.7 V 2.3 H 28.7 V 11.7 H 2.7 L 0.3 13.9 V 11.1 Z`,
    'M 21.3 4 H 25.9 V 7.1 H 21.3 Z',
    wheel(7.4, 13.6, 2.3),
    wheel(14.2, 13.6, 2.3),
    wheel(24, 13.1, 2.9),
  ].join(' ');

export const ENGINES = [
  engine('H 6.1 L 5.6 1.5 H 5 V 0.5 H 9.6 V 1.5 H 9 L 8.6 4.6', 'H 11.9 Q 13.4 2.5 15 4.6'),
  engine('H 6.4 L 4.7 1.4 V 0.3 H 10.1 V 1.4 L 8.5 4.6', 'H 13 V 3.2 Q 14.6 2.2 16.1 3.2 V 4.6'),
  engine('H 6 V 1 H 5.3 V 0 H 9.5 V 1 H 8.8 V 4.6', 'H 10.6 Q 11.8 2.9 13 4.6 H 14.4 Q 15.5 3.1 16.6 4.6'),
] as const;
