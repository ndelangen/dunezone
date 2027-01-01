import { backOf, cover, doubleBack, protectedDeck, uncover } from './caseCover';
import type { NextDeckId } from './caseCover';
import { hasHolder, inHandOrHidden, isCardOrDeck } from './hands';
import { below } from './motion';
import { halfCard } from './openingState';
import { vector } from './vector';

export type PackingServices = {
  nextDeckId: NextDeckId;
  reserveSheets: (this: void, data: GObjectData) => void;
  onlyFor: (this: void, piece: GObject) => void;
};
export type Inspection = LuaMultiReturn<[boolean, string?, string?]>;
type Finish = (this: void, problem?: string) => void;
const issue = 'Check the deck and the case. The cards are still on the table.';
export const packingMark = 'dz:packing:';

function mark(piece: GObject) {
  piece.memo = packingMark + (piece.memo ?? '');
  piece.interactable = false;
  piece.setLock(true);
}

export function release(piece: GObject) {
  const memo = piece.memo ?? '';
  if (memo.startsWith(packingMark)) {
    piece.memo = memo.slice(packingMark.length);
    piece.interactable = true;
    piece.setLock(false);
  }
}

export function joiningDeck(piece: GObject) {
  return (piece.memo ?? '').startsWith('dz:joining-');
}

/* Search can replace a deck while it falls. Check the landed deck even if its GUID changed. */
export function land(piece: GObject) {
  if (piece.type !== 'Deck') {
    return;
  }
  function landed() {
    if (piece.isDestroyed() || joiningDeck(piece) || (piece.memo ?? '').startsWith(packingMark)) {
      return;
    }
    if (piece.spawning || hasHolder(piece.held_by_color) || piece.isSmoothMoving?.()) {
      Wait.frames(landed, 2);
      return;
    }
    uncover(piece);
  }
  Wait.frames(landed, 8);
}

export function withdraw(
  bag: GObject,
  matches: (this: void, data: GObjectData) => boolean,
  spot: VectorTuple,
  done: (this: void, piles: GObject[] | undefined) => void,
  joining?: string,
  resume?: boolean
) {
  const piles: GObject[] = [];
  function pin(piece: GObject) {
    if (joining !== undefined) {
      piece.memo = joining;
      piece.interactable = false;
      piece.setLock(true);
    } else {
      mark(piece);
    }
  }

  function takePiles() {
    /* Take the highest index first so the remaining indices stay valid. */
    const contents = bag.getData().ContainedObjects ?? [];
    let height = spot[1];
    function takePile(i: number) {
      const data = contents[i];
      if (!matches(data)) {
        return;
      }
      const half = halfCard * Math.max(1, data.ContainedObjects?.length ?? 0);
      const pack = bag.takeObject({
        index: i,
        position: vector(spot[0], height + half, spot[2]),
        rotation: vector(0, 180, 180),
        smooth: false,
      });
      if (!pack) {
        return;
      }
      pin(pack);
      piles.push(pack);
      height = height + 2 * half + 0.03;
    }
    for (let i = contents.length - 1; i >= 0; i--) {
      takePile(i);
    }
  }

  if (resume) {
    for (const piece of getObjects()) {
      if (piece.memo === joining) {
        piles.push(piece);
      }
    }
  } else {
    takePiles();
  }
  if (piles.length === 0) {
    done([]);
    return false;
  }

  function finishPiece(piece: GObject, failed: boolean) {
    if (piece.isDestroyed()) {
      return true;
    }
    if (joining !== undefined && piece.memo === joining) {
      piece.memo = '';
      piece.interactable = true;
      piece.setLock(false);
    } else {
      release(piece);
    }
    if (inHandOrHidden(piece)) {
      failed = true;
    }
    if (failed) {
      land(piece);
    }
    return failed;
  }

  function finish(failed: boolean) {
    for (const piece of piles) {
      failed = finishPiece(piece, failed);
    }
    done(failed ? undefined : piles);
  }

  function ready() {
    return piles.every((piece) => piece.isDestroyed() || !piece.spawning);
  }
  function failed() {
    finish(true);
  }
  /* Wait both for Search and for any replacement cards created by removing covers. */
  function unwrap() {
    for (let i = 0; i < piles.length; i++) {
      const piece = piles[i];
      if (piece.isDestroyed() || inHandOrHidden(piece)) {
        failed();
        return;
      }
      const card = uncover(piece);
      if (card !== piece) {
        piles[i] = card;
        pin(card);
      }
    }
    Wait.condition(() => finish(false), ready, 60, failed);
  }
  Wait.condition(unwrap, ready, 60, failed);
  return true;
}

function putCoveredDeck(
  bag: GObject,
  pile: GObject,
  expected: { count: number; tag: string; name: string },
  done: Finish,
  fail: (this: void) => void
) {
  function confirm(id: string) {
    if (!pile.isDestroyed() || bag.isDestroyed()) {
      fail();
      return;
    }
    const entries = bag.getObjects() as ObjectData[];
    if (entries.some((item) => item.guid === id)) {
      done();
      return;
    }
    fail();
  }

  if (pile.isDestroyed() || bag.isDestroyed() || pile.getQuantity() !== expected.count + 1 || !protectedDeck(pile)) {
    fail();
    return;
  }
  pile.setName(expected.name);
  pile.setGMNotes(expected.tag);
  release(pile);
  const id = pile.getGUID();
  bag.putObject(pile);
  Wait.frames(() => confirm(id), 2);
}

export function createPacking(services: PackingServices, shared: (this: void, piece: GObject) => boolean | undefined) {
  const packing = new Set<GObject>();

  function createCover(bag: GObject, pile: GObject, back: string) {
    /* A hand return must clear the collider before TTS can drop the newly formed deck in the bag. */
    const pos = pile.getPosition();
    const target = bag.getPosition();
    if ((pos.x - target.x) ** 2 + (pos.z - target.z) ** 2 < 9) {
      pile.setPosition(vector(pos.x, target.y + 3, pos.z));
    }
    const data: GObjectData = doubleBack(back, services.nextDeckId);
    const t = data.Transform;
    [t.posX, t.posY, t.posZ] = below;
    data.Locked = true;
    return spawnObjectData({ data });
  }

  function store(bag: GObject, pile: GObject, role: string | undefined, title: string | undefined, done: Finish) {
    const original = pile.getData();
    const sheet = backOf(original);
    if (!sheet || bag.isDestroyed()) {
      done(issue);
      return;
    }
    const expected = {
      tag: role ?? original.GMNotes ?? '',
      count: Math.max(1, pile.getQuantity()),
      name: title ?? original.Nickname ?? '',
    };
    services.reserveSheets(original);

    const guard = createCover(bag, pile, sheet.back);
    if (!guard) {
      done(issue);
      return;
    }
    guard.interactable = false;
    services.onlyFor(guard);
    mark(pile);
    pile.setRotation(vector(0, 180, 180));

    function fail() {
      if (!guard.isDestroyed()) {
        guard.destruct();
      }
      if (!pile.isDestroyed()) {
        release(pile);
        uncover(pile);
      }
      done(issue);
    }

    function insert() {
      if (pile.isDestroyed() || guard.isDestroyed() || bag.isDestroyed()) {
        fail();
        return;
      }
      /* TTS places the lower card at the bottom, even when two cards form a new deck. */
      const p = pile.getPosition();
      guard.setPosition(vector(p.x, p.y - 1, p.z));
      guard.setLock(false);
      release(pile);
      const deck = pile.putObject(guard);
      if (!deck) {
        fail();
        return;
      }
      pile = deck;
      mark(pile);
      Wait.frames(() => putCoveredDeck(bag, pile, expected, done, fail), 3);
    }
    Wait.condition(
      insert,
      () => guard.isDestroyed() || pile.isDestroyed() || (!guard.spawning && !guard.loading_custom && !pile.spawning),
      12,
      fail
    );
  }

  /* Intercept hand returns before Search can display the face of the bottom card. */
  function accept(bag: GObject, piece: GObject, inspect: (this: void, data: GObjectData) => Inspection) {
    if (!isCardOrDeck(piece) || !shared(bag) || protectedDeck(piece)) {
      return true;
    }
    const data = piece.getData();
    if (!backOf(data) || (data.ContainedObjects ?? [data]).some((card) => card.GMNotes === cover)) {
      return false;
    }
    const [allow, role, name] = inspect(data);
    if (allow && !packing.has(piece)) {
      packing.add(piece);
      Wait.frames(() => {
        function finish(problem?: string) {
          packing.delete(piece);
          if (problem !== undefined) {
            printToAll(problem);
          }
        }
        if (
          piece.isDestroyed() ||
          bag.isDestroyed() ||
          piece.getLock() ||
          inHandOrHidden(piece) ||
          hasHolder(piece.held_by_color)
        ) {
          finish();
          return;
        }
        store(bag, piece, role, name, finish);
      }, 2);
    }
    return false;
  }

  return { store, accept };
}
