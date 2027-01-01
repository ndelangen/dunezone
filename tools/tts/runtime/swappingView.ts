import * as motion from './motion';
import { home, ring } from './swappingBoard';
import type { Board, Draw, Progress, Services } from './swappingBoard';
import type { createTradeLines } from './swappingLines';
import { bySeat, note, offerSlot, short, waiting } from './swappingOffers';
import type { Faction, Offer, SwapState } from './swappingOffers';
import { vector } from './vector';

const gold = '#CEAF72';
const pale = '#EAE0BD';
const tradeControls = ['title', 'back', 'start', 'startTitle', 'redraft'];
const sun = '/vector/generic/sun.svg';

export function offerKey(origin: number, target: number) {
  return `offer:${origin}:${target}`;
}

export function createSwapView(
  { seats, table, pieces, medal, flat, lettering, inlay, sheets }: Services,
  board: Board,
  lines: ReturnType<typeof createTradeLines>,
  progress: Progress
) {
  const { stage, position, yaw, put, remove, label, write, message } = board;
  const { instruction, status, heading } = lettering;
  let comparisons: Partial<Record<number, Offer>> = {};

  function disc(key: string, color: string, width: number, p: VectorTuple) {
    put(
      key,
      {
        Name: 'backgammon_piece_white',
        ColorDiffuse: pieces.tint(color),
        Locked: true,
        Tooltip: false,
        Transform: { rotX: 0, rotY: 0, rotZ: 0, scaleX: width / 0.915, scaleY: 0.47, scaleZ: width / 0.919 },
      },
      p
    );
  }

  function identify(pick: Faction, seat: number) {
    const variant = pick.variantName ?? 'Original';
    const name = pick.name + ' / ' + variant;
    inlay.set(seat, pick);
    stage.objects['rim:' + seat].revealed = true;
    if (stage.dealing) {
      lines.routes();
    }
    stage.objects['crest:' + seat].object.setName(name);
    stage.objects['target:' + seat].object.setName(name);
    write('name:' + seat, short(pick.name, 18) + '   /   ' + short(variant, 14));
    write('targetName:' + seat, short(pick.name, seats().length > 11 ? 10 : 15));
  }

  function showCrest(pick: Faction, seat: number, claim?: Draw['claim']) {
    const crest = medal.crest(pick, 4.1, false);
    const target = medal.crest(pick, 3.12, false);
    crest.Description =
      'Drop your crest on another crest to offer a trade, or on an incoming offer to accept. Turn to read your sheet. Flip when ready.' +
      '\nFor a direct swap, bind Trade line to Tab in Game Keys. Start on opposite crests and hold Tab over the other crest for 0.6 seconds.';
    const concealed = stage.dealing;
    if (concealed) {
      crest.Nickname = '';
      target.Nickname = '';
    }
    const angle = 180 + yaw(seat);
    const p = position(seat, table.radius(seats().length), 0.75);
    put('crest:' + seat, crest, p, angle, { concealed, claim, id: pick.id }).seat = seat;
    target.Locked = true;
    target.Tooltip = false;
    put('target:' + seat, target, position(seat, ring, 0.73), angle, { concealed });
    if (concealed) {
      const seal = medal.control(sun, 3.12, '#142732', gold);
      put('seal:' + seat, { ...seal, Nickname: '', Locked: true, Tooltip: false }, motion.below, angle);
    } else {
      identify(pick, seat);
    }
  }

  function mount(state: SwapState, draw?: Draw) {
    put('lines', lettering.support(0, 0), vector(0, -0.5, 0));
    label('title', 'Faction trades', vector(0, 0.55, 4.6), heading.size, heading.ink);
    label('how', '', vector(0, 0.55, 3.21), instruction.size, instruction.ink);
    label('reply', '', vector(0, 0.55, 2.21), instruction.size, instruction.ink);
    function action(key: string, title: string, caption: string, x: number) {
      const tile = put(key, flat.shape(x, 0, 4.12, key === 'start'), vector(x, flat.y, 0));
      if (!stage.dealing && !state.busy) {
        flat.enable(tile.object);
      }
      const data = flat.caption(caption, x, 0);
      put(title, data, vector(x, data.Transform.posY, data.Transform.posZ));
    }
    action('redraft', 'back', 'Redraft', -2.26);
    action('start', 'startTitle', 'Start', 2.26);
    label('help', '', vector(0, 0.55, -3.27), instruction.size, instruction.ink);
    label('status', '', vector(0, 0.55, -4.55), status.size, status.ink);
    const count = seats().length;
    const radius = table.radius(count);
    const scale = table.scale(count);
    // The crest keeps its full diameter even at the narrowest seat.
    const title = Math.max(2.99, 3.32 * scale);
    for (let seat = 1; seat <= count; seat++) {
      const angle = yaw(seat);
      disc('base:' + seat, stage.dealing ? '#233C45' : gold, 4.56, position(seat, radius, 0.55));
      disc('rim:' + seat, stage.dealing ? '#302921' : gold, 3.45, position(seat, ring, 0.55));
      label('targetName:' + seat, '', position(seat, 9.18, 0.81), count > 11 ? 27 : 35, pale, angle);
      label('seat:' + seat, '', position(seat, 13.66, 0.94), 35, gold, angle);
      label('name:' + seat, '', position(seat, radius - title, 0.56), Math.floor(38 * scale), pale, angle);
      label(
        'state:' + seat,
        '',
        position(seat, radius - 4.76 * scale, 0.56),
        Math.floor(status.size * scale),
        status.ink,
        angle
      );
      label(
        'read:' + seat,
        '',
        position(seat, radius - 6.12 * scale, 0.56),
        Math.floor(instruction.size * scale),
        instruction.ink,
        angle
      );
      showCrest(state.picks[seat - 1], seat, draw?.claim);
    }
  }

  function closeSheets(seat: number) {
    delete comparisons[seat];
    const other = sheets.close(`swap:${seat}:other`);
    return sheets.close(`swap:${seat}:own`) || other;
  }

  function clearSheets() {
    comparisons = {};
    sheets.clear();
  }

  function withdraw(offer: Offer) {
    if (comparisons[offer.target] === offer) {
      closeSheets(offer.target);
    }
    remove(offerKey(offer.origin, offer.target));
  }

  function readingHint(state: SwapState, seat: number) {
    if (stage.repair) {
      return;
    }
    const prefix = 'swap:' + seat;
    const other = comparisons[seat];
    const item = stage.objects['state:' + seat];
    let text = item.note ?? '';
    let hint = item.incoming ? 'Drop your crest on an offer to accept' : '';
    if (other && sheets.reading(prefix + ':other')) {
      const pick = state.picks[other.origin - 1];
      text =
        seats()[other.origin - 1] +
        ' offers ' +
        short(pick.name, 15) +
        '   /   ' +
        short(pick.variantName ?? 'Original', 14);
      hint = 'Turn your crest to close both sheets';
    } else if (sheets.reading(prefix + ':own')) {
      text = 'Turn your crest to close the sheet';
    }
    write('read:' + seat, hint);
    write('state:' + seat, text);
  }

  function read(state: SwapState, seat: number, color: PlayerColor, offer?: Offer) {
    const prefix = 'swap:' + seat;
    const hint = () => readingHint(state, seat);
    if (!offer && closeSheets(seat)) {
      hint();
      return;
    }
    const scale = table.scale(seats().length);
    function page(side: string, pick: Faction, x: number) {
      const at = position(seat, table.radius(seats().length), 0.56, x * scale);
      sheets.show(prefix + side, pick, color, { at, yaw: 180 + yaw(seat), scale: scale * 1.24 }, hint);
    }
    page(':own', state.picks[seat - 1], -5.04);
    if (offer) {
      comparisons[seat] = offer;
      page(':other', state.picks[offer.origin - 1], 5.04);
    }
    hint();
  }

  function showOffers(state: SwapState, target: number, incoming: Offer[]) {
    const hint = 'reply:' + target;
    const scale = table.scale(seats().length);
    const radius = table.radius(seats().length);
    if (incoming.length === 0) {
      remove(hint);
    } else if (!stage.objects[hint]) {
      label(
        hint,
        'F to accept   /   Q or E to decline',
        position(target, radius - 7.16 * scale, 0.56),
        Math.floor(instruction.size * scale),
        instruction.ink,
        yaw(target)
      );
    }
    for (let i = 0; i < incoming.length; i++) {
      const offer = incoming[i];
      const key = offerKey(offer.origin, target);
      const { side, depth, diameter } = offerSlot(i, incoming.length);
      const p = position(target, radius - depth * scale, 0.65, side * scale);
      const width = diameter * scale;
      const pick = state.picks[offer.origin - 1];
      const name = seats()[offer.origin - 1] + ' offers ' + pick.name + ' / ' + (pick.variantName ?? 'Original');
      const old = stage.objects[key];
      if (old !== undefined) {
        old.object.setName(name);
        if (old.width !== width) {
          old.width = width;
          old.object.setScale(vector(width / 2, 1, width / 2));
        }
        if (old.p[0] !== p[0] || old.p[2] !== p[2]) {
          old.p = p;
          home(old);
        }
      } else {
        const tile = medal.crest(pick, width, false);
        tile.Nickname = name;
        tile.Description =
          'Press F or drop the receiving crest here to accept. Drop this offer on the crest to compare sheets. Turn to decline or withdraw.';
        const item = put(key, tile, p, 180 + yaw(target), { from: position(offer.origin, ring, 2.8) });
        item.offer = offer;
        item.width = width;
      }
    }
  }

  function showWaiting(state: SwapState, missing: number[]) {
    const first = missing[0] - 1;
    const name = short(state.picks[first].name, 16) + ' (' + seats()[first] + ')';
    write('help', `${seats().length - missing.length} of ${seats().length} ready`);
    message('Waiting for ' + name + (missing.length > 1 ? '  +' + (missing.length - 1) : ''));
  }

  function pause() {
    if (stage.objects.start.rotation) {
      return;
    }
    for (const key of tradeControls) {
      const item = stage.objects[key];
      const { x, y, z } = item.object.getRotation();
      item.rotation = vector(x, y, z);
      motion.park(item.object);
    }
    for (let seat = 1; seat <= seats().length; seat++) {
      stage.objects['crest:' + seat].object.tooltip = false;
    }
    for (const key of ['how', 'reply', 'help', 'status']) {
      write(key, '');
    }
  }

  function resume() {
    if (!stage.objects.start.rotation) {
      return;
    }
    progress.clear();
    for (const key of tradeControls) {
      const item = stage.objects[key];
      if (item.rotation) {
        motion.unpark(item.object, item.p, item.rotation);
        item.rotation = undefined;
      }
    }
    for (let seat = 1; seat <= seats().length; seat++) {
      stage.objects['crest:' + seat].object.tooltip = true;
    }
    flat.enable(stage.objects.start.object);
    flat.enable(stage.objects.redraft.object);
  }

  function seatAccent(pick: Faction, incoming: boolean) {
    if (pick.ready) {
      return status.ink;
    }
    return incoming ? gold : '#89653D';
  }

  function refreshSeat(
    state: SwapState,
    colors: readonly PlayerSeatColor[],
    seat: number,
    row: ReturnType<typeof bySeat>[number]
  ) {
    const pick = state.picks[seat - 1];
    const incoming = row.incoming.length > 0;
    showOffers(state, seat, row.incoming);
    const accent = seatAccent(pick, incoming);
    stage.objects['rim:' + seat].object.setColorTint(pieces.tint(accent));
    stage.objects['base:' + seat].object.setColorTint(pieces.tint(accent));
    write('seat:' + seat, colors[seat - 1] + (pick.ready ? '   /   Ready' : ''));
    const item = stage.objects['state:' + seat];
    item.note = pick.ready ? 'Ready' : note(state, colors, row);
    item.incoming = incoming;
    readingHint(state, seat);
  }

  function refresh(state: SwapState) {
    resume();
    const rows = bySeat(state);
    const colors = seats();
    for (let seat = 1; seat <= colors.length; seat++) {
      refreshSeat(state, colors, seat, rows[seat - 1]);
    }
    lines.routes(rows);
    const missing = waiting(state);
    if (missing.length === 0) {
      write('how', '');
      write('reply', '');
      write('help', 'Flip your crest to reopen trades.');
      message('All factions ready');
      return true;
    }
    write('how', 'Drop your crest on another to offer a trade.');
    write(
      'reply',
      state.offers.length > 0 ? 'Flip an offer to accept. Turn to decline.' : 'Turn your crest to read your sheet.'
    );
    if (missing.length === 1) {
      showWaiting(state, missing);
    } else {
      write('help', 'Flip a crest when ready.');
      message(`${colors.length - missing.length} of ${colors.length} ready`);
    }
    return false;
  }

  return { mount, identify, read, closeSheets, clearSheets, withdraw, showWaiting, pause, refresh };
}
