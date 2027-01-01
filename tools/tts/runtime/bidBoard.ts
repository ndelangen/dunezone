import { seatColors } from '../seatColors';
import type { BidRow, CountPlay, Display, Faces, Station, Stations, createBidCounts } from './bidCounts';
import type { createBidder } from './bidder';
import type { BidJournal } from './bidJournal';
import { bidHint, frame, heading, finish, xmlLabel } from './bidPanel';
import type { createBidPowers } from './bidPowers';
import type { BidTable, Round as BoardBid } from './bidRound';
import type { BidKind, createBidType } from './bidType';

type Play = CountPlay & BidTable;
type Choice = { seat: number; color: PlayerColor; price: number };
type Payee = number | 'cancel';
type Action =
  | number
  | { count: number }
  | 'history'
  | 'dismiss'
  | 'options'
  | 'auto'
  | 'layout'
  | 'raise'
  | 'lower'
  | 'amount'
  | 'start'
  | 'finish'
  | 'pay'
  | 'bonus';
type Click = (this: void, action?: Action) => string;
type Services = {
  seats: (this: void) => readonly PlayerSeatColor[];
  type: ReturnType<typeof createBidType>;
  counts: ReturnType<typeof createBidCounts>;
  journal: Pick<BidJournal, 'update'>;
  needle: {
    clear: (this: void) => void;
    time: (this: void, left?: number) => void;
    show: (this: void, play: Play, bid: BoardBid, left?: number) => Display;
  };
  powers: Pick<ReturnType<typeof createBidPowers>, 'bonus'>;
  bidder: Pick<ReturnType<typeof createBidder>, 'choosing' | 'canOpen' | 'paymentStatus' | 'nextSeat'>;
};

type Picker = {
  choice: Choice;
  actions: Partial<Record<string, { payee: Payee }>>;
  xml: string;
  assets: CustomAsset[];
  key: string;
};
type Openers = { rows: BidRow[]; selected: number; candidates: string };
const paper = '#FFF3D5';
const gold = '#FFD285';
const dim = '#856E52';

function canOpenNext(station: Station, taking: boolean) {
  if (station.full || station.down) {
    return false;
  }
  /* The winner may be using the last free slot for the card now moving to their hand. */
  return !(taking && station.limit !== undefined && station.held + 1 >= station.limit);
}

function showOpeners({ bidder }: Services, play: Play, { active, manual, waiting }: BoardState) {
  if (!active) {
    return manual;
  }
  if (active.turn === undefined) {
    return manual || waiting;
  }
  return !manual && bidder.canOpen(play, active);
}

function openingSeats({ counts, bidder }: Services, play: Play, { active, manual, stations }: BoardState) {
  const taking = !manual && active?.turn === undefined ? active?.high : undefined;
  const eligible: Record<number, Station> = {};
  const rows: BidRow[] = [];
  for (const row of counts.inOrder(play)) {
    const station = stations[String(row.seat)];
    if (station && canOpenNext(station, taking === row.seat)) {
      rows.push(row);
      eligible[row.seat] = station;
    }
  }
  if (rows.length === 0) {
    return undefined;
  }
  const choice = play.auction.nextOpener;
  const selected =
    active?.turn ?? (choice && eligible[choice.seat] ? choice.seat : bidder.nextSeat(play, eligible, active?.opener));
  if (selected === null) {
    return undefined;
  }
  return { rows, selected, candidates: rows.map((row) => row.seat).join(',') };
}

function crestY(choosing: boolean, split: boolean, line: number, step: number) {
  if (choosing) {
    return split ? (0.5 - line) * step : 0;
  }
  return split ? -52 - line * step : -79;
}

function crestGrid(count: number, choosing: boolean) {
  const split = count > 8;
  const columns = split ? Math.ceil(count / 2) : count;
  const limit = split ? 55 : 84;
  const step = choosing ? Math.min(110, 534 / columns) : Math.min(limit, 500 / columns);
  return { split, columns, step };
}

function crestRow({ xml, faces, click }: Painter, { rows, selected }: Openers, choosing = false) {
  const { split, columns, step } = crestGrid(rows.length, choosing);
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const line = Math.floor(i / columns);
    const count = Math.min(columns, rows.length - line * columns);
    const x = ((i % columns) - (count - 1) / 2) * step;
    const y = crestY(choosing, split, line, step);
    const active = row.seat === selected;
    const crest = faces[row.seat];
    const size = step * (active ? 1 : 0.82);
    const attr = `position="${x.toFixed(2)} ${y.toFixed(2)} -1017" width="${size.toFixed(2)}" height="${size.toFixed(2)}" ${click(row.seat)} tooltip="Start bid at ${bidHint(row.name)}" tooltipPosition="Above"`;
    if (crest) {
      xml.push(`<Image image="${crest}" ${attr} color="${active ? '#FFFFFF' : '#C7B79E'}"/>`);
    } else {
      xml.push(
        `<Text ${attr} fontSize="${Math.floor(size * 0.47)}" color="${active ? gold : paper}">${xmlLabel(row.name.slice(0, 2))}</Text>`
      );
    }
  }
}

/* Any other faction can receive spice, even with a full hand or a face-down crest. */
function paymentRecipients({ counts, seats }: Services, play: Play, choice: Choice) {
  const rows: BidRow[] = [];
  let title = `Pay ${choice.price} spice`;
  for (const row of counts.inOrder(play)) {
    if (row.seat !== choice.seat) {
      rows.push(row);
    } else if (choice.color !== seats()[choice.seat - 1]) {
      title = `${xmlLabel(row.name)} pays ${choice.price} spice`;
    }
  }
  return { rows, title, choice };
}

function paymentPanel(
  { rows, title, choice }: ReturnType<typeof paymentRecipients>,
  { assets, faces, key }: BoardImages,
  nextId: (this: void) => number
): Picker {
  const actions: Picker['actions'] = {};
  const columns = rows.length > 8 ? 3 : Math.min(2, Math.max(1, rows.length));
  const pitch = [288, 226, 204][columns - 1];
  const width = columns * pitch + 48;
  const height = Math.ceil(rows.length / columns) * 62 + 156;
  function target(payee: Payee) {
    const id = `bidPay${nextId()}`;
    actions[id] = { payee };
    return id;
  }
  const xml = frame('bidPayment', choice.color, width, height);
  heading(xml, width, height / 2 - 42, title, 25);
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const line = Math.floor(i / columns);
    const cells = Math.min(columns, rows.length - line * columns);
    const x = ((i % columns) - (cells - 1) / 2) * pitch;
    const y = height / 2 - 102 - line * 62;
    const crest = faces[row.seat];
    const icon = crest
      ? `<Image image="${crest}" position="${34 - pitch / 2} 0 0" width="42" height="42" raycastTarget="false"/>`
      : '';
    xml.push(`            <Panel position="${x} ${y} 0" width="${pitch - 8}" height="54">
                <Button id="${target(row.seat)}" onClick="bidChoice" width="${pitch - 8}" height="54" tooltip="Pay ${bidHint(row.name)}" colors="#382D24|#725434|#49392C|#332923"/>
                ${icon}
                <Text position="${crest ? 24 : 0} 0 0" width="${pitch - 76}" height="42" alignment="${crest ? 'MiddleLeft' : 'MiddleCenter'}" color="#FFF0D3"
                    fontSize="18" resizeTextForBestFit="true" resizeTextMinSize="10" resizeTextMaxSize="18"
                    raycastTarget="false">${xmlLabel(row.name)}</Text>
            </Panel>
`);
  }
  const cancel = target('cancel');
  const bank = target(0);
  xml.push(`            <Panel position="0 ${77 - height / 2} 0" width="${width - 56}" height="1" color="#9B7849"/>
            <Button id="${cancel}" onClick="bidChoice" position="-72 ${44 - height / 2} 0" width="132" height="40"
                colors="#49392C|#725434|#322720|#332923" textColor="#FFE1A8" fontSize="18">Cancel</Button>
            <Button id="${bank}" onClick="bidChoice" position="72 ${44 - height / 2} 0" width="132" height="40"
                colors="#49392C|#725434|#322720|#332923" textColor="#FFE1A8" fontSize="18">Bank</Button>
`);
  return { choice, actions, xml: finish(xml), assets, key };
}

function liveBid(play: Play) {
  const bid = play.bidder;
  if (bid?.lot === undefined || bid.lot !== play.auction.current) {
    return undefined;
  }
  if (bid.turn !== undefined || bid.high !== undefined) {
    return bid;
  }
  return undefined;
}

type BoardImages = { assets: CustomAsset[]; faces: Faces; key: string };
type BoardInputs = {
  stations: Stations;
  images: BoardImages;
  tanks: BidRow[];
  busy?: boolean;
  waiting?: boolean;
  count: number;
};
type BoardState = BoardInputs & {
  active?: BoardBid;
  manual: boolean;
  openers?: Openers;
  prepared?: boolean;
};

function roomForBoth(winner?: Station) {
  return winner?.limit !== undefined && winner.held + 2 <= winner.limit;
}

function saleDetails({ bidder, powers }: Services, play: Play, { active, stations, manual }: BoardState) {
  const won = active && active.high !== undefined && active.turn === undefined;
  const payment = won ? bidder.paymentStatus(play, active) : undefined;
  const winner = won ? stations[String(active.high)] : undefined;
  const bonus = !manual && active && roomForBoth(winner) && powers.bonus(play, active);
  return { payment, bonus };
}

/* Bid objects change in place. Keep the fields that were on screen when the buttons were bound. */
function snapshot(services: Services, play: Play, state: BoardState) {
  const { auction } = play;
  const { active, busy, prepared, openers, count } = state;
  const { turn, high, amount, lot, paused }: Partial<BoardBid> = active ?? {};
  const { payment, bonus } = saleDetails(services, play, state);
  return {
    bid: play.bidder,
    turn,
    high,
    amount,
    lot,
    paused,
    selected: openers?.selected,
    candidates: openers?.candidates,
    setup: !active,
    prepared,
    finished: auction.closed !== undefined && auction.closed === play.phaseStep,
    extra: auction.standalone,
    count,
    override: auction.count,
    fewer: auction.fewer,
    busy: busy || paused,
    untimed: auction.untimed,
    payment,
    bonus,
  };
}

type View = ReturnType<typeof snapshot>;

function unchanged(current: View, next: View) {
  const keys = Object.keys(current) as (keyof View)[];
  return keys.length === Object.keys(next).length && keys.every((key) => current[key] === next[key]);
}

type TextLabel = (
  this: void,
  box: [x: number, y: number, width: number, size: number],
  color: string,
  value: string,
  action?: Action,
  kind?: BidKind
) => void;

function setupLabels(text: TextLabel, view: View, manual: boolean) {
  const { bid, prepared } = view;
  const pending = bid?.lot !== undefined && bid.turn === undefined;
  if (manual || (prepared && pending)) {
    text([0, 216, 460, 46], gold, manual ? 'Start bid at' : 'Cards ready', undefined, 'title');
    text([0, 30, 488, 40], paper, 'Waiting for players', undefined, 'title');
    if (!manual) {
      text([0, -65, 466, 30], gold, 'Flip a crest to join', undefined, 'title');
    }
    return;
  }
  cardCountLabels(text, view);
}

function countStepper(text: TextLabel, count: number) {
  const add = count < seatColors.length;
  text([-167, 38, 110, 64], count > 1 ? gold : dim, '-', count > 1 ? { count: count - 1 } : undefined);
  text([0, 38, 200, 154], paper, String(count), undefined, 'price');
  text([167, 38, 110, 64], add ? gold : dim, '+', add ? { count: count + 1 } : undefined);
}

function cardCountLabels(text: TextLabel, { count, finished, override, fewer }: View) {
  text([0, 216, 458, 46], gold, finished ? 'Bidding over' : 'Treachery', undefined, 'title');
  countStepper(text, count);
  const automatic = fewer ? 'Auto -1' : 'Auto';
  text([0, -86, 260, 37], gold, override !== undefined ? 'Cards' : automatic);
  if (override !== undefined || fewer) {
    text([157, -86, 112, 28], paper, 'Auto', 'auto');
  }
  text([0, -210, 390, 46], count > 0 ? paper : dim, 'Lay out cards', count > 0 ? 'layout' : undefined);
}

function controls(text: TextLabel, view: View, bid: BoardBid, manual: boolean) {
  const y = view.extra ? -196 : -210;
  if (view.prepared) {
    text([0, -210, 388, 47], paper, 'Start bidding', 'start');
  } else if (bid.turn !== undefined) {
    text([-165, y, 110, 57], bid.start ? gold : dim, '-', bid.start ? 'lower' : undefined);
    text([-55, y, 110, 57], gold, '+', 'raise');
    text([133, y, 210, 49], paper, bid.start ? 'Confirm' : 'Pass', 'finish');
  } else {
    paymentControls(text, view, manual, y);
  }
}

function paymentControls(text: TextLabel, { payment, busy, bonus }: View, manual: boolean, y: number) {
  const pay = payment === undefined ? 'pay' : undefined;
  if (manual) {
    text([0, y, 260, 42], gold, payment ?? 'Pay', pay);
  } else if (busy) {
    text([0, -210, 270, 54], paper, 'Dealing', 'finish');
  } else if (bonus) {
    text([0, -184, 238, 32], gold, payment ?? 'Pay', pay);
    text([-132, -234, 110, 36], paper, 'Take', 'finish');
    text([56, -234, 235, 34], paper, 'Take + bonus', 'bonus');
  } else {
    text([-110, -210, payment ? 202 : 170, payment ? 31 : 48], gold, payment ?? 'Pay', pay);
    text([110, -210, 170, 48], paper, 'Take', 'finish');
  }
}

type Painter = { xml: string[]; text: TextLabel; click: Click; faces: Faces };

function liveTitle(text: TextLabel, view: View, bid: BoardBid, name: string) {
  const status = bid.turn !== undefined ? ' to bid' : ' wins';
  const title = name + (view.prepared ? ' opens' : status);
  const paused = bid.turn !== undefined && bid.paused;
  const width = paused ? 342 : 464;
  text(
    [paused ? -55 : 0, 216, width, Math.min(47, Math.floor((width * 1.72) / title.length))],
    gold,
    title,
    undefined,
    'title'
  );
  if (paused) {
    text([185, 216, 112, 25], paper, 'Paused');
  }
}

const compactPrice = { x: 90, y: 83, width: 195, size: 117, crestX: -87, crestY: 83, diameter: 130 };
const fullPrice = { x: 133, y: 35, width: 261, size: 151, crestX: -137, crestY: 4, diameter: 246 };

function priceLabel({ xml, text, click }: Painter, bid: BoardBid, crest: string | undefined, layout: typeof fullPrice) {
  const { x, y, width, size, crestX, crestY, diameter } = layout;
  if (crest) {
    xml.push(
      `<Image image="${crest}" position="${crestX} ${crestY} -1013" width="${diameter}" height="${diameter}" ${click(bid.turn !== undefined ? 'raise' : undefined)}/>`
    );
  }
  const amount = bid.high !== undefined ? String(bid.amount) : 'Bid';
  text(
    [crest ? x : 0, y, width, Math.min(size, Math.floor(402 / amount.length))],
    paper,
    amount,
    bid.turn !== undefined ? 'amount' : undefined,
    bid.high !== undefined ? 'price' : 'action'
  );
}

function openerLabels(painter: Painter, openers: Openers, names: Record<number, string>, choosing: boolean) {
  const prompt = choosing ? 'Start bid at' : `Start bid at ${names[openers.selected]}`;
  painter.text(
    [0, openers.rows.length > 8 ? -2 : -10, 478, Math.min(32, Math.floor(810 / prompt.length))],
    gold,
    prompt,
    undefined,
    choosing ? 'action' : 'title'
  );
  crestRow(painter, openers);
}

function amountCaption(text: TextLabel, bid: BoardBid, names: Record<number, string>, x: number) {
  const edit = bid.turn !== undefined ? 'amount' : undefined;
  const caption = bid.high !== undefined ? names[bid.high] : 'Set amount';
  text(
    [x, -88, 256, Math.min(38, Math.floor(449 / caption.length))],
    gold,
    caption,
    edit,
    bid.high !== undefined ? 'title' : 'action'
  );
}

/* The long hand follows the turn. The centre keeps the leader's crest until another faction outbids them. */
function liveLabels(painter: Painter, view: View, bid: BoardBid, { manual, openers, tanks }: BoardState) {
  const { text, faces } = painter;
  const names: Record<number, string> = {};
  for (const row of tanks) {
    names[row.seat] = row.name;
  }
  const actor = bid.turn ?? bid.high;
  if (actor === undefined) {
    return;
  }
  liveTitle(text, view, bid, names[actor]);
  const crest = faces[bid.high ?? actor];
  if (view.prepared) {
    text([0, 83, 446, 42], paper, 'Cards ready');
  } else {
    priceLabel(painter, bid, crest, openers ? compactPrice : fullPrice);
  }
  if (openers) {
    openerLabels(painter, openers, names, manual || bid.turn !== undefined);
  } else {
    amountCaption(text, bid, names, crest ? fullPrice.x : 0);
  }
  controls(text, view, bid, manual);
}

function draw(type: Services['type'], click: Click, view: View, state: BoardState) {
  const { active, manual, openers } = state;
  const xml: string[] = [];
  const text: TextLabel = ([x, y, width, size], color, value, action, kind = 'action') => {
    const attr = click(action);
    const ink = type.print(xml, x, y, width, size, color, value, kind) ? color + '00' : color;
    xml.push(
      `<Text position="${x} ${y} -1016" width="${width}" height="${Math.max(40, size + 12)}" fontSize="${size}" fontStyle="Bold" color="${ink}" ${attr}>${xmlLabel(value)}</Text>`
    );
  };
  const painter = { xml, text, click, faces: state.images.faces };
  if (active) {
    liveLabels(painter, view, active, state);
  } else if (manual && openers) {
    text([0, 216, 458, 52], gold, 'Start bid at');
    crestRow(painter, openers, true);
  } else {
    setupLabels(text, view, manual);
  }
  if (view.extra) {
    text([-123, -254, 108, 27], gold, 'History', 'history');
    text([0, -254, 108, 27], gold, 'Options', 'options');
    text([123, -254, 108, 27], gold, 'Close', 'dismiss');
  } else {
    text([0, -282, 192, 32], gold, 'Options', 'options');
  }
  return xml.join('');
}

function sameOffer(view: View, bid: BoardBid) {
  const samePlayers = view.turn === bid.turn && view.high === bid.high;
  return samePlayers && view.lot === bid.lot && view.amount === bid.amount;
}

function countdown(bid: BoardBid | undefined, prepared?: boolean, untimed?: boolean) {
  if (prepared || bid?.turn === undefined) {
    return undefined;
  }
  return bid.paused || untimed ? undefined : bid.seconds;
}

export function createBidBoard(services: Services) {
  const { counts, type, needle, bidder, journal } = services;
  let actions: Partial<Record<string, Action>> = {};
  let serial = 0;
  let face: Display | undefined;
  let current: View | undefined;
  let catalogue: string | undefined;
  let picker: Picker | undefined;

  function action(id: string, bid?: BoardBid) {
    const view = current;
    if (!view || view.bid !== bid) {
      return undefined;
    }
    if (view.setup) {
      return actions[id];
    }
    if (!bid || !sameOffer(view, bid)) {
      return undefined;
    }
    if (picker && picker.choice === bidder.choosing(bid)) {
      return picker.actions[id] ?? actions[id];
    }
    return actions[id];
  }

  function nextId() {
    serial++;
    return serial;
  }

  function click(command?: Action) {
    const navigation = command === 'options' || command === 'dismiss' || command === 'history';
    if (command === undefined || (current?.busy && !navigation)) {
      return 'raycastTarget="false"';
    }
    const id = `bid${nextId()}`;
    actions[id] = command;
    return `id="${id}" raycastTarget="true" onClick="Global/bidChoice"`;
  }

  function updatePicker(play: Play, choice: Choice | false | undefined, images?: BoardImages) {
    if (!choice || !images) {
      picker = undefined;
    } else if (picker?.choice !== choice || picker.key !== images.key) {
      picker = paymentPanel(paymentRecipients(services, play, choice), images, nextId);
    }
  }

  function paint(nextFace: Display, view: View, state: BoardState) {
    const { assets, key } = state.images;
    const loaded = face === nextFace && catalogue === key;
    if (loaded && current && unchanged(current, view)) {
      return;
    }
    if (face !== nextFace) {
      catalogue = undefined;
    }
    face = nextFace;
    actions = {};
    current = view;
    const xml = draw(type, click, view, state);
    if (catalogue !== key) {
      nextFace.UI.setXml(xml, type.assets(assets));
    } else {
      nextFace.UI.setXml(xml);
    }
    catalogue = key;
  }

  function refresh(play: Play, inputs: BoardInputs) {
    const { auction } = play;
    const active = liveBid(play);
    const prepared = auction.prepared === undefined ? undefined : auction.prepared === play.phaseStep;
    const left = countdown(active, prepared, auction.untimed);
    const nextFace = needle.show(play, active ?? { amount: 0 }, left);
    const manual = auction.standalone !== undefined || auction.count === 0;
    const state: BoardState = { ...inputs, active, manual, prepared };
    if (showOpeners(services, play, state)) {
      state.openers = openingSeats(services, play, state);
    }
    paint(nextFace, snapshot(services, play, state), state);
  }

  function clearBoard() {
    face = undefined;
    current = undefined;
    catalogue = undefined;
    actions = {};
    needle.clear();
  }

  function updatePanels(
    anchor: Display | undefined,
    play: Play,
    stations: Stations | false | undefined,
    busy?: boolean
  ) {
    const { auction, bidder: bid } = play;
    const [assets, faces, key] = counts.show(anchor, play, stations, auction.standalone !== undefined);
    const choice = stations && !busy && bid && bidder.choosing(bid);
    const images = assets ? { assets, faces, key } : undefined;
    updatePicker(play, choice, images);
    journal.update(play, stations, picker);
    return images;
  }

  function show(
    anchor: Display | undefined,
    play: Play,
    stations: Stations | false | undefined,
    busy: boolean | undefined,
    waiting: boolean | undefined,
    count: number
  ) {
    const { auction } = play;
    const images = updatePanels(anchor, play, stations, busy);

    /* Keep the same face and loaded crests while the next card slides into place. */
    const sliding = stations && busy && face && !face.isDestroyed();
    if (sliding && !auction.returning) {
      actions = {};
      current = undefined;
      needle.time(undefined);
      return;
    }
    const tanks = play.tanks;
    const seated = !!stations && !!tanks;
    if (!seated || auction.returning || !images) {
      clearBoard();
      return;
    }

    refresh(play, { stations, tanks, images, busy, waiting, count });
  }
  return { action, show };
}
