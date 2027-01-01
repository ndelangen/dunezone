import { seatColors } from '../seatColors';
import { createCharacters, glyphLayout, nativeLabel, tracking } from './letterFit';
import type { Face, Label, Point, Unicode, Widths } from './letterFit';
import { below } from './motion';
import { taggedSeat } from './ring';
import { vector } from './vector';

type Services = {
  letters: Widths;
  unicode?: Unicode;
  model: (this: void, path: string) => string;
  url: (this: void, path: string) => string;
  tint: (this: void, hex: string) => ColorLettersGuaranteed;
  board: { polarLettering: number; lettering: number };
  onlyFor: (this: void, piece: GObject) => void;
};
type Views = {
  hideNames?: boolean;
  hiddenNameViews?: Partial<Record<PlayerColor, boolean>>;
};
type Play = Views & {
  details?: Face[];
  labels: Label[];
  insetLabels?: boolean | number;
};

const fontRoot = '/obj/copperplate/';
const parkedY = -3;
const viewers: PlayerColor[] = ['Grey', 'Black', ...seatColors];
const batchTag = 'dz:letters:';

/* A saved false lets a player see names even when the storm marker hides them by default. */
function hiddenFor(play: Views, color: PlayerColor) {
  return play.hiddenNameViews?.[color] ?? play.hideNames === true;
}

function nameView(play: Views) {
  const hidden = viewers.filter((color) => hiddenFor(play, color));
  return { hidden, y: hidden.length === viewers.length ? parkedY : -0.5 };
}

function hide(piece: GObject, hidden: PlayerColor[]) {
  piece.attachInvisibleHider('dz:names', hidden.length > 0, hidden);
}

function toggleNames(play: Views, color: PlayerColor) {
  const choice = !hiddenFor(play, color);
  play.hiddenNameViews ??= {};
  if (choice === (play.hideNames === true)) {
    delete play.hiddenNameViews[color];
  } else {
    play.hiddenNameViews[color] = choice;
  }
  const { hidden, y } = nameView(play);
  for (const piece of getObjects()) {
    if (taggedSeat(piece.getGMNotes(), batchTag) !== undefined) {
      hide(piece, hidden);
      /* The first reader raises the names and the last parks them. Preloads sit farther down. */
      if (play.hideNames && piece.getPosition().y >= parkedY) {
        piece.setPosition(vector(0, y, 0));
      }
    }
  }
}

function transform(posX: number, posY: number, posZ: number, rotX = 0, scale = 1, scaleY = 1) {
  return { posX, posY, posZ, rotX, rotY: 0, rotZ: 0, scaleX: scale, scaleY, scaleZ: scale };
}

function support(x: number, z: number) {
  return {
    Name: 'BlockSquare',
    Locked: true,
    Tooltip: false,
    ColorDiffuse: { r: 0, g: 0, b: 0, a: 0 },
    Transform: transform(x, -0.65, z),
  } satisfies GObjectData;
}

function findBatches(play: Play) {
  const existing: Partial<Record<number, GObject>> = {};
  const origins: Partial<Record<number, Point>> = {};
  for (const piece of getObjects()) {
    const tag = piece.getGMNotes();
    const territory = taggedSeat(tag, 'dz:terrain:');
    if (territory !== undefined) {
      piece.tooltip = play.hideNames === true;
      const face = play.details?.[territory - 1];
      if (face?.band) {
        origins[territory] = face.landing ?? piece.getPosition();
      }
    }
    const batch = taggedSeat(tag, batchTag);
    if (batch !== undefined) {
      existing[batch] = piece;
    }
  }
  return { existing, origins };
}

export function createLettering({ letters, unicode, model, url, tint, board, onlyFor }: Services) {
  const { characters, short } = createCharacters(unicode);

  function compose(label: Label, children: GObjectData[], height: number, em?: number, face?: Face, origin?: Point) {
    const palette = url(em !== undefined ? '/obj/books/foil.png' : fontRoot + 'ink.png');
    const layout = glyphLayout(letters, label, em, face, origin);
    if (!layout) {
      return undefined;
    }
    const { rows, scale, parked } = layout;
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      let x = layout.x - (row.width * scale) / 2;
      const z = layout.z + ((rows.length - 1) / 2 - i) * 94 * scale;
      for (const ch of row.text) {
        if (ch !== ' ') {
          children.push({
            Name: 'Custom_Model',
            Locked: true,
            Tooltip: false,
            DragSelectable: false,
            Hands: false,
            Sticky: false,
            Grid: false,
            Snap: false,
            CustomMesh: {
              MeshURL: model(fontRoot + ch.charCodeAt(0) + '.obj'),
              DiffuseURL: palette,
              ColliderURL: model(fontRoot + 'collider.obj'),
              MaterialIndex: 3,
              TypeIndex: 4,
              Convex: false,
              CastShadows: false,
              CustomShader: { SpecularIntensity: 0, FresnelStrength: 0, SpecularSharpness: 1 },
            },
            Transform: transform(x, parked ? parkedY : height, z, 0, scale, 0.005),
          });
        }
        x += (letters[ch] + tracking) * scale;
      }
    }
    return layout;
  }

  /* Keep the parent below the felt so only the gold faces of the glyphs show. */
  function caption(text: string, width: number, em: number, x: number, z: number) {
    const children: GObjectData[] = [];
    const label = { name: text, x: 0.5, y: 0.5, width };
    if (text.length > 56 || !compose(label, children, 1.12, em) || children.length === 0) {
      return undefined;
    }
    return {
      Name: 'BlockSquare',
      Locked: true,
      Tooltip: false,
      DragSelectable: false,
      Hands: false,
      Sticky: false,
      ChildObjects: children,
      ColorDiffuse: { r: 0, g: 0, b: 0, a: 0 },
      Transform: transform(x, -0.59, z),
    } satisfies GObjectData;
  }

  function native(label: Label, height: number, face?: Face, origin?: Point) {
    const { text, x, z, fontSize } = nativeLabel(label, face, origin, unicode);
    const safe = text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
    return {
      Name: '3DText',
      Locked: true,
      Tooltip: false,
      Hands: false,
      Text: { Text: safe, fontSize: fontSize === 0 ? 1 : fontSize, colorstate: tint('#210F05') },
      Transform: transform(x, fontSize === 0 ? parkedY : height, z, 90),
    } satisfies GObjectData;
  }

  /* Fit missing blocks into the deal's wait. A reveal or reload supersedes pending placements. */
  let revision = 0;
  function schedule(data: GObjectData, delay: number, current: number, prepare: (this: void, piece: GObject) => void) {
    function spawn() {
      if (revision === current) {
        prepare(spawnObjectData({ data }));
      }
    }
    if (delay === 0) {
      spawn();
    } else {
      Wait.frames(spawn, delay);
    }
  }

  function place(blocks: GObjectData[], frames: number, prepare: (this: void, piece: GObject) => void) {
    revision++;
    const current = revision;
    for (let i = 0; i < blocks.length; i++) {
      const data = blocks[i];
      const delay = Math.floor(i * Math.min(1, frames / blocks.length));
      schedule(data, delay, current, prepare);
    }
  }

  /* Every label contributes children, even after a previous label requested a refit. */
  function addLabel(play: Play, i: number, children: GObjectData[], origin?: Point) {
    const label = play.labels[i];
    const height = 0.5 + (label.polar ? board.polarLettering : board.lettering);
    const face = play.details?.[i];
    const layout = compose(label, children, height, undefined, face, origin);
    if (layout) {
      return (layout.adjusted && !play.insetLabels) || (layout.tight && play.insetLabels !== 2);
    }
    children.push(native(label, height, face, origin));
    return !!face?.band && play.insetLabels !== 2;
  }

  function start(play: Play, preload = false, frames = 0) {
    const { existing, origins } = findBatches(play);
    const [x, y, z] = preload ? below : vector(0, nameView(play).y, 0);
    function prepare(piece: GObject) {
      hide(piece, nameView(play).hidden);
      if (preload) {
        onlyFor(piece);
      } else {
        piece.setInvisibleTo([]);
      }
      piece.interactable = false;
    }

    const missing: GObjectData[] = [];
    let children: GObjectData[] = [];
    let batch = 0;
    let refit = false;

    /* Upgrade only batches where the original lettering collided with the inset. */
    function add() {
      batch++;
      const piece = existing[batch];
      if (piece && !refit) {
        piece.setPosition(vector(x, y, z));
        prepare(piece);
      } else {
        piece?.destruct();
        missing.push({
          Name: 'BlockSquare',
          Locked: true,
          Tooltip: false,
          Sticky: false,
          DragSelectable: false,
          GMNotes: batchTag + batch,
          ChildObjects: children,
          Transform: transform(x, y, z),
        });
      }
      children = [];
      refit = false;
    }

    for (let i = 0; i < play.labels.length; i++) {
      if (addLabel(play, i, children, origins[i + 1])) {
        refit = true;
      }
      if (children.length >= 50 || i === play.labels.length - 1) {
        add();
      }
    }
    place(missing, preload ? frames : 0, prepare);
    play.insetLabels = 2;
  }

  return {
    heading: { size: 50, ink: '#EABA71' },
    action: { size: 42, ink: '#F2EEE3' },
    instruction: { size: 38, ink: '#F5E9CE' },
    status: { size: 34, ink: '#A8C7C5' },
    characters,
    short,
    caption,
    support,
    toggleNames,
    start,
  };
}
