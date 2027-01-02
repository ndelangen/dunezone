import type { Auction, Bid, BidEvent, BidPlay } from './bidHistory';
import { frame } from './bidPanel';
import { modal, modalHeader, modalRule, xmlLabel } from './modal';
import * as prompt from './prompt';

export type JournalPlay = BidPlay & { bidder?: Bid };
type Lot = NonNullable<Auction['history']>[number];
type Names = Record<number, string>;
type Row = { lot?: number; faction: string; action: string; ink?: string };
type Viewer = { player: string | true; last?: number; older?: number; newer?: number };
type Payment = { xml: string; assets?: CustomAsset[] };
export type BidOption =
  | 'timed'
  | 'untimed'
  | 'auto'
  | 'fewer'
  | 'manual'
  | 'dismiss'
  | 'pause'
  | 'resume'
  | 'back'
  | 'skip'
  | 'restart'
  | 'close'
  | 'confirm';
type Options = {
  id: string;
  xml: string;
  actions: Partial<Record<string, BidOption>>;
  valid: (this: void, active?: JournalPlay) => boolean;
};
type Services = { participating: (this: void, color: PlayerColor) => boolean | undefined };
const pageSize = 9;

function actionText(event: BidEvent) {
  switch (event.kind) {
    case 'bid':
      return `Bid ${event.amount}${event.timeout ? ' at timeout' : ''}`;
    case 'skip':
      return 'Skipped';
    case 'back':
      return 'Turn restored';
    default:
      return event.timeout ? 'Timed out' : 'Passed';
  }
}

function appendLot(rows: Row[], lot: Lot, names: Names) {
  function add(seat: number | undefined, action: string, ink?: string) {
    rows.push({ lot: lot.number, faction: seat === undefined ? '' : (names[seat] ?? ''), action, ink });
  }

  let peek = 0;
  function peeksAfter(count: number) {
    while (lot.peeks?.[peek] !== undefined && (lot.peekAfter?.[peek] ?? 0) <= count) {
      add(lot.peeks[peek], 'Peeked', modal.muted);
      peek++;
    }
  }

  if (lot.opener !== undefined) {
    add(lot.opener, 'Opened', modal.gold);
  }
  peeksAfter(0);
  for (let i = 0; i < lot.events.length; i++) {
    const event = lot.events[i];
    add(event.seat, actionText(event));
    peeksAfter(i + 1);
  }
  if (lot.winner !== undefined) {
    add(lot.winner, `Won for ${lot.amount}`, modal.gold);
  } else if (lot.unsold) {
    add(undefined, 'No sale');
  }
  if (lot.restarted) {
    add(undefined, 'Restarted');
  } else if (lot.interrupted) {
    add(undefined, 'Interrupted');
  }
}

function liveSummary(bidder: Bid, names: Names) {
  let summary = 'No bids yet';
  if (bidder.high !== undefined) {
    const status = bidder.turn !== undefined ? 'leads with' : 'won for';
    summary = `${names[bidder.high]} ${status} ${bidder.amount} spice`;
  }
  if (bidder.turn !== undefined) {
    summary += `    /    ${names[bidder.turn]} to bid`;
  }
  return summary;
}

function history(play: JournalPlay) {
  const rows: Row[] = [];
  const { auction, bidder } = play;
  if (!auction || auction.lotStep !== play.phaseStep) {
    return { rows, summary: 'No bids yet' };
  }
  const names: Names = {};
  for (const faction of play.tanks ?? []) {
    names[faction.seat] = xmlLabel(faction.name ?? '');
  }
  for (const lot of auction.history ?? []) {
    appendLot(rows, lot, names);
  }
  if (bidder?.lot !== undefined && bidder.lot === auction.current) {
    return { rows, summary: liveSummary(bidder, names) };
  }
  return { rows, summary: rows.length > 0 ? 'No active lot' : 'No bids yet' };
}

/* A reader browsing older bids stays on the same page while the live page grows. */
function panel(color: PlayerColor, view: Viewer, { rows, summary }: ReturnType<typeof history>) {
  const last = Math.min(view.last ?? rows.length, rows.length);
  const first = Math.max(0, last - pageSize);
  /* Leave the right end of the heading row clear for Close. */
  const xml = [modalHeader(210, 242, 'Bid history'), modalRule(402, 157), modalRule(402, -166)];

  function text(x: number, y: number, w: number, size: number, value: string, ink = modal.ink, align = 'MiddleLeft') {
    xml.push(`        <Text position="${x} ${y} 0" width="${w}" height="32" fontSize="${size}" color="${ink}" alignment="${align}"
            resizeTextForBestFit="true" resizeTextMinSize="10" resizeTextMaxSize="${size}" raycastTarget="false">${value}</Text>
`);
  }
  function button(action: string, label: string, x: number, y: number) {
    const close = action === 'close';
    xml.push(`        <Button id="journal_${color}_${action}" onClick="bidHistory" position="${x} ${y} 0" width="90" height="36"
            ${close ? modal.accent.xml : modal.neutral.xml} fontSize="17">${label}</Button>
`);
  }
  function line(y: number, lot: string, faction: string, action: string, ink?: string, heading?: boolean) {
    text(-178, y, 42, 16, lot, modal.muted, 'MiddleCenter');
    text(-47, y, 188, 17, faction, heading ? ink : undefined);
    text(126, y, 144, 17, action, ink, 'MiddleRight');
  }

  button('close', 'Close', 156, 207);
  text(0, 175, 402, 16, summary, modal.muted, 'MiddleCenter');
  line(137, 'Lot', 'Faction', 'Action', modal.muted, true);
  for (let i = first; i < last; i++) {
    const y = 105 - 31 * (i - first);
    if ((i - first) % 2 === 0) {
      xml.push(`<Panel position="0 ${y} 0" width="402" height="31" color="#FFFFFF09" raycastTarget="false"/>`);
    }
    const row = rows[i];
    line(y, String(row.lot), row.faction, row.action, row.ink);
  }
  view.older = first > 0 ? first : undefined;
  view.newer = last + pageSize < rows.length ? last + pageSize : undefined;
  if (view.older !== undefined) {
    button('older', 'Older', -156, -196);
  }
  if (last < rows.length) {
    button('newer', 'Newer', 156, -196);
  }
  if (last > 0) {
    text(0, -196, 194, 16, `${first + 1} - ${last} of ${rows.length}`, modal.muted, 'MiddleCenter');
  }
  return frame(`bidJournal_${color}`, color, 458, 484, xml.join(''), true);
}

type Panels = Record<string, string>;

/* Dismissing a private panel must not replay another seat's entrance. */
function dismissClosed(mounted: Panels, panels: Panels, ids: string[]) {
  const previous = Object.keys(mounted);
  if (previous.length === 0 || ids.some((id) => mounted[id] !== panels[id])) {
    return false;
  }
  const closing = previous.filter((id) => panels[id] === undefined);
  let unchanged = true;
  for (let i = 0; i < closing.length; i++) {
    if (!prompt.dismiss(closing[i], ids.length === 0 && i === closing.length - 1)) {
      unchanged = false;
    }
  }
  return unchanged;
}

function clearBids(lastXml: string) {
  // A phase change may already have opened another prompt.
  const current = UI.getXml?.() ?? lastXml;
  if (current.includes('bidJournal_') || current.includes('bidPayment') || current.includes('bidOptions_')) {
    prompt.clear();
  }
}

/** History, options and payment share one TTS XML document. */
export function createBidJournal({ participating }: Services) {
  let active: JournalPlay | undefined;
  let lastXml: string | undefined;
  let payment: Payment | undefined;
  let mounted: Panels = {};
  let viewers: Partial<Record<PlayerColor, Viewer>> = {};
  let settings: Partial<Record<PlayerColor, Options>> = {};

  // Tabletop checks the seat or host before we look up its current owner.
  function participant(color: PlayerColor): color is PlayerSeatColor | 'Black' {
    return color !== 'Grey' && (participating(color) ?? false);
  }

  function viewer(color: PlayerColor): string | true | undefined {
    if (participant(color)) {
      return Player[color].steam_id ?? true;
    }
    return undefined;
  }

  function addHistories(ids: string[], panels: Panels) {
    const colors = Object.keys(viewers) as PlayerColor[];
    if (active && colors.length > 0) {
      const log = history(active);
      for (const color of colors) {
        const view = viewers[color];
        if (view && view.player === viewer(color)) {
          const id = `bidJournal_${color}`;
          ids.push(id);
          panels[id] = panel(color, view, log);
        } else {
          delete viewers[color];
        }
      }
    }
  }

  function addOptions(ids: string[], panels: Panels) {
    for (const color of Object.keys(settings) as PlayerColor[]) {
      const view = settings[color];
      if (view?.valid(active)) {
        ids.push(view.id);
        panels[view.id] = view.xml;
      } else {
        delete settings[color];
      }
    }
  }

  function updatePrompt(content: string, ids: string[], redraw: boolean) {
    if (content === '') {
      if (lastXml !== undefined) {
        clearBids(lastXml);
      }
    } else if (redraw || content !== lastXml) {
      prompt.mount(content, ids, payment?.assets);
    }
  }

  function draw(redraw = false) {
    const ids: string[] = [];
    const panels: Panels = {};
    addHistories(ids, panels);
    if (payment) {
      ids.push('bidPayment');
      panels.bidPayment = payment.xml;
    }
    addOptions(ids, panels);
    const content = ids.map((id) => panels[id]).join('');
    const dismissed = !redraw && dismissClosed(mounted, panels, ids);
    mounted = panels;
    if (!dismissed) {
      updatePrompt(content, ids, redraw);
    }
    lastXml = content === '' ? undefined : content;
  }

  function options(color: PlayerColor, view: Options) {
    settings[color] = view;
    draw();
  }

  function takeOption(play: JournalPlay, color: PlayerColor, id: string) {
    const view = settings[color];
    if (!view?.actions[id]) {
      return undefined;
    }
    delete settings[color];
    draw();
    if (active === play && view.valid(play)) {
      return view.actions[id];
    }
    return undefined;
  }

  function update(play: JournalPlay, stations?: object | false, picker?: Payment) {
    const current = stations ? play : undefined;
    if (current !== active) {
      viewers = {};
      settings = {};
      active = current;
      // A save can include the player's prompt without its callbacks.
      if (current && UI.getXml !== undefined) {
        lastXml = UI.getXml();
      }
    }
    payment = picker;
    draw();
  }

  function changed(color?: PlayerColor) {
    if (!payment && Object.keys(viewers).length === 0 && Object.keys(settings).length === 0) {
      return;
    }
    if (color) {
      delete viewers[color];
      delete settings[color];
      payment = undefined;
    }
    // Hotseat resolves visibility after the turn callback.
    Wait.frames(() => draw(true), 2);
  }

  function click(play: JournalPlay, color: PlayerColor, id?: string) {
    if (active !== play || id === undefined) {
      return;
    }
    const player = viewer(color);
    if (player === undefined) {
      return;
    }
    if (id === 'bidHistoryOpen') {
      viewers[color] = { player };
    } else {
      const view = viewers[color];
      if (view?.player !== player) {
        return;
      }
      if (id === `journal_${color}_close`) {
        delete viewers[color];
      } else if (id === `journal_${color}_older` && view.older !== undefined) {
        view.last = view.older;
      } else if (id === `journal_${color}_newer`) {
        view.last = view.newer;
      }
    }
    draw();
  }

  return { viewer, options, takeOption, update, changed, click };
}

export type BidJournal = ReturnType<typeof createBidJournal>;
