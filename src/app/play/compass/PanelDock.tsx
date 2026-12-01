import { Divider } from '@mantine/core';
import { IconAction } from '@ui/control/IconAction';
import { Fragment } from 'react';
import type { ReactNode } from 'react';

import styles from './PanelDock.module.css';

/*
 * The Panel dock: a floating pill by the table's right edge with one icon for every Panel the viewer can open right now (#3050),
 * so nobody has to know the compass or its letters to find out what the table offers.
 * Its icons stand grouped by kind with a divider between kinds, and an icon counts what waits behind it.
 * It shows what it is handed and reports the icon pressed; the controls decide what toggling a Panel means.
 */

/** The kinds the dock's icons are grouped by, in the order they stand. */
export const DOCK_GROUPS = ['yours', 'table', 'players', 'history'] as const;
export type DockGroup = (typeof DOCK_GROUPS)[number];

/** One icon of the dock: a Panel the viewer can open now. */
export type PanelDockItem = Readonly<{
  key: string;
  /** The Panel's name. */
  label: string;
  group: DockGroup;
  icon: ReactNode;
  /** The key that opens the Panel with the compass shut, where it has one. */
  shortcut?: string;
  /** A count worth a glance, such as the pieces of the hand that changed or the seat requests waiting. */
  badge?: number;
  /** What the count is of, for the hover text: "2 seat requests". */
  note?: string;
  /** Whether the Panel is open, in the centre or pinned. */
  open: boolean;
}>;

export type PanelDockProps = Readonly<{
  items: readonly PanelDockItem[];
  /** A board gesture holds the table, and the dock stops taking input. */
  inert?: boolean;
  /** Hears the Panel whose icon was pressed. */
  onToggle: (key: string) => void;
}>;

/** What an icon says on hover: the Panel's name, the key that opens it where there is one, and what its count is of. */
export function dockTip(item: Pick<PanelDockItem, 'label' | 'shortcut' | 'note'>) {
  const name = item.shortcut ? `${item.label} (${item.shortcut})` : item.label;
  return item.note ? `${name}: ${item.note}` : name;
}

export function PanelDock({ items, inert = false, onToggle }: PanelDockProps) {
  if (items.length === 0) {
    return null;
  }
  return (
    <nav className={styles.dock} aria-label="Panels" inert={inert} data-hides-cursor>
      {/* The pill is the chrome over the table: the dock's own box runs the height it may take, and is empty around the pill. */}
      <div className={styles.pill} data-panel-dock>
        {items.map((item, index) => (
          <Fragment key={item.key}>
            {index > 0 && items[index - 1]!.group !== item.group && <Divider className={styles.divider} />}
            <DockIcon item={item} onToggle={onToggle} />
          </Fragment>
        ))}
      </div>
    </nav>
  );
}

function DockIcon({ item, onToggle }: Readonly<{ item: PanelDockItem; onToggle: (key: string) => void }>) {
  /* A name of its own, apart from the chat bar's tokens and the Panels' own buttons, which carry the bare names. */
  const name = `Show ${item.label}`;
  const count = item.badge ?? 0;
  return (
    <span className={styles.item}>
      <IconAction
        label={count > 0 ? `${name}, ${count}` : name}
        tooltip={dockTip(item)}
        tooltipPosition="left"
        intent="neutral"
        /* No tile, at rest, hovered or open: an open Panel only shifts its glyph's colour (Norbert, #3051). */
        emphasis="silent"
        size="lg"
        aria-pressed={item.open}
        icon={
          <span className={styles.glyph} data-open={item.open || undefined}>
            {item.icon}
          </span>
        }
        onClick={() => onToggle(item.key)}
      />
      {count > 0 && (
        <span className={styles.badge} aria-hidden>
          {count > 99 ? '99+' : count}
        </span>
      )}
    </span>
  );
}
