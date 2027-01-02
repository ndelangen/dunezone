import { wrap } from './animation';
import { hasHolder } from './hands';
import { home } from './motion';
import { current, identify, prepare, ready } from './predictionState';
import type { Draft, Faction, Kit, Play, Row } from './predictionState';
import { createPredictionView } from './predictionView';
import * as prompt from './prompt';
import type { Occupant } from './seatPlan';
import { digits } from './spiceTags';
import type { createTableKit } from './tableKit';

type TableKit = ReturnType<typeof createTableKit>;
type Services = {
  seats: TableKit['seats'];
  seating: Pick<TableKit['seating'], 'occupant'>;
  table: Pick<TableKit['table'], 'station' | 'scale' | 'participating' | 'inHandOrHidden' | 'notify'>;
  pieces: Pick<TableKit['pieces'], 'deck' | 'tile' | 'tint' | 'rounded' | 'printUrl'>;
  files: Pick<TableKit['files'], 'url'>;
};
type Dialog = { play: Play; row: Row; player: Occupant; prefix: string; draft: Draft };

function editDraft(action: string, roster: Faction[], draft: Draft) {
  const index = action.startsWith('pick') ? digits(action.slice(4)) : undefined;
  if (index !== undefined && roster[index - 1] !== undefined) {
    draft.choice = index;
    return true;
  }
  if (action === 'plus' || action === 'minus') {
    draft.turn = Math.max(1, draft.turn + (action === 'plus' ? 1 : -1));
    return true;
  }
  return false;
}

export function createPrediction(kit: Services, setupTargets: readonly string[]) {
  const { table, seats, seating, pieces } = kit;
  const view = createPredictionView(kit);
  const peeks = new Map<Row, object>();
  let cards: Partial<Record<number, GObject>> = {};
  let dialog: Dialog | undefined;
  let version = 0;
  let elapsed = 0;

  function lookup(object: GObject, play: Play) {
    const [index, kind] = identify(object);
    if (kind === 'seal' && index !== undefined) {
      const card = cards[index];
      if (card && !card.isDestroyed() && card.getGUID() === object.getGUID()) {
        return play.predictions?.rows[index - 1];
      }
    }
    return undefined;
  }

  function spawn(index: number, row: Row, rows: Row[]) {
    // Leave room for two sealed predictions below the faction items.
    let prior = 0;
    for (const other of rows) {
      if (other === row) {
        break;
      }
      if (other.seat === row.seat && other.sealed) {
        prior++;
      }
    }
    const count = seats().length;
    const position = table.station(count, row.seat, -7.1, prior % 2 === 0 ? -1.47 : 0.78);
    const scale = table.scale(count);
    let data: GObjectData;
    if (row.front && row.back) {
      data = pieces.deck('Prediction', [{ front: row.front, back: row.back }]);
      data.Transform.scaleX = 0.6;
      data.Transform.scaleZ = 0.6;
    } else {
      // A homebrew faction can seal a prediction without a published card.
      data = pieces.tile('Prediction', row.token, row.token, 1.65, false, row.color);
    }
    data.Nickname = row.owner + ' prediction';
    data.GMNotes = `dz:prediction:${index}:seal`;
    data.Hands = false;
    data.Sticky = false;
    data.Snap = false;
    data.Grid = false;
    data.HideWhenFaceDown = false;
    data.DragSelectable = false;
    const t = data.Transform;
    t.posX = position.x;
    t.posY = 1.12 + prior * 0.05;
    t.posZ = position.z;
    t.rotY = wrap(180 - (360 * (row.seat - 1)) / count);
    t.rotZ = row.revealed ? 0 : 180;
    t.scaleX *= scale;
    t.scaleY *= scale;
    t.scaleZ *= scale;
    return spawnObjectData({ data });
  }

  function paint(card: GObject, roster: Faction[], row: Row) {
    card.UI.setXml('');
    if (!row.revealed) {
      card.setDescription('Q or E to check privately. Move the card into the open and flip to reveal.');
      return;
    }
    const selected = roster[row.choice! - 1];
    card.setName(`${row.owner} predicted ${selected.name} (${selected.owner}), turn ${row.turn}`);
    card.setDescription('');
    view.print(card, roster, row);
  }

  function close(immediate = false) {
    dialog = undefined;
    if (!prompt.owns('predictionPad')) {
      return;
    }
    if (immediate) {
      prompt.clear();
    } else {
      prompt.dismiss('predictionPad', true);
    }
  }

  function show(play: Play, row: Row, reason: 'phase' | 'refresh' | 'check') {
    const player = seating.occupant(row.owner);
    if (!player || !play.predictions) {
      close(true);
      return;
    }
    const mounted = prompt.owns('predictionPad');
    if (!mounted && !prompt.available()) {
      return;
    }
    if (dialog?.row !== row || dialog.player !== player) {
      const { owner, front, choice, turn } = row;
      dialog = { play, row, player, prefix: `predict_${++version}_`, draft: { owner, front, choice, turn } };
    } else if (mounted && reason !== 'refresh') {
      return;
    }
    view.show(play.predictions.roster, dialog.draft, dialog.prefix, reason === 'phase' ? 'enter' : 'restore');
  }

  /* The roster can settle after the last seat event, including on a fresh load. */
  function tick(play: Play, delta: number) {
    elapsed += delta;
    if (elapsed < 0.5 || play.queue) {
      return;
    }
    elapsed = 0;
    const row = current(play);
    if (row && !row.sealed) {
      show(play, row, 'check');
    }
  }

  function phase(play: Play, redraw?: boolean) {
    const p = play.predictions;
    if (!p || play.queue) {
      close();
      return;
    }
    const active = current(play);
    if (active && !active.sealed) {
      show(play, active, redraw ? 'refresh' : 'phase');
    } else {
      close();
    }
    for (let i = 0; i < p.rows.length; i++) {
      const row = p.rows[i];
      const existing = cards[i + 1];
      if (row.sealed && (!existing || existing.isDestroyed())) {
        const card = spawn(i + 1, row, p.rows);
        cards[i + 1] = card;
        paint(card, p.roster, row);
      }
    }
  }

  function restoreCards({ roster, rows }: NonNullable<Play['predictions']>) {
    for (const object of getObjects()) {
      const [index, kind] = identify(object);
      if (index !== undefined && rows[index - 1] !== undefined) {
        if (kind === 'seal') {
          cards[index] = object;
          paint(object, roster, rows[index - 1]);
        } else if (kind === 'turn' || kind === 'faction') {
          /* Older saves already store the dial values in the row. */
          object.destruct();
        }
      }
    }
  }

  function reset() {
    dialog = undefined;
    /* A save can retain the private panel even though the new script has no draft. */
    if (UI.getXml?.()?.includes('id="predictionPad"')) {
      prompt.clear();
    }
  }

  function start(play: Play, resuming?: boolean) {
    cards = {};
    peeks.clear();
    dialog = undefined;
    const p = play.predictions;
    if (!p) {
      return;
    }
    for (const inlay of play.inlays ?? []) {
      const faction = p.roster[inlay.seat - 1];
      if (faction !== undefined) {
        faction.emblemObj ??= inlay.emblemObj;
      }
    }
    restoreCards(p);
    if (play.opening?.ordered) {
      phase(play, resuming);
    }
  }

  function changed(play: Play, changedSeat?: PlayerColor) {
    const row = current(play);
    if (!row || row.sealed) {
      return;
    }
    /* A seat event can precede the roster change. Retire the previous buttons immediately. */
    if (changedSeat === row.owner) {
      close(true);
    }
    /* Hotseat checks XML visibility again only when the panel redraws. */
    Wait.frames(() => {
      if (current(play) === row && !row.sealed && !play.queue) {
        show(play, row, 'refresh');
      }
    }, 2);
  }

  function canChoose(play: Play, player: Pick<Player, 'color'>, id: string, active: Dialog) {
    const { row } = active;
    return (
      current(play) === row &&
      !row.sealed &&
      row.owner === player.color &&
      seating.occupant(row.owner) === active.player &&
      id.startsWith(active.prefix)
    );
  }

  function choose(player?: Pick<Player, 'color'>, id = '', play?: Play) {
    if (!player || !play?.predictions || dialog?.play !== play || play.queue) {
      return;
    }
    if (!canChoose(play, player, id, dialog)) {
      return;
    }
    const { row, draft, prefix } = dialog;
    const { roster } = play.predictions;
    const action = id.slice(prefix.length);
    if (editDraft(action, roster, draft)) {
      view.show(roster, draft, prefix, 'edit');
    } else if (action === 'confirm' && draft.choice !== undefined) {
      row.choice = draft.choice;
      row.turn = draft.turn;
      row.sealed = true;
      phase(play);
      printToAll(row.owner + ' sealed a prediction.', pieces.tint('#EABA71'));
    }
  }

  function tryRotate(
    object: GObject,
    flip: number,
    oldFlip: number,
    play: Play,
    color: PlayerColor,
    spin: number,
    oldSpin: number
  ) {
    const row = lookup(object, play);
    if (!row || row.revealed) {
      return true;
    }
    if (!table.participating(color)) {
      return false;
    }
    if (flip === oldFlip) {
      if (color === row.owner && spin !== oldSpin && play.predictions) {
        const token = {};
        peeks.set(row, token);
        view.peek(object, play.predictions.roster, row);
        Wait.frames(() => {
          if (peeks.get(row) === token) {
            peeks.delete(row);
            if (!object.isDestroyed()) {
              object.UI.setXml('');
            }
          }
        }, 240);
      }
      return false;
    }
    if (hasHolder(object.held_by_color)) {
      return false;
    }
    if (table.inHandOrHidden(object)) {
      table.notify('Move the prediction into the open before flipping it.', color);
      return false;
    }
    return true;
  }

  function rotate(object: GObject, flip: number, oldFlip: number, play: Play, color: PlayerColor) {
    const row = lookup(object, play);
    if (
      !row ||
      !play.predictions ||
      !table.participating(color) ||
      flip === oldFlip ||
      row.revealed ||
      table.inHandOrHidden(object)
    ) {
      return;
    }
    row.revealed = true;
    peeks.delete(row);
    paint(object, play.predictions.roster, row);
    printToAll(object.getName() + '.', pieces.tint('#EABA71'));
  }

  function drop(object: GObject, play: Play) {
    const row = lookup(object, play);
    if (!row) {
      return undefined;
    }
    if (!row.revealed) {
      if (peeks.delete(row)) {
        object.UI.setXml('');
      }
      home(object, undefined, [0, object.getRotation().y, 180]);
    }
    return true;
  }

  return {
    prepare: (kits: Kit[]) => prepare(kits, seats(), setupTargets),
    ready,
    identify,
    reset,
    start,
    phase,
    tick,
    changed,
    choose,
    tryRotate,
    rotate,
    drop,
    view,
  };
}
