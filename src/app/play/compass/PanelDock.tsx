import { Divider } from '@mantine/core';
import { IconAction } from '@ui/control/IconAction';
import { LabeledAction } from '@ui/control/LabeledAction';
import { PanelRightOpen } from 'lucide-react';
import { createContext, Fragment } from 'react';
import type { ReactNode } from 'react';

import { useMotionAllowed } from '@app/styles/motion';

import styles from './PanelDock.module.css';

/*
 * The Panel dock: one icon on the table's right edge for every Panel the viewer can open right now (#3050),
 * so nobody has to know the compass or its letters to find out what the table offers.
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
  /** A count worth a glance, such as unread messages or the pieces in hand; the look that counts shows it. */
  badge?: number;
  /** Whether the Panel is open, in the centre or pinned. */
  open: boolean;
}>;

/*
 * The six looks the product owner chooses between (#3050).
 * Once one is chosen, the others, this prop and the context below go.
 */
export const PANEL_DOCK_LOOKS = ['rail', 'pill', 'grouped', 'labels', 'badges', 'tab'] as const;
export type PanelDockLook = (typeof PANEL_DOCK_LOOKS)[number];

export const DEFAULT_PANEL_DOCK_LOOK: PanelDockLook = 'grouped';

/** The look the table's dock wears; a story sets it to show another, and the table itself never does. */
export const PanelDockLookContext = createContext<PanelDockLook>(DEFAULT_PANEL_DOCK_LOOK);

export type PanelDockProps = Readonly<{
  items: readonly PanelDockItem[];
  look?: PanelDockLook;
  /** A board gesture holds the table, and the dock stops taking input. */
  inert?: boolean;
  /** Hears the Panel whose icon was pressed. */
  onToggle: (key: string) => void;
}>;

/** What an icon says on hover: the Panel's name, and the key that opens it where there is one. */
export function dockTip(item: Pick<PanelDockItem, 'label' | 'shortcut'>) {
  return item.shortcut ? `${item.label} (${item.shortcut})` : item.label;
}

export function PanelDock({ items, look = DEFAULT_PANEL_DOCK_LOOK, inert = false, onToggle }: PanelDockProps) {
  const motion = useMotionAllowed();
  if (items.length === 0) {
    return null;
  }
  const divided = look === 'grouped';
  const tab = look === 'tab';
  return (
    <nav
      className={styles.dock}
      aria-label="Panels"
      inert={inert}
      data-look={look}
      data-animated={motion}
      data-hides-cursor
      /* The tab marks its own handle as the chrome over the table, since the rail behind it shows only on hover. */
      data-panel-dock={tab ? undefined : ''}
    >
      {tab && (
        <span className={styles.handle} data-panel-dock aria-hidden>
          <PanelRightOpen size={14} />
        </span>
      )}
      <div className={styles.rail}>
        {items.map((item, index) => (
          <Fragment key={item.key}>
            {divided && index > 0 && items[index - 1]!.group !== item.group && <Divider className={styles.divider} />}
            <DockIcon item={item} look={look} onToggle={onToggle} />
          </Fragment>
        ))}
      </div>
    </nav>
  );
}

function DockIcon({
  item,
  look,
  onToggle,
}: Readonly<{ item: PanelDockItem; look: PanelDockLook; onToggle: (key: string) => void }>) {
  const onClick = () => onToggle(item.key);
  /* A name of its own, apart from the chat bar's tokens and the Panels' own buttons, which carry the bare names. */
  const name = `Show ${item.label}`;
  if (look === 'labels') {
    return (
      <LabeledAction
        className={styles.worded}
        accessibleName={name}
        icon={item.icon}
        size="compact-sm"
        justify="flex-start"
        pressed={item.open}
        onClick={onClick}
      >
        {dockTip(item)}
      </LabeledAction>
    );
  }
  const count = look === 'badges' && item.badge ? item.badge : 0;
  return (
    <span className={styles.item}>
      <IconAction
        label={count > 0 ? `${name}, ${count}` : name}
        tooltip={dockTip(item)}
        tooltipPosition="left"
        intent="neutral"
        emphasis="quiet"
        size={look === 'badges' ? 'md' : 'lg'}
        pressed={item.open}
        icon={item.icon}
        onClick={onClick}
      />
      {count > 0 && (
        <span className={styles.badge} aria-hidden>
          {count > 99 ? '99+' : count}
        </span>
      )}
    </span>
  );
}
