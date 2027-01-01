import { run, shortestTurn } from './animation';
import { cover, prepare, size, uncover } from './caseCover';
import { createPacking, joiningDeck, land, packingMark, release, withdraw } from './caseTransfers';
import type { PackingServices } from './caseTransfers';
import { inHandOrHidden, isCardOrDeck } from './hands';
import { below } from './motion';
import { position } from './stationModel';
import type { Unplaced } from './stationModel';
import { vector } from './vector';

type Services = PackingServices & {
  model: (this: void, profile: string, path: string, radius: number, contents: GObjectData[]) => Unplaced;
  vats: {
    inner: number;
    decksAngle: number;
    decksRadius: number;
    revivalHeight: number;
    pose: (this: void, angle: number, radius: number) => LuaMultiReturn<[number, number, number, number]>;
  };
};
type Callback = (this: void) => void;
type Book = GObjectData & { GMNotes: string; CustomPDF: { PDFUrl: string } };
const title = 'More decks and tokens';
const loadingBook = packingMark + 'book';

function isCase(data: GObjectData & { Memo?: string }) {
  return (
    data.Name === 'Custom_Model_Bag' &&
    data.GMNotes === 'dz:case' &&
    (data.Memo === 'dz:shared' || data.Nickname === title)
  );
}

function shared(piece?: GObject) {
  return piece && !piece.isDestroyed() && piece.getGMNotes() === 'dz:case' && isCase(piece.getData());
}

function find() {
  return getObjects().find((piece) => shared(piece) && !inHandOrHidden(piece));
}

function take(container: GObject, piece: GObject) {
  if (piece.type === 'Deck' && shared(container)) {
    land(piece);
  }
}

export function createSharedCase(services: Services) {
  const { vats, nextDeckId } = services;
  const { store, accept } = createPacking(services, shared);
  /* Fit the outer curve a quarter inch inside the map's rim. */
  const openingScale = (14.83 - 0.25) / (2 * vats.decksRadius - vats.inner);
  const openingZ = -vats.decksRadius * openingScale;
  let traveling: GObject | undefined;

  function makeCase(contents: GObjectData[]) {
    const data = services.model('decks', '/obj/decal/tarot-deck.obj', 1.08, contents);
    const t = data.Transform;
    position(data, 0, 0.5 + vats.revivalHeight, openingZ);
    t.scaleX = openingScale;
    t.scaleZ = openingScale;
    data.Nickname = title;
    data.GMNotes = 'dz:case';
    data.Memo = 'dz:shared';
    data.Description = 'Right-click and choose Search to take a deck, token or rulebook. Drop it here to put it back.';
    prepare(data, nextDeckId);
    return data;
  }

  function ensure() {
    return find() ?? spawnObjectData({ data: makeCase([]) });
  }

  function restorePiece(piece: GObject) {
    if (isCardOrDeck(piece)) {
      release(piece);
    }
    /* A save drops the PDF callback. The library reissues copies missing from the case. */
    if (piece.getGMNotes() === loadingBook || (piece.type === 'Card' && piece.getGMNotes() === cover)) {
      piece.destruct();
    } else if (piece.type === 'Deck' && !joiningDeck(piece)) {
      uncover(piece);
    } else if (shared(piece)) {
      /* Only replace legacy bags. Keep their pose and any pieces players added. */
      const data = piece.getData();
      if (prepare(data, nextDeckId) && spawnObjectData({ data })) {
        piece.destruct();
      }
    }
  }

  function restore(queue?: GObjectData[]) {
    for (const data of queue ?? []) {
      if (isCase(data)) {
        prepare(data, nextDeckId);
      }
    }
    for (const piece of getObjects()) {
      restorePiece(piece);
    }
  }

  function moving(piece: GObject) {
    return traveling && traveling === piece;
  }

  function move(piece: GObject, centered: boolean, animate?: boolean, done?: Callback) {
    if (moving(piece)) {
      Wait.frames(() => move(piece, centered, animate, done), 2);
      return;
    }
    const p = piece.getPosition();
    const [dockX, height, dockZ, dockYaw] = vats.pose(vats.decksAngle, vats.decksRadius);
    const x = centered ? 0 : dockX;
    const z = centered ? openingZ : dockZ;
    const yaw = centered ? 0 : dockYaw;
    const scale = centered ? openingScale : 1;
    piece.setLock(true);

    function settle() {
      if (!piece.isDestroyed()) {
        piece.setScale(vector(scale, 1, scale));
        piece.setPosition(vector(x, height, z));
        piece.setRotation(vector(0, yaw, 0));
        piece.interactable = true;
      }
      done?.();
    }

    if (!animate || (p.x - x) ** 2 + (p.z - z) ** 2 < 0.01) {
      settle();
      return;
    }
    const startScale = piece.getScale();
    const startYaw = piece.getRotation().y;
    const turn = shortestTurn(startYaw, yaw);
    traveling = piece;
    piece.interactable = false;
    run(
      0,
      1.15,
      (t) => {
        if (piece.isDestroyed()) {
          traveling = undefined;
          done?.();
          return false;
        }
        piece.setScale(vector(startScale.x + (scale - startScale.x) * t, 1, startScale.z + (scale - startScale.z) * t));
        piece.setPosition(
          vector(p.x + (x - p.x) * t, p.y + (height - p.y) * t + 2.8 * Math.sin(Math.PI * t), p.z + (z - p.z) * t)
        );
        piece.setRotation(vector(0, startYaw + turn * t, 0));
        return undefined;
      },
      () => {
        traveling = undefined;
        settle();
      }
    );
  }

  function dock(centered: boolean, animate?: boolean, done?: Callback) {
    const piece = find();
    if (piece) {
      move(piece, centered, animate, done);
      return;
    }
    done?.();
  }

  function books(queue: GObjectData[] | undefined, copies: Book[], centered: boolean, packed: Record<string, boolean>) {
    const queued = queue?.find((data) => isCase(data));
    const bag = queued ? undefined : find();
    if (!bag) {
      if (queued) {
        const contents = (queued.ContainedObjects ??= []);
        for (const data of copies) {
          contents.push(data);
        }
      } else if (queue && queue.length > 0) {
        queue.push(makeCase(copies));
      } else {
        if (!spawnObjectData({ data: makeCase(copies) })) {
          return;
        }
        dock(centered);
      }
      for (const data of copies) {
        packed[data.CustomPDF.PDFUrl] = true;
      }
      return;
    }

    loadBooks(bag, copies, packed);
  }

  /* A live case refuses deposits on the way to the Tanks. Load one PDF at a time off the table. */
  function loadBooks(bag: GObject, copies: Book[], packed: Record<string, boolean>) {
    function insert(index: number) {
      const data = copies[index];
      if (!data || bag.isDestroyed()) {
        return;
      }
      const tag = data.GMNotes;
      const t = data.Transform;
      data.GMNotes = loadingBook;
      data.Locked = true;
      [t.posX, t.posY, t.posZ] = below;
      function put(piece: GObject) {
        if (piece.isDestroyed()) {
          return;
        }
        if (bag.isDestroyed()) {
          piece.destruct();
          return;
        }
        if (bag.spawning || bag.loading_custom || moving(bag)) {
          Wait.frames(() => put(piece), 3);
          return;
        }
        piece.setGMNotes(tag);
        piece.setLock(false);
        if (!bag.putObject(piece)) {
          piece.destruct();
        } else {
          packed[data.CustomPDF.PDFUrl] = true;
        }
        insert(index + 1);
      }
      spawnObjectData({ data, callback_function: put });
    }
    insert(0);
  }

  return {
    shared,
    size,
    find,
    ensure,
    withdraw,
    land,
    take,
    restore,
    store,
    accept,
    moving,
    dock,
    case: makeCase,
    books,
  };
}
