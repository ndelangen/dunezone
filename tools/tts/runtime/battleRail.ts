import { createBattlePieces, ground, model } from './battlePieces';
import type { Button, Pieces } from './battlePieces';
import { choose } from './battlePlace';
import { faction, hit, sides, slots } from './battleState';
import type { Battle, Control, Play, SideKey } from './battleState';
import type { createMedal } from './medal';
import { createStrike } from './strike';
import type { createTabletop } from './tabletop';
import { vector } from './vector';

type Services = {
  pieces: Pieces;
  table: Pick<ReturnType<typeof createTabletop>, 'notify' | 'participating'>;
  seats: (this: void) => readonly PlayerSeatColor[];
  crest: ReturnType<typeof createMedal>['crest'];
};

type Action = {
  part: Button;
  x: number;
  z: number;
  chosen?: boolean;
  width?: number;
  depth?: number;
  text: string;
  hint: string;
};

const button = '#453B30';
const ink = '#FFF5DF';
const muted = '#D7CBB4';
const options = { left: 'Left side won', right: 'Right side won', none: 'No winner' };
const solid = { dashes: 1, segments: 96, fraction: 1, tint: '#69DB7C' };
const dashed = { dashes: 30, segments: 4, fraction: 0.59, tint: '#FFD43B' };

function readiness(pieces: Pieces, token: GObject, ready: boolean) {
  const lines: VectorLineParameter[] = [];
  const { dashes, segments, fraction, tint } = ready ? solid : dashed;
  const color = pieces.tint(tint);
  for (let dash = 0; dash < dashes; dash++) {
    const points: VectorTuple[] = [];
    for (let i = 0; i <= segments; i++) {
      const angle = ((dash + (fraction * i) / segments) * Math.PI * 2) / dashes;
      points.push(vector(1.084 * Math.cos(angle), 0.056, 1.084 * Math.sin(angle)));
    }
    lines.push({ points, thickness: 0.044, color });
  }
  token.setVectorLines(lines);
}

/* Captions show public claims and votes only. The private wheel owns its plan. */
export function createBattleRail({ pieces, table, seats, crest }: Services) {
  const strike = createStrike(pieces);
  const items = createBattlePieces(pieces);
  const { place, label, turnBacks } = items;
  let secondsLeft: number | undefined;

  function openClaim(battle: Battle, key: SideKey) {
    const x = slots[key];
    const data = model(pieces, 'claim', button);
    const { object } = place(battle, key, { kind: 'claim', data, x, y: 1.625, z: 0, active: true });
    const title = 'Claim ' + key;
    object.setName(title);
    object.setDescription('Click to plan, flip to claim or drop a faction token here. ' + battle.name);
    label(battle, key + 'Claim', { x, z: key === 'left' ? 0.31 : 0, text: title, size: 30, tint: ink });
    if (key === 'left') {
      label(battle, 'role', { x, z: -0.14, text: 'Aggressor,', size: 23, tint: muted });
      label(battle, 'ties', { x, z: -0.49, text: 'normally wins ties', size: 23, tint: muted });
    }
  }

  function claim(play: Play, battle: Battle, key: SideKey) {
    const side = battle.sides[key];
    const row = faction(play, side);
    if (!row || !side) {
      openClaim(battle, key);
      return;
    }
    const data = crest(row, 3.92, false);
    data.CustomImage.CustomTile.Thickness = 0.1;
    const item = place(battle, key, { kind: 'seat' + row.seat, data, x: slots[key], y: 1.635, z: 0, active: true });
    item.object.setName(row.name + (side.ready ? '   /   Ready' : '   /   Preparing'));
    item.object.setDescription(
      side.ready
        ? 'Click or flip to undo Ready.'
        : 'Click your crest to plan. Click another crest or flip to mark it ready. Turn to release this side.'
    );
    if (item.ready !== side.ready) {
      item.ready = side.ready;
      readiness(pieces, item.object, side.ready);
    }
  }

  function shift(play: Play, above: boolean, color: PlayerColor) {
    const battle = play.battle;
    if (battle?.stage !== 'preparing' || !table.participating(color)) {
      return;
    }
    const center = choose(play, battle.point, above);
    if (!center) {
      table.notify("There isn't enough room on that side.", color);
      return;
    }
    battle.center = center;
    battle.above = above;
    show(play);
  }

  function action(
    battle: Battle,
    key: Control,
    { part, x, z, chosen = false, width = 1, depth = 1, text, hint }: Action
  ) {
    const data = model(pieces, part, chosen ? '#FFD772' : button);
    data.Transform.scaleX = width;
    data.Transform.scaleZ = depth;
    const { object } = place(battle, key, { kind: part, data, x, y: 1.625, z, active: true });
    object.setName(text);
    object.setDescription(hint);
    object.setColorTint(data.ColorDiffuse);
    const size = key === 'control' && part === 'choice' ? 20 : 23;
    label(battle, key + 'Label', { x, z, text, size, tint: chosen ? ground : ink });
    return object;
  }

  function prepare(play: Play, battle: Battle) {
    const claimed = battle.sides.left ?? battle.sides.right;
    if (claimed) {
      action(battle, 'plan', {
        part: 'left',
        x: -1.08,
        z: -3.06,
        chosen: true,
        text: 'Battle plan',
        hint: 'Click or flip to visit your private wheel.',
      });
    }
    const cancel = action(battle, 'control', {
      part: claimed ? 'right' : 'cancel',
      x: claimed ? 1.08 : 0,
      z: -3.06,
      text: claimed ? 'Cancel' : 'Cancel battle',
      hint: 'Click to cancel. Q moves the panel above the target, E below.',
    });
    cancel.clearContextMenu();
    cancel.addContextMenuItem('Above the target', (color) => shift(play, true, color));
    cancel.addContextMenuItem('Below the target', (color) => shift(play, false, color));
  }

  function votes(battle: Battle) {
    for (const key of sides) {
      const choice = battle.sides[key]?.choice;
      if (choice) {
        label(battle, key + 'Vote', {
          x: slots[key],
          z: -2.36,
          text: options[choice],
          size: 20,
          tint: ink,
          height: 1.59,
        });
      }
    }
  }

  function waiting(battle: Battle) {
    const { tableChoice } = battle;
    if (tableChoice) {
      label(battle, 'waiting', {
        x: 0,
        z: 0.86,
        text: 'Table · ' + options[tableChoice],
        size: 16,
        tint: ink,
        height: 1.59,
      });
      return;
    }
    const left = battle.sides.left!;
    const right = battle.sides.right!;
    if (!left.choice && !right.choice) {
      return;
    }
    const pending = left.choice ? right : left;
    const message = left.choice && right.choice ? 'Calls differ' : 'Waiting for ' + seats()[pending.seat - 1];
    label(battle, 'waiting', { x: 0, z: 0.86, text: message, size: 18, tint: ink, height: 1.59 });
  }

  function results(battle: Battle) {
    const left = battle.sides.left!;
    const right = battle.sides.right!;
    const { tableChoice } = battle;
    votes(battle);
    function chosen(key: keyof typeof options) {
      return tableChoice ? tableChoice === key : left.choice === key || right.choice === key;
    }
    action(battle, 'left', {
      part: 'left',
      x: -1.08,
      z: -3.06,
      chosen: chosen('left'),
      text: 'Left won',
      hint: 'Click if the aggressor won.',
    });
    action(battle, 'right', {
      part: 'right',
      x: 1.08,
      z: -3.06,
      chosen: chosen('right'),
      text: 'Right won',
      hint: 'Click if the defender won.',
    });
    action(battle, 'none', {
      part: 'choice',
      x: 0,
      z: 0,
      chosen: chosen('none'),
      width: 0.83,
      depth: 0.94,
      text: 'No winner',
      hint: 'Click if neither side won.',
    });
    action(battle, 'control', {
      part: 'choice',
      x: 0,
      z: -0.97,
      width: 0.96,
      depth: 0.72,
      text: 'Resolve battle',
      hint: tableChoice
        ? "Click to confirm the table's call."
        : 'Click to accept a single call. Conflicting calls give no winner.',
    });
    waiting(battle);
  }

  function show(play: Play, seconds?: number) {
    const battle = play.battle!;
    secondsLeft = seconds;
    items.begin();
    strike.show(battle);
    place(battle, 'tray', { kind: 'panel', data: model(pieces, 'panel', ground), x: 0, y: 1.55, z: 0, active: false });
    if (battle.stage === 'revealed') {
      results(battle);
    } else if (battle.stage === 'opening') {
      turnBacks(0);
    } else {
      for (const key of sides) {
        claim(play, battle, key);
      }
      if (seconds !== undefined) {
        label(battle, 'count', { x: 0, z: 0, text: String(seconds), size: 48, tint: ink, height: 1.61 });
      } else {
        prepare(play, battle);
      }
    }
    items.sweep();
  }

  function clear() {
    strike.clear();
    items.clear();
    secondsLeft = undefined;
  }

  function repair(object: GObject, play: Play) {
    const battle = play.battle;
    items.repair(object, () => {
      if (play.battle === battle) {
        show(play, secondsLeft);
      }
    });
  }

  return {
    strike,
    show,
    shift,
    turnBacks,
    clear,
    repair,
    hit,
    key: items.key,
    home: items.home,
    restore: items.restore,
  };
}
