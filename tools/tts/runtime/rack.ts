import type { createMedal, Trim } from './medal';
import * as motion from './motion';
import { vector } from './vector';

type Crest = ReturnType<typeof createMedal>['crest'];
type Family = { rows: (Parameters<Crest>[0] & { id: string })[]; index: number; enabled: boolean };
type Item = { family: Family; choice: string; object: GObject };
type Data = GObjectData & { GMNotes: string; ColorDiffuse: ColorInput; AttachedVectorLines?: Trim[] };
const exitDuration = 0.18;

function dress(object: GObject, data: Data) {
  object.setName(data.Nickname ?? '');
  object.setDescription(data.Description ?? '');
  object.setColorTint(data.ColorDiffuse);
  /* TTS saves points3, but setVectorLines reads points. */
  const lines = (data.AttachedVectorLines ?? []).map((line) => {
    const live: VectorLineParameter & { points3?: VectorInput[] } = Object.assign(line, { points: line.points3 });
    delete live.points3;
    return live;
  });
  object.setVectorLines(lines);
}

/* The catalogue owns the choices. The rack holds only the physical crests. */
export function createRack(crest: Crest) {
  const parked = new Map<Family, GObject>();
  const leaving = new Map<Family, Item>();

  function spawn(family: Family, data: GObjectData) {
    if (family.rows.length > 1) {
      /* TTS numbers states from one and omits the active face from States. */
      const states: Record<string, GObjectData> = {};
      for (let i = 0; i < family.rows.length; i++) {
        const row = family.rows[i];
        if (i + 1 !== family.index) {
          const face = crest(row, data.Transform.scaleX * 2, family.enabled);
          face.GMNotes = 'dz:draft:variant:' + row.id;
          face.Hands = false;
          face.Sticky = false;
          face.Snap = false;
          face.Grid = false;
          face.DragSelectable = false;
          face.Transform.rotY = 180;
          states[String(i + 1)] = face;
        }
      }
      data.States = states;
    }
    return spawnObjectData({ data });
  }

  function clear() {
    parked.clear();
    leaving.clear();
  }

  function finishExits() {
    for (const { object } of leaving.values()) {
      if (!object.isDestroyed()) {
        motion.park(object);
      }
    }
    leaving.clear();
  }

  function store(item: Item, delay?: number | false) {
    const { object, family } = item;
    object.setGMNotes('dz:draft:parked:' + item.choice);
    object.setName('');
    object.setDescription('');
    object.setVectorLines([]);
    parked.set(family, object);
    /* A zero delay starts the shrink animation immediately. */
    if (delay === undefined || delay === false) {
      motion.park(object);
      return;
    }
    motion.cancel(object);
    object.setLock(true);
    object.interactable = false;
    object.highlightOff();
    leaving.set(family, item);
    const radius = object.getScale().x;
    motion.run(
      delay,
      exitDuration,
      (t) => {
        if (leaving.get(family) !== item || object.isDestroyed()) {
          return false;
        }
        const r = radius * (1 - 0.94 * t);
        object.setScale(vector(r, 1, r));
        return undefined;
      },
      () => {
        leaving.delete(family);
        motion.park(object);
      }
    );
  }

  function take(family: Family, data: Data) {
    let object = parked.get(family);
    parked.delete(family);
    leaving.delete(family);
    if (!object || object.isDestroyed()) {
      return undefined;
    }
    if (family.rows.length > 1 && object.getStateId() !== family.index) {
      object = object.setState(family.index);
      if (!object) {
        return undefined;
      }
    }
    const t = data.Transform;
    object.setGMNotes(data.GMNotes);
    object.setScale(vector(t.scaleX, t.scaleY, t.scaleZ));
    dress(object, data);
    motion.unpark(object, vector(t.posX, t.posY, t.posZ), vector(0, t.rotY, 0));
    object.setLock(data.Locked === true);
    object.interactable = !data.Locked;
    return object;
  }

  return { exitDuration, spawn, clear, finishExits, store, dress, take };
}
