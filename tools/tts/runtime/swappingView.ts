import * as motion from './motion';
import { home, ring } from './swappingBoard';
import type { Board, Draw, Progress, Services } from './swappingBoard';
import { bySeat, note, offerSlot, settled, short } from './swappingOffers';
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
  progress: Progress,
  seated: (this: void, seat: number) => boolean
) {
  const { stage, position, yaw, put, remove, label, write, message } = board;
  const { instruction, status, heading } = lettering;
  let arcs: VectorLineParameter[] = [];
  let build: { attempt: object; label: string } | undefined;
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
    stage.objects['crest:' + seat].object.setName(name);
    write('name:' + seat, short(pick.name, 18) + '   /   ' + short(variant, 14));
  }

  /* The token on the ring is the faction's only piece: drag it to offer a swap, turn it to read, flip it when ready. */
  function showCrest(pick: Faction, seat: number, claim?: Draw['claim']) {
    const crest = medal.crest(pick, 3.12, false);
    crest.Description =
      'Drag your crest onto another crest to offer a swap. Turn it (Q or E) to read your sheet. Flip it (F) when ready; that declines its offers.' +
      '\nFor a direct swap, bind Trade line to Tab in Game Keys. Start on opposite crests and hold Tab over the other crest for 0.6 seconds.';
    const concealed = stage.dealing;
    if (concealed) {
      crest.Nickname = '';
    }
    const angle = 180 + yaw(seat);
    put('crest:' + seat, crest, position(seat, ring, 0.73), angle, { concealed, claim, id: pick.id }).seat = seat;
    if (concealed) {
      const seal = medal.control(sun, 3.12, '#142732', gold);
      put('seal:' + seat, { ...seal, Nickname: '', Locked: true, Tooltip: false }, motion.below, angle);
    } else {
      identify(pick, seat);
    }
  }

  function mount(state: SwapState, draw?: Draw) {
    if (build?.attempt !== state.busy) {
      arcs = [];
      build = undefined;
    }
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
    const scale = table.scale(count);
    /* Each seat reads top to bottom: its crest on the ring, incoming offers, then these labels. */
    const row = (line: number) => ring + (6.2 + 1.1 * line) * scale;
    for (let seat = 1; seat <= count; seat++) {
      const angle = yaw(seat);
      disc('rim:' + seat, stage.dealing ? '#302921' : gold, 3.45, position(seat, ring, 0.55));
      label('name:' + seat, '', position(seat, row(0), 0.56), Math.floor(38 * scale), pale, angle);
      label('seat:' + seat, '', position(seat, row(1), 0.56), Math.floor(35 * scale), gold, angle);
      label('state:' + seat, '', position(seat, row(2), 0.56), Math.floor(status.size * scale), status.ink, angle);
      label(
        'read:' + seat,
        '',
        position(seat, row(3), 0.56),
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
    let hint = '';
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
    /*
     * Sheets lean up in front of the seat, tilted toward the player.
     * They lean further back than play's reading sheet, so the top view shows their face too.
     */
    function page(side: string, pick: Faction, x: number) {
      const at = position(seat, table.radius(seats().length) - 4.12 * scale, 0.51 + 1.55 * scale, x * scale);
      sheets.show(prefix + side, pick, color, { at, yaw: 180 + yaw(seat), pitch: 50, scale: scale * 0.925 }, hint);
    }
    page(':own', state.picks[seat - 1], -3.9);
    if (offer) {
      comparisons[seat] = offer;
      page(':other', state.picks[offer.origin - 1], 3.9);
    }
    hint();
  }

  function showOffers(state: SwapState, target: number, incoming: Offer[]) {
    const hint = 'reply:' + target;
    const scale = table.scale(seats().length);
    if (incoming.length === 0) {
      remove(hint);
    } else if (!stage.objects[hint]) {
      label(
        hint,
        'Q or E to accept   /   F to decline',
        position(target, ring + 10.6 * scale, 0.56),
        Math.floor(instruction.size * scale),
        instruction.ink,
        yaw(target)
      );
    }
    for (let i = 0; i < incoming.length; i++) {
      const offer = incoming[i];
      const key = offerKey(offer.origin, target);
      const { side, depth, diameter: width } = offerSlot(i, incoming.length, scale, ring, Math.PI / seats().length);
      const p = position(target, ring + depth, 0.65, side);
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
          'Turn this offer (Q or E) to accept the swap. Flip it (F) to decline or withdraw it. Drop it on the crest to compare both sheets.';
        const item = put(key, tile, p, 180 + yaw(target), { from: position(offer.origin, ring, 2.8) });
        item.offer = offer;
        item.width = width;
      }
    }
  }

  function waitingName(state: SwapState, seat: number) {
    return short(state.picks[seat - 1].name, 16) + ' (' + seats()[seat - 1] + ')';
  }

  /* Seats nobody sits in don't count, unless nobody is seated at all. */
  function readyCount(state: SwapState) {
    const all = state.picks.map((_, i) => i + 1);
    const seatedSeats = all.filter((seat) => seated(seat));
    const counted = seatedSeats.length > 0 ? seatedSeats : all;
    const ready = counted.filter((seat) => state.picks[seat - 1].ready).length;
    return `${ready} of ${counted.length} ready`;
  }

  function showWaiting(state: SwapState, missing: number[]) {
    const name = waitingName(state, missing[0]);
    write('help', readyCount(state));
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
    if (build && build.attempt === stage.active?.busy) {
      showBuild(build.label);
    }
  }

  function showBuild(label: string) {
    const { how, lines } = stage.objects;
    how.object.setPosition(vector(0, 0.55, 0));
    how.object.setScale(vector(1.7, 1, 1.7));
    for (let seat = 1; seat <= seats().length; seat++) {
      write('read:' + seat, '');
      write('state:' + seat, '');
    }
    lines.object.setVectorLines(arcs);
    write('how', label);
  }

  /**
   * Each arc faces its crest.
   * Fill it once, when that faction's data arrives.
   */
  function preparing(label: string) {
    const attempt = stage.active?.busy;
    if (typeof attempt !== 'object') {
      return;
    }
    if (build?.attempt !== attempt) {
      arcs = [];
      const count = seats().length;
      for (let seat = 1; seat <= count; seat++) {
        const points: VectorTuple[] = [];
        for (let i = -10; i <= 10; i++) {
          points.push(position(seat + (i * 0.47) / 10, ring - 2.4, 1.53));
        }
        arcs.push({ points, thickness: 0.07, color: pieces.tint('#775C3C') });
      }
      build = { attempt, label };
      if (!stage.repair) {
        showBuild(label);
      }
    } else {
      build.label = label;
      write('how', label);
    }
  }

  function assembled(seat: number) {
    const arc = arcs[seat - 1];
    if (!arc) {
      return;
    }
    const objects = stage.objects;
    arc.color = pieces.tint('#FFCF79');
    arc.thickness = 0.16;
    if (stage.repair) {
      return;
    }
    objects.lines.object.setVectorLines(arcs);
    const rim = objects['rim:' + seat].object;
    const dim = pieces.tint('#89653D');
    const light = pieces.tint('#FFCF79');
    motion.run(0, 0.42, (t) => {
      if (stage.objects !== objects || arc !== arcs[seat - 1] || rim.isDestroyed()) {
        return false;
      }
      rim.setColorTint({
        r: light.r + (dim.r - light.r) * t,
        g: light.g + (dim.g - light.g) * t,
        b: light.b + (dim.b - light.b) * t,
      });
      return undefined;
    });
  }

  function resume() {
    if (!stage.objects.start.rotation) {
      return;
    }
    if (arcs.length > 0) {
      arcs = [];
      build = undefined;
      const { lines, how } = stage.objects;
      lines.object.setVectorLines([]);
      how.object.setPosition(how.p);
      how.object.setScale(vector(1, 1, 1));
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
    write('seat:' + seat, colors[seat - 1] + (pick.ready ? '   /   Ready' : ''));
    const item = stage.objects['state:' + seat];
    item.note = pick.ready ? 'Ready' : note(state, colors, row);
    readingHint(state, seat);
  }

  function refresh(state: SwapState) {
    resume();
    const rows = bySeat(state);
    const colors = seats();
    for (let seat = 1; seat <= colors.length; seat++) {
      refreshSeat(state, colors, seat, rows[seat - 1]);
    }
    const { missing, done, startable } = settled(state, seated);
    if (done) {
      write('how', '');
      write('reply', '');
      write('help', 'Click Start, or flip a crest to reopen trades.');
      message('All factions ready');
      return true;
    }
    write('how', 'Drag your crest onto another crest to offer a swap.');
    write(
      'reply',
      state.offers.length > 0
        ? 'Turn an offer to accept it. Flip it to decline.'
        : 'Turn your crest to read your sheet.'
    );
    if (startable) {
      /* The last open seat has nobody left to trade with. */
      write('help', 'Click Start to begin.');
      message('Waiting for ' + waitingName(state, missing[0]));
    } else if (missing.length === 1) {
      showWaiting(state, missing);
    } else {
      write('help', 'Flip your crest when ready.');
      message(readyCount(state));
    }
    return false;
  }

  return {
    mount,
    preparing,
    assembled,
    identify,
    read,
    closeSheets,
    clearSheets,
    withdraw,
    showWaiting,
    pause,
    refresh,
  };
}
