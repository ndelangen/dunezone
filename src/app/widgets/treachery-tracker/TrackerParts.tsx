import { HoverCard, Stack, Text, Tooltip } from '@mantine/core';
import { AddAction } from '@ui/control/ListLengthActions';
import { SheetPopover, useTouchActionSize, useInSheet, useTouchSurface } from '@ui/surface/TouchSheet';
import { ArrowRightLeft, Trash2, Undo2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { useReducer, useState } from 'react';

import { FactionTokenFace } from '@app/widgets/faction-token/FactionTokenFace';
import type { FactionToken } from '@app/widgets/faction-token/FactionTokenFace';

import { CardGlyph, CardPreview, SheetCard, UnknownGlyph } from './CardArt';
import {
  CARD_GROUPS,
  GROUP_LABEL,
  GROUP_ROWS,
  copyOf,
  chooserCards,
  groupCount,
  groupOf,
  placeOf,
  slotOf,
} from './tracker';
import type { CardCopy, CardGroup, Sighting, Slot, TrackerAction, TrackerState } from './tracker';
import { TrackerButton } from './TrackerButton';
import styles from './TrackerParts.module.css';

/** What every tracker view is handed: the factions in seat order, the tracker, and where its changes go. */
export type TrackerViewProps = Readonly<{
  factions: readonly FactionToken[];
  state: TrackerState;
  onAction: (action: TrackerAction) => void;
}>;

/** A row of faction tokens to pick one from, such as who won the card on bid. */
export function FactionPicker({
  factions,
  size = 28,
  label,
  onPick,
  except,
}: Readonly<{
  factions: readonly FactionToken[];
  size?: number;
  label: (faction: FactionToken) => string;
  onPick: (faction: string) => void;
  except?: string;
}>) {
  const touch = useTouchSurface();
  const inSheet = useInSheet();
  if (touch && inSheet) {
    /* In a phone's sheet each faction is a thumb-high row with its name, since a thumb cannot hover for a tooltip. */
    return (
      <Stack gap={2}>
        {factions
          .filter((faction) => faction.id !== except)
          .map((faction) => (
            <TrackerButton
              look="line"
              key={faction.id}
              className={styles.menuLine}
              data-touch="true"
              aria-label={label(faction)}
              onClick={() => onPick(faction.id)}
            >
              <FactionTokenFace token={faction} size={36} />
              <Text size="md" aria-hidden>
                {faction.name}
              </Text>
            </TrackerButton>
          ))}
      </Stack>
    );
  }
  return (
    <div className={styles.picker}>
      {factions
        .filter((faction) => faction.id !== except)
        .map((faction) => (
          <Tooltip key={faction.id} label={label(faction)} withinPortal>
            <TrackerButton
              look="art"
              className={styles.tokenButton}
              aria-label={label(faction)}
              onClick={() => onPick(faction.id)}
            >
              <FactionTokenFace token={faction} size={size} />
            </TrackerButton>
          </Tooltip>
        ))}
    </div>
  );
}

/*
 * Beside the table the chooser shows the whole deck at once: every group on a two-column grid, small enough to need no scrolling.
 * Held in one hand it is a sheet that scrolls: one group per row, each card large enough for a thumb, its name under it.
 */
const CHOOSER_GLYPH = 28;
const TOUCH_CHOOSER_GLYPH = 48;
/* At most the window's width less a margin, so the chooser never runs off a narrow window. */
export const CHOOSER_WIDTH = 'min(400px, calc(100vw - 32px))';

/** The cards one may still pick for a hand: the cards seen but not placed, newest first, then the rest of the deck by kind. */
export function CardChooser({
  state,
  onPick,
  allowUnknown,
  forBid = false,
}: Readonly<{
  state: TrackerState;
  onPick: (card: string | null) => void;
  allowUnknown: boolean;
  /** Picking the next card up for bid, which may never be a card already on bid. */
  forBid?: boolean;
}>) {
  const { seen, byName } = chooserCards(state, forBid);
  const touch = useTouchSurface();
  const glyph = touch ? TOUCH_CHOOSER_GLYPH : CHOOSER_GLYPH;
  /* A card of the chooser: its glyph, and on a phone its name under it, since a thumb cannot hover for it. */
  const choice = (copy: CardCopy, left = 1) => (
    <CardPreview key={copy.id} card={copy}>
      <TrackerButton
        look="art"
        className={styles.glyphButton}
        aria-label={copy.def.name}
        onClick={() => onPick(copy.id)}
      >
        <span className={styles.glyphFace}>
          <CardGlyph card={copy} size={glyph} />
          {left > 1 && <span className={styles.badge}>{left}</span>}
        </span>
        {touch ? (
          <span className={styles.glyphName} aria-hidden>
            {copy.def.name}
          </span>
        ) : null}
      </TrackerButton>
    </CardPreview>
  );
  return (
    <Stack gap={touch ? 'md' : 'xs'} className={styles.chooser} data-touch={touch ? 'true' : 'false'}>
      {allowUnknown && (
        <TrackerButton look="line" className={styles.chooserUnknown} onClick={() => onPick(null)}>
          <UnknownGlyph size={touch ? 36 : 22} />
          <Text size="sm">An unknown card</Text>
        </TrackerButton>
      )}
      {seen.length > 0 && (
        <div>
          <Text size="xs" className={styles.caption}>
            Seen, not placed
          </Text>
          <div className={styles.glyphRow}>{seen.map((copy) => choice(copy))}</div>
        </div>
      )}
      {GROUP_ROWS.map((row) => {
        const groups = row
          .map((group) => ({
            group,
            cards: byName.filter(({ copy }) => groupOf(copy.def) === group),
          }))
          .filter(({ cards }) => cards.length > 0);
        if (groups.length === 0) {
          return null;
        }
        return (
          <div key={row.join()} className={styles.groupRow} data-row={row[0]}>
            {groups.map(({ group, cards }) => (
              <div key={group}>
                <Text size="xs" className={styles.caption}>
                  {GROUP_LABEL[group]}
                </Text>
                <div className={styles.glyphRow}>{cards.map(({ copy, left }) => choice(copy, left))}</div>
              </div>
            ))}
          </div>
        );
      })}
    </Stack>
  );
}

/** The plus at the foot of a hand: add an unknown card, a card seen at auction, or any card left in the deck. */
export function AddCard({
  faction,
  state,
  onAction,
}: Readonly<{
  faction: FactionToken;
  state: TrackerState;
  onAction: (action: TrackerAction) => void;
}>) {
  const [open, setOpen] = useState(false);
  const size = useTouchActionSize();
  return (
    <SheetPopover opened={open} onChange={setOpen} position="bottom" withinPortal shadow="md" width={CHOOSER_WIDTH}>
      <SheetPopover.Target>
        <AddAction label={`Add a card to ${faction.name}`} size={size} onClick={() => setOpen((was) => !was)} />
      </SheetPopover.Target>
      <SheetPopover.Dropdown label={`Add a card to ${faction.name}`} className={styles.dropdown}>
        <CardChooser
          state={state}
          allowUnknown
          onPick={(card) => {
            onAction({ kind: 'add', faction: faction.id, card });
            setOpen(false);
          }}
        />
      </SheetPopover.Dropdown>
    </SheetPopover>
  );
}

type SlotMode = 'menu' | 'give' | 'identify' | 'discard';

/* A hand card's popover: closed, or open at one step. Every event names the whole next state, so closing always returns it to the menu. */
type SlotPopover = Readonly<{ open: boolean; mode: SlotMode }>;
type SlotEvent = Readonly<{ type: 'open' } | { type: 'close' } | { type: 'step'; mode: SlotMode }>;
const SLOT_CLOSED: SlotPopover = { open: false, mode: 'menu' };

function slotPopover(_state: SlotPopover, event: SlotEvent): SlotPopover {
  if (event.type === 'open') {
    return { open: true, mode: 'menu' };
  }
  return event.type === 'close' ? SLOT_CLOSED : { open: true, mode: event.mode };
}

type SlotStepProps = Readonly<{
  faction: string;
  slot: Slot;
  card: CardCopy | null;
  factions: readonly FactionToken[];
  state: TrackerState;
  /** Sends the action and closes the popover. */
  act: (action: TrackerAction) => void;
  setMode: (mode: SlotMode) => void;
}>;

/* The first step: what happened to the card. */
function SlotMenu({ faction, slot, card, act, setMode }: SlotStepProps) {
  return (
    <Stack gap={2}>
      {!card && (
        <MenuLine icon={<UnknownGlyph size={16} />} onClick={() => setMode('identify')}>
          It's this card…
        </MenuLine>
      )}
      <MenuLine icon={<ArrowRightLeft size={14} />} onClick={() => setMode('give')}>
        Given to…
      </MenuLine>
      {/* A discarded card lands face up, so an unknown one is named as it goes. */}
      <MenuLine
        icon={<Trash2 size={14} />}
        onClick={() => (card ? act({ kind: 'discard', faction, slot: slot.id }) : setMode('discard'))}
      >
        {card ? 'Discarded' : 'Discarded as…'}
      </MenuLine>
      <MenuLine icon={<Undo2 size={14} />} onClick={() => act({ kind: 'undo', faction, slot: slot.id })}>
        Take back (a mistake)
      </MenuLine>
    </Stack>
  );
}

/* The step a menu line opened: the faction it went to, or the card it turned out to be, discarded or not. */
function SlotStep(props: SlotStepProps & Readonly<{ mode: SlotMode; close: () => void }>) {
  const { mode, faction, slot, factions, state, act, close } = props;
  if (mode === 'menu') {
    return <SlotMenu {...props} />;
  }
  if (mode === 'give') {
    return (
      <Stack gap={6}>
        <Text size="xs" className={styles.caption}>
          Given to
        </Text>
        <FactionPicker
          factions={factions}
          except={faction}
          size={26}
          label={(to) => `Given to ${to.name}`}
          onPick={(to) => act({ kind: 'give', faction, slot: slot.id, to })}
        />
      </Stack>
    );
  }
  return (
    <CardChooser
      state={state}
      allowUnknown={false}
      onPick={(picked) => {
        if (!picked) {
          close();
          return;
        }
        act({ kind: 'identify', faction, slot: slot.id, card: picked });
        if (mode === 'discard') {
          act({ kind: 'discard', faction, slot: slot.id });
        }
      }}
    />
  );
}

/** One card in a hand, and what can happen to it: name it, pass it on, discard it, or take it back. */
export function SlotChip({
  faction,
  slot,
  factions,
  state,
  onAction,
  children,
}: Readonly<{
  faction: string;
  slot: Slot;
  factions: readonly FactionToken[];
  state: TrackerState;
  onAction: (action: TrackerAction) => void;
  children: ReactNode;
}>) {
  const [{ open, mode }, send] = useReducer(slotPopover, SLOT_CLOSED);
  const card = slot.card ? copyOf(state, slot.card) : null;
  const close = () => send({ type: 'close' });
  const setMode = (next: SlotMode) => send({ type: 'step', mode: next });
  const act = (action: TrackerAction) => {
    onAction(action);
    close();
  };
  return (
    <SheetPopover
      opened={open}
      onChange={(next) => send({ type: next ? 'open' : 'close' })}
      position="bottom"
      withinPortal
      shadow="md"
      width={mode === 'identify' || mode === 'discard' ? CHOOSER_WIDTH : 'target'}
    >
      <SheetPopover.Target>
        <span>
          <CardPreview card={card}>
            <TrackerButton
              look="art"
              className={styles.slotButton}
              aria-label={card ? card.def.name : 'Unknown card'}
              onClick={() => send({ type: open ? 'close' : 'open' })}
            >
              {children}
            </TrackerButton>
          </CardPreview>
        </span>
      </SheetPopover.Target>
      <SheetPopover.Dropdown label={card ? card.def.name : 'Unknown card'} className={styles.dropdown} miw={200}>
        <SheetCard card={card} />
        <SlotStep
          mode={mode}
          faction={faction}
          slot={slot}
          card={card}
          factions={factions}
          state={state}
          act={act}
          setMode={setMode}
          close={close}
        />
      </SheetPopover.Dropdown>
    </SheetPopover>
  );
}

export function MenuLine({
  icon,
  onClick,
  children,
}: Readonly<{ icon: ReactNode; onClick: () => void; children: ReactNode }>) {
  const touch = useTouchSurface();
  return (
    <TrackerButton look="line" className={styles.menuLine} data-touch={touch ? 'true' : 'false'} onClick={onClick}>
      <span className={styles.menuIcon}>{icon}</span>
      <Text size={touch ? 'md' : 'sm'}>{children}</Text>
    </TrackerButton>
  );
}

/** The deck's makeup by kind, as one thin bar: what an unknown card, or the next draw, could be. Each slice lists its cards on hover, or on a tap on a phone. */
export function KindBar({ copies, height }: Readonly<{ copies: readonly CardCopy[]; height?: number }>) {
  const total = copies.length || 1;
  const touch = useTouchSurface();
  /* Held in one hand, the bar is tall enough for a thumb to tap a slice. */
  const barHeight = height ?? (touch ? 24 : 10);
  return (
    <div className={styles.kindBar} style={{ height: barHeight }} aria-label={kindSummary(copies)}>
      {CARD_GROUPS.map((group) => {
        const count = copies.filter((copy) => groupOf(copy.def) === group).length;
        if (count === 0) {
          return null;
        }
        const slice = (onClick?: () => void) => (
          <button
            type="button"
            data-kind={group.split('-')[0]}
            data-group={group}
            className={styles.kindSlice}
            style={{ flexGrow: count / total }}
            aria-label={`${groupCount(group, count)} left`}
            onClick={onClick}
          />
        );
        return touch ? (
          <KindSliceSheet key={group} label={`${groupCount(group, count)} left`} slice={slice}>
            <GroupList group={group} copies={copies} />
          </KindSliceSheet>
        ) : (
          <HoverCard key={group} openDelay={80} closeDelay={60} position="top" withinPortal shadow="md" withArrow>
            <HoverCard.Target>{slice()}</HoverCard.Target>
            <HoverCard.Dropdown className={styles.dropdown}>
              <GroupList group={group} copies={copies} />
            </HoverCard.Dropdown>
          </HoverCard>
        );
      })}
    </div>
  );
}

/* A slice of the deck bar on a phone: a tap lists its cards in a sheet. */
function KindSliceSheet({
  label,
  slice,
  children,
}: Readonly<{ label: string; slice: (onClick: () => void) => ReactNode; children: ReactNode }>) {
  const [open, setOpen] = useState(false);
  return (
    <SheetPopover opened={open} onChange={setOpen}>
      <SheetPopover.Target>{slice(() => setOpen((was) => !was))}</SheetPopover.Target>
      <SheetPopover.Dropdown label={label}>{children}</SheetPopover.Dropdown>
    </SheetPopover>
  );
}

/** Exactly which cards of a group are left, one line per card with how many copies. */
export function GroupList({
  group,
  copies,
  suffix = 'left',
  onPick,
}: Readonly<{
  group: CardGroup;
  copies: readonly CardCopy[];
  suffix?: string;
  /** Makes each line a button that picks one copy of that card. */
  onPick?: (copy: CardCopy) => void;
}>) {
  const byName = new Map<string, { copy: CardCopy; left: number }>();
  for (const copy of copies.filter((entry) => groupOf(entry.def) === group)) {
    const entry = byName.get(copy.def.key);
    if (entry) {
      entry.left += 1;
    } else {
      byName.set(copy.def.key, { copy, left: 1 });
    }
  }
  const lines = [...byName.values()];
  /* A card a thumb picks from a phone's sheet gets a thumb-high row. */
  const touch = useTouchSurface();
  return (
    <Stack gap={4}>
      <Text size="xs" className={styles.caption}>
        {groupCount(
          group,
          lines.reduce((sum, line) => sum + line.left, 0)
        )}{' '}
        {suffix}
      </Text>
      <div className={styles.kindList}>
        {lines.map(({ copy, left }) => {
          const line = (
            <>
              <CardGlyph card={copy} size={22} />
              <Text size="sm">{copy.def.name}</Text>
              {left > 1 && <span className={styles.kindLeft}>×{left}</span>}
            </>
          );
          return onPick ? (
            <TrackerButton
              look="line"
              key={copy.def.key}
              className={`${styles.kindLine} ${styles.menuLine}`}
              data-touch={touch ? 'true' : 'false'}
              onClick={() => onPick(copy)}
            >
              {line}
            </TrackerButton>
          ) : (
            <span key={copy.def.key} className={styles.kindLine}>
              {line}
            </span>
          );
        })}
      </div>
    </Stack>
  );
}

export function kindSummary(copies: readonly CardCopy[]): string {
  return CARD_GROUPS.map((group) => [group, copies.filter((copy) => groupOf(copy.def) === group).length] as const)
    .filter(([, count]) => count > 0)
    .map(([group, count]) => groupCount(group, count))
    .join(', ');
}

/** Where a card on bid went, as a small token on its glyph; nothing while it waits for a winner. */
export function holderOf(
  state: TrackerState,
  factions: readonly FactionToken[],
  sighting: Sighting
): FactionToken | 'discard' | null {
  const won = slotOf(state, sighting.slot);
  if (won) {
    return factions.find((faction) => faction.id === won.faction) ?? null;
  }
  if (!sighting.card) {
    return null;
  }
  const place = placeOf(state, sighting.card);
  if (place.at === 'hand') {
    return factions.find((faction) => faction.id === place.faction) ?? null;
  }
  if (place.at === 'discard') {
    return 'discard';
  }
  return null;
}
