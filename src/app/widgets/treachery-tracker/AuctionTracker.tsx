import { Text, TextInput } from '@mantine/core';
import { IconAction } from '@ui/control/IconAction';
import { SheetPopover, useTouchActionSize, useTouchSurface } from '@ui/surface/TouchSheet';
import { ArrowDownToLine, ChevronLeft, ChevronRight, CircleHelp, Eye, Layers, NotebookPen, X } from 'lucide-react';
import { useRef, useState } from 'react';
import type { RefObject } from 'react';

import { FactionTokenFace } from '@app/widgets/faction-token/FactionTokenFace';
import type { FactionToken } from '@app/widgets/faction-token/FactionTokenFace';

import styles from './AuctionTracker.module.css';
import { CardGlyph, CardImage, CardPreview, SheetCard, UnknownGlyph, faceAt } from './CardArt';
import { DeckFooter } from './DeckFooter';
import { awaitingWinner, copyOf, currentTurn, drawPile, onBid as cardOnBid, sightingCard } from './tracker';
import type { CardCopy, Sighting, TrackerAction } from './tracker';
import { TrackerButton } from './TrackerButton';
import { AddCard, CHOOSER_WIDTH, CardChooser, FactionPicker, SlotChip, holderOf } from './TrackerParts';
import type { TrackerViewProps } from './TrackerParts';

/* One size for every card and token in the hands, so the rows line up on a single grid. */
const GLYPH = 36;

/**
 * Option C, Auction first: the card on bid, whole, beside the tokens that record who won it.
 * Below it the cards of one turn's auction, then a row per faction: its token, the cards Atreides knows it holds, and a note.
 * Sections are split by rules, not boxed, so the window is the only panel.
 */
export function AuctionTracker({
  factions,
  state,
  onAction,
  tableTurn,
  sections = TRACKER_SECTIONS,
}: TrackerViewProps &
  Readonly<{
    tableTurn?: number;
    /** The parts to draw, all of them by default; a phone can show them one tab at a time. */
    sections?: readonly TrackerSection[];
  }>) {
  return (
    /* What a player knows of other hands stays out of error replays: Replay draws a blocked box in its place. */
    <div className={styles.tracker} data-sentry-block>
      {sections.includes('bid') ? (
        <OnBid factions={factions} state={state} onAction={onAction} tableTurn={tableTurn} />
      ) : null}
      {sections.includes('auctions') ? <Auctions factions={factions} state={state} onAction={onAction} /> : null}
      {sections.includes('hands') ? (
        <section className={styles.hands} aria-label="Hands">
          {factions.map((faction) => (
            <HandRow key={faction.id} faction={faction} factions={factions} state={state} onAction={onAction} />
          ))}
        </section>
      ) : null}
      {sections.includes('deck') ? <DeckFooter factions={factions} state={state} onAction={onAction} /> : null}
    </div>
  );
}

/** The tracker's parts, top to bottom: the card on bid, one turn's auction, the hands, and the deck. */
export type TrackerSection = 'bid' | 'auctions' | 'hands' | 'deck';
const TRACKER_SECTIONS: readonly TrackerSection[] = ['bid', 'auctions', 'hands', 'deck'];

function OnBid({ factions, state, onAction, tableTurn }: TrackerViewProps & Readonly<{ tableTurn?: number }>) {
  const onBid = cardOnBid(state);
  const card = onBid?.card ? copyOf(state, onBid.card) : null;
  const name = card?.def.name ?? 'the unknown card';
  const touch = useTouchSurface();
  return (
    <section className={styles.onBid} aria-label="On bid">
      <div className={styles.bidCard}>
        <BidCard card={card} waiting={onBid !== undefined} state={state} onAction={onAction} tableTurn={tableTurn} />
      </div>
      <div className={styles.bidSide}>
        <Text size="xs" className={styles.caption}>
          {onBid ? 'On bid · who won it?' : 'Nothing on bid'}
        </Text>
        {onBid ? (
          <FactionPicker
            factions={factions}
            size={GLYPH}
            label={(faction) => `${faction.name} won ${name}`}
            onPick={(faction) => onAction({ kind: 'win', sighting: onBid.id, faction })}
          />
        ) : null}
        {onBid ? null : (
          <Text size="sm" className={styles.dim}>
            {`${touch ? 'Tap' : 'Click'} the empty card to put the next one up for bid.`}
          </Text>
        )}
        {/* Ending this auction and lining up the next card share one row. */}
        <div className={styles.bidActions}>
          {onBid ? <AuctionEnd sighting={onBid} state={state} onAction={onAction} /> : null}
          <NextUp state={state} onAction={onAction} tableTurn={tableTurn} />
        </div>
      </div>
    </section>
  );
}

type BidProps = Pick<TrackerViewProps, 'state' | 'onAction'> & Readonly<{ tableTurn?: number }>;

/* The card on bid, whole: its face, the unknown mark, or the empty place that picks the next one. */
function BidCard({ card, waiting, ...bid }: BidProps & Readonly<{ card: CardCopy | null; waiting: boolean }>) {
  if (card) {
    return (
      <CardPreview card={card}>
        <CardImage src={faceAt(card.def.face, 80)} alt={card.def.name} />
      </CardPreview>
    );
  }
  return waiting ? (
    <span className={styles.bidUnknown} data-empty="false">
      ?
    </span>
  ) : (
    <EmptyBid {...bid} />
  );
}

/* Why no new card can come up for bid: the unknown cards already held use up every card left to draw. */
const NOTHING_TO_DRAW = 'Every card is accounted for: none is left to draw.';

/** The empty place of the card on bid: clicking it picks the card that comes up next, or an unknown one. */
function EmptyBid({ state, onAction, tableTurn }: BidProps) {
  const [open, setOpen] = useState(false);
  const turn = currentTurn(state, tableTurn);
  const drawable = drawPile(state).count > 0;
  return (
    <SheetPopover
      opened={open}
      onChange={setOpen}
      position="bottom-start"
      withinPortal
      shadow="md"
      width={CHOOSER_WIDTH}
    >
      <SheetPopover.Target>
        <TrackerButton
          look="line"
          className={styles.bidUnknown}
          data-empty="true"
          aria-label="Pick the card up next"
          onClick={() => setOpen((was) => !was)}
        />
      </SheetPopover.Target>
      <SheetPopover.Dropdown label="Pick the card up next" className={styles.dropdown}>
        {drawable ? (
          <CardChooser
            state={state}
            allowUnknown
            forBid
            onPick={(card) => {
              onAction({ kind: 'bid', card, turn });
              setOpen(false);
            }}
          />
        ) : (
          <Text size="sm">{NOTHING_TO_DRAW}</Text>
        )}
      </SheetPopover.Dropdown>
    </SheetPopover>
  );
}

/**
 * The other ways an auction can go: the unknown card turns out to be a card, nobody bids and it goes back to the deck, or it was never up for bid at all.
 */
function AuctionEnd({
  sighting,
  state,
  onAction,
  canName = true,
}: Pick<TrackerViewProps, 'state' | 'onAction'> &
  Readonly<{
    sighting: Sighting;
    /** Offers naming the unknown card; a card waiting its turn is named once it is the one on bid. */
    canName?: boolean;
  }>) {
  const [naming, setNaming] = useState(false);
  const actionSize = useTouchActionSize();
  return (
    <div className={styles.nextUp}>
      {canName && sighting.card === null && (
        <SheetPopover
          opened={naming}
          onChange={setNaming}
          position="bottom"
          withinPortal
          shadow="md"
          width={CHOOSER_WIDTH}
        >
          <SheetPopover.Target>
            <span>
              <IconAction
                label="It's this card…"
                icon={<Eye size={15} />}
                size={actionSize}
                emphasis="quiet"
                pressed={naming}
                onClick={() => setNaming((was) => !was)}
              />
            </span>
          </SheetPopover.Target>
          <SheetPopover.Dropdown label="It's this card" className={styles.dropdown}>
            <CardChooser
              state={state}
              allowUnknown={false}
              forBid
              onPick={(card) => {
                if (card) {
                  onAction({ kind: 'name', sighting: sighting.id, card });
                }
                setNaming(false);
              }}
            />
          </SheetPopover.Dropdown>
        </SheetPopover>
      )}
      <IconAction
        label="Nobody bid: back to the deck"
        icon={<ArrowDownToLine size={15} />}
        size={actionSize}
        emphasis="quiet"
        onClick={() => onAction({ kind: 'pass', sighting: sighting.id })}
      />
      <IconAction
        label="Not up for bid (a mistake)"
        icon={<X size={15} />}
        size={actionSize}
        emphasis="quiet"
        onClick={() => onAction({ kind: 'cancel', sighting: sighting.id })}
      />
    </div>
  );
}

/** Putting the next card up for bid by hand: an unknown one, or one from the deck. In Play, peeking does this. */
function NextUp({ state, onAction, tableTurn }: BidProps) {
  const [open, setOpen] = useState(false);
  const actionSize = useTouchActionSize();
  const turn = currentTurn(state, tableTurn);
  const drawable = drawPile(state).count > 0;
  return (
    <div className={styles.nextUp}>
      <IconAction
        label="Unknown card up next"
        icon={<CircleHelp size={15} />}
        size={actionSize}
        emphasis="quiet"
        disabledReason={drawable ? undefined : NOTHING_TO_DRAW}
        onClick={() => onAction({ kind: 'bid', card: null, turn })}
      />
      <SheetPopover
        opened={open && drawable}
        onChange={setOpen}
        position="bottom"
        withinPortal
        shadow="md"
        width={CHOOSER_WIDTH}
      >
        <SheetPopover.Target>
          <span>
            <IconAction
              label="Card up next…"
              icon={<Layers size={15} />}
              size={actionSize}
              emphasis="quiet"
              pressed={open && drawable}
              disabledReason={drawable ? undefined : NOTHING_TO_DRAW}
              onClick={() => setOpen((was) => !was)}
            />
          </span>
        </SheetPopover.Target>
        <SheetPopover.Dropdown label="Card up next" className={styles.dropdown}>
          <CardChooser
            state={state}
            allowUnknown={false}
            forBid
            onPick={(card) => {
              onAction({ kind: 'bid', card, turn });
              setOpen(false);
            }}
          />
        </SheetPopover.Dropdown>
      </SheetPopover>
    </div>
  );
}

/** One turn's auction at a time, newest first; the arrows step to the turns before. */
function Auctions({ factions, state, onAction }: TrackerViewProps) {
  const turns = [...new Set(state.seen.map((sighting) => sighting.turn))].sort((a, b) => b - a);
  const [picked, setPicked] = useState<number | null>(null);
  const actionSize = useTouchActionSize();
  const turn = picked !== null && turns.includes(picked) ? picked : turns[0];
  if (turn === undefined) {
    return null;
  }
  const index = turns.indexOf(turn);
  const cards = state.seen.filter((sighting) => sighting.turn === turn);
  return (
    <section className={styles.section} aria-label={`Auction of turn ${turn}`}>
      <div className={styles.sectionHead}>
        <Text size="xs" className={styles.caption}>
          Auction
        </Text>
        <div className={styles.turnStep}>
          <IconAction
            label="Earlier turn"
            icon={<ChevronLeft size={14} />}
            size={actionSize}
            emphasis="quiet"
            disabledReason={index < turns.length - 1 ? undefined : 'This is the first auction.'}
            onClick={() => setPicked(turns[index + 1]!)}
          />
          <Text size="sm" className={styles.turnLabel}>
            Turn {turn}
          </Text>
          <IconAction
            label="Later turn"
            icon={<ChevronRight size={14} />}
            size={actionSize}
            emphasis="quiet"
            disabledReason={index > 0 ? undefined : 'This is the latest auction.'}
            onClick={() => setPicked(turns[index - 1]!)}
          />
        </div>
      </div>
      <div className={styles.cardRow}>
        {[...cards].reverse().map((sighting) => (
          <AuctionCard key={sighting.id} sighting={sighting} factions={factions} state={state} onAction={onAction} />
        ))}
      </div>
    </section>
  );
}

/* A card as the tracker knows it: its glyph, or the unknown mark. */
function KnownOrUnknown({ copy }: Readonly<{ copy: CardCopy | null }>) {
  return copy ? <CardGlyph card={copy} size={GLYPH} /> : <UnknownGlyph size={GLYPH} />;
}

/* Who holds an auctioned card now: the holder's token on its corner, or a veil once it was discarded. */
function HolderMark({ holder }: Readonly<{ holder: ReturnType<typeof holderOf> }>) {
  if (!holder) {
    return null;
  }
  return holder === 'discard' ? (
    <span className={styles.discardedMark} aria-hidden />
  ) : (
    <span className={styles.holder}>
      <FactionTokenFace token={holder} size={18} />
    </span>
  );
}

function AuctionCard({ sighting, factions, state, onAction }: TrackerViewProps & Readonly<{ sighting: Sighting }>) {
  const [open, setOpen] = useState(false);
  const card = sightingCard(state, sighting);
  const copy = card ? copyOf(state, card) : null;
  const holder = holderOf(state, factions, sighting);
  const waiting = awaitingWinner(state, sighting);
  const name = copy?.def.name ?? 'Unknown card';
  /* A phone has no hover, so a tap on a finished auction's card opens a sheet that shows the card and who holds it. */
  const touch = useTouchSurface();
  return (
    <SheetPopover opened={open} onChange={setOpen} position="bottom" withinPortal shadow="md">
      <SheetPopover.Target>
        <span className={styles.auctionCard} data-waiting={waiting ? 'true' : 'false'}>
          <CardPreview card={copy}>
            <button
              type="button"
              className={styles.cardButton}
              aria-label={waiting ? `${name}: who won it?` : name}
              onClick={waiting || touch ? () => setOpen((was) => !was) : undefined}
            >
              <KnownOrUnknown copy={copy} />
            </button>
          </CardPreview>
          <HolderMark holder={holder} />
        </span>
      </SheetPopover.Target>
      <SheetPopover.Dropdown label={name} className={styles.dropdown}>
        <SheetCard card={copy} />
        {waiting ? null : (
          <Text size="sm" className={styles.dim}>
            {holder === 'discard'
              ? `${name}: discarded.`
              : holder
                ? `${name}: held by ${holder.name}.`
                : `${name}: nobody holds it now.`}
          </Text>
        )}
        {waiting ? (
          <>
            <Text size="xs" className={styles.caption} mb="xs">
              {name}: who won it?
            </Text>
            <FactionPicker
              factions={factions}
              size={32}
              label={(faction) => `${faction.name} won ${copy?.def.name ?? 'the unknown card'}`}
              onPick={(faction) => {
                onAction({ kind: 'win', sighting: sighting.id, faction });
                setOpen(false);
              }}
            />
            <AuctionEnd
              sighting={sighting}
              state={state}
              canName={false}
              onAction={(action) => {
                onAction(action);
                setOpen(false);
              }}
            />
          </>
        ) : null}
      </SheetPopover.Dropdown>
    </SheetPopover>
  );
}

/* The line Atreides keeps on a faction: shown, or edited in place. */
function HandNote({
  faction,
  note,
  editing,
  onDone,
  onAction,
  toggle,
}: Readonly<{
  faction: FactionToken;
  note: string;
  editing: boolean;
  onDone: () => void;
  onAction: (action: TrackerAction) => void;
  /** The button that opens and closes the editor: focus moving to it saves, and its own click closes. */
  toggle: RefObject<HTMLButtonElement | null>;
}>) {
  if (!editing) {
    return note ? (
      <Text size="xs" className={styles.note} data-text>
        {note}
      </Text>
    ) : null;
  }
  return (
    <TextInput
      className={styles.note}
      size="xs"
      ref={(input) => input?.focus()}
      defaultValue={note}
      maxLength={120}
      placeholder="Which cards they cannot have…"
      aria-label={`Your note on ${faction.name}`}
      onBlur={(event) => {
        onAction({ kind: 'note', faction: faction.id, text: event.currentTarget.value.trim() });
        if (event.relatedTarget !== toggle.current) {
          onDone();
        }
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.currentTarget.blur();
        }
        if (event.key === 'Escape') {
          onDone();
        }
      }}
    />
  );
}

function HandRow({ faction, factions, state, onAction }: TrackerViewProps & Readonly<{ faction: FactionToken }>) {
  const slots = state.hands[faction.id] ?? [];
  const note = state.notes[faction.id] ?? '';
  const [editing, setEditing] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const actionSize = useTouchActionSize();
  return (
    <div className={styles.handRow}>
      <FactionTokenFace token={faction} size={GLYPH} />
      <div className={styles.handCards}>
        {slots.map((slot) => (
          <SlotChip
            key={slot.id}
            faction={faction.id}
            slot={slot}
            factions={factions}
            state={state}
            onAction={onAction}
          >
            <KnownOrUnknown copy={slot.card ? copyOf(state, slot.card) : null} />
          </SlotChip>
        ))}
        <AddCard faction={faction} state={state} onAction={onAction} />
      </div>
      <IconAction
        label={note ? `Edit your note on ${faction.name}` : `Add a note on ${faction.name}`}
        tooltip={note ? undefined : 'Add a note, such as which cards they cannot have'}
        icon={<NotebookPen size={15} />}
        size={actionSize}
        emphasis="quiet"
        pressed={editing}
        ref={toggle}
        onClick={() => setEditing((was) => !was)}
      />
      <HandNote
        faction={faction}
        note={note}
        editing={editing}
        onDone={() => setEditing(false)}
        onAction={onAction}
        toggle={toggle}
      />
    </div>
  );
}
