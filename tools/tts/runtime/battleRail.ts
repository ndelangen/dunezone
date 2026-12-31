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

type ButtonLayout = { x: number; z: number; chosen?: boolean; width?: number; depth?: number };

const button = '#453B30';
const ink = '#FFF5DF';
const muted = '#D7CBB4';
const options = { left: 'Left side won', right: 'Right side won', none: 'No winner' };

function readiness(pieces: Pieces, token: GObject, ready: boolean) {
  const lines: VectorLineParameter[] = [];
  const n = ready ? 1 : 30;
  const color = pieces.tint(ready ? '#69DB7C' : '#FFD43B');
  for (let dash = 0; dash < n; dash++) {
    const points: VectorTuple[] = [];
    const count = ready ? 96 : 4;
    for (let i = 0; i <= count; i++) {
      const angle = ((dash + ((ready ? 1 : 0.59) * i) / count) * Math.PI * 2) / n;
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

  function claim(play: Play, battle: Battle, key: SideKey) {
    const x = slots[key];
    const side = battle.sides[key];
    const row = faction(play, side);
    if (!row || !side) {
      const { object } = place(battle, key, 'claim', model(pieces, 'claim', button), x, 1.625, 0, true);
      const title = 'Claim ' + key;
      object.setName(title);
      object.setDescription('Click to plan, flip to claim or drop a faction token here. ' + battle.name);
      label(battle, key + 'Claim', x, key === 'left' ? 0.31 : 0, title, 30, ink);
      if (key === 'left') {
        label(battle, 'role', x, -0.14, 'Aggressor,', 23, muted);
        label(battle, 'ties', x, -0.49, 'normally wins ties', 23, muted);
      }
      return;
    }
    const data = crest(row, 3.92, false);
    data.CustomImage.CustomTile.Thickness = 0.1;
    const item = place(battle, key, 'seat' + row.seat, data, x, 1.635, 0, true);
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
      return table.notify("There isn't enough room on that side.", color);
    }
    battle.center = center;
    battle.above = above;
    show(play);
  }

  function action(
    battle: Battle,
    key: Control,
    part: Button,
    { x, z, chosen = false, width = 1, depth = 1 }: ButtonLayout,
    text: string,
    hint: string
  ) {
    const data = model(pieces, part, chosen ? '#FFD772' : button);
    data.Transform.scaleX = width;
    data.Transform.scaleZ = depth;
    const { object } = place(battle, key, part, data, x, 1.625, z, true);
    object.setName(text);
    object.setDescription(hint);
    object.setColorTint(data.ColorDiffuse);
    const size = key === 'control' && part === 'choice' ? 20 : 23;
    label(battle, key + 'Label', x, z, text, size, chosen ? ground : ink);
    return object;
  }

  function prepare(play: Play, battle: Battle) {
    const claimed = battle.sides.left ?? battle.sides.right;
    if (claimed) {
      action(
        battle,
        'plan',
        'left',
        { x: -1.08, z: -3.06, chosen: true },
        'Battle plan',
        'Click or flip to visit your private wheel.'
      );
    }
    const cancel = action(
      battle,
      'control',
      claimed ? 'right' : 'cancel',
      { x: claimed ? 1.08 : 0, z: -3.06 },
      claimed ? 'Cancel' : 'Cancel battle',
      'Click to cancel. Q moves the panel above the target, E below.'
    );
    cancel.clearContextMenu();
    cancel.addContextMenuItem('Above the target', (color) => shift(play, true, color));
    cancel.addContextMenuItem('Below the target', (color) => shift(play, false, color));
  }

  function votes(battle: Battle) {
    for (const key of sides) {
      const choice = battle.sides[key]?.choice;
      if (choice) {
        label(battle, key + 'Vote', slots[key], -2.36, options[choice], 20, ink, 1.59);
      }
    }
  }

  function waiting(battle: Battle) {
    const { tableChoice } = battle;
    if (tableChoice) {
      label(battle, 'waiting', 0, 0.86, 'Table · ' + options[tableChoice], 16, ink, 1.59);
      return;
    }
    const left = battle.sides.left!;
    const right = battle.sides.right!;
    if (!left.choice && !right.choice) {
      return;
    }
    const pending = left.choice ? right : left;
    const message = left.choice && right.choice ? 'Calls differ' : 'Waiting for ' + seats()[pending.seat - 1];
    label(battle, 'waiting', 0, 0.86, message, 18, ink, 1.59);
  }

  function results(battle: Battle) {
    const left = battle.sides.left!;
    const right = battle.sides.right!;
    const { tableChoice } = battle;
    votes(battle);
    function chosen(key: keyof typeof options) {
      return tableChoice ? tableChoice === key : left.choice === key || right.choice === key;
    }
    action(
      battle,
      'left',
      'left',
      { x: -1.08, z: -3.06, chosen: chosen('left') },
      'Left won',
      'Click if the aggressor won.'
    );
    action(
      battle,
      'right',
      'right',
      { x: 1.08, z: -3.06, chosen: chosen('right') },
      'Right won',
      'Click if the defender won.'
    );
    action(
      battle,
      'none',
      'choice',
      { x: 0, z: 0, chosen: chosen('none'), width: 0.83, depth: 0.94 },
      'No winner',
      'Click if neither side won.'
    );
    action(
      battle,
      'control',
      'choice',
      { x: 0, z: -0.97, width: 0.96, depth: 0.72 },
      'Resolve battle',
      tableChoice
        ? "Click to confirm the table's call."
        : 'Click to accept a single call. Conflicting calls give no winner.'
    );
    waiting(battle);
  }

  function show(play: Play, seconds?: number) {
    const battle = play.battle!;
    secondsLeft = seconds;
    items.begin();
    strike.show(battle);
    place(battle, 'tray', 'panel', model(pieces, 'panel', ground), 0, 1.55, 0, false);
    if (battle.stage === 'revealed') {
      results(battle);
    } else if (battle.stage === 'opening') {
      turnBacks(0);
    } else {
      for (const key of sides) {
        claim(play, battle, key);
      }
      if (seconds !== undefined) {
        label(battle, 'count', 0, 0, String(seconds), 48, ink, 1.61);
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
