import { hasHolder } from './hands';
import { arc, find, home, stow, stowed, unstow } from './motion';
import { centerSpot, createPlan, dealSpot, near, slotOf, stage, treacherySpot, wells } from './supplyLayout';
import type { PlanServices, SupplyOpening, SupplyPlay, SupplyStage } from './supplyLayout';
import { prepareTrays, revealTrays } from './supplyTrays';
import type { TrayServices } from './supplyTrays';
import { role as treachery } from './treachery';
import { vector } from './vector';

export type SupplyServices<T extends SupplyPlay = SupplyPlay> = PlanServices &
  TrayServices & {
    shown: (this: void) => SupplyStage | undefined;
    update: (this: void, play: T) => void;
    sync: (this: void, play: T) => void;
    publicDraw: (this: void, piece: GObject | undefined) => boolean;
    drawOccupied: (this: void) => boolean;
  };

function supply(tag?: string) {
  const slot = slotOf(tag);
  if (slot === 'treachery' || slot === 'spice' || slot === 'storm') {
    return wells[slot];
  }
  return undefined;
}

function atDraw(piece: GObject) {
  const { x, z } = piece.getPosition();
  return near(x, z, wells.treachery.x, wells.treachery.z);
}

function lowerDeck(piece: GObject) {
  const p = piece.getPosition();
  piece.setPosition(vector(p.x, p.y + 0.95, p.z));
  arc(piece, p, 0, 0.54, 0);
}

function revealDeck(piece: GObject, animate?: boolean) {
  if (animate && Time?.time !== undefined && stowed(piece)) {
    Wait.time(() => {
      if (!piece.isDestroyed()) {
        unstow(piece, true, lowerDeck);
      }
    }, 0.3);
  } else {
    unstow(piece, true);
  }
}

export function createSupplyBays<T extends SupplyPlay>(services: SupplyServices<T>) {
  const { shown, publicDraw, drawOccupied, update, sync } = services;
  let reserve: GObject | undefined;
  let centering: GObject | undefined;

  function visible(well: NonNullable<ReturnType<typeof supply>>) {
    return shown() === 'all' || (shown() === 'treachery' && well === wells.treachery);
  }

  function defer(play: SupplyPlay, data: GObjectData) {
    const well = play.opening && supply(data.GMNotes);
    const t = data.Transform;
    return well && !visible(well) && near(t.posX, t.posZ, well.x, well.z);
  }

  /* Motion.restore finishes interrupted flights before we read the saved GUID. */
  function landed(opening: SupplyOpening) {
    const id = opening.shuffleOnArrival;
    if (id === undefined) {
      return;
    }
    opening.shuffleOnArrival = undefined;
    const deck = find(id);
    if (publicDraw(deck) && deck?.type === 'Deck' && atDraw(deck)) {
      deck.shuffle();
    }
  }

  function returnDraw(opening: SupplyOpening, piece: GObject) {
    if (!publicDraw(piece) || drawOccupied()) {
      return;
    }
    const { x, z } = wells.treachery;
    const height = 0.52 + piece.getBoundsNormalized().size.y / 2;
    piece.setRotation(vector(0, 180, 180));
    opening.shuffleOnArrival = piece.getGUID();
    arc(piece, vector(x, height, z), 0.06, 0.76, 1.8, () => landed(opening));
  }

  /* A fresh pile descends onto the deal spot. A public pile from an older save slides over. */
  function centerDraw(piece: GObject, spot: VectorTuple) {
    const hidden = stowed(piece);
    function moveDraw() {
      if (!atDraw(piece) || !publicDraw(piece)) {
        return;
      }
      centering = piece;
      if (hidden) {
        piece.setPosition(vector(spot[0], spot[1] + 0.95, spot[2]));
      }
      home(piece, spot, [0, 180, 180]);
    }
    if (hidden) {
      unstow(piece, true, moveDraw);
    } else {
      moveDraw();
    }
  }

  function stageQueue(play: SupplyPlay) {
    for (const data of play.queue ?? []) {
      const t = data.Transform;
      if (shown() === 'treachery' && data.GMNotes === treachery) {
        const spot = treacherySpot(play);
        t.posX = spot[0];
        t.posZ = spot[2];
      } else if (defer(play, data) && t.posY >= 0) {
        t.posY -= 5;
      }
    }
  }

  /* Only an unlocked deck at the deal spot can return to the draw pile. */
  function stageSupply(piece: GObject, opening?: SupplyOpening, animate?: boolean) {
    const well = supply(piece.getGMNotes());
    if (!well || hasHolder(piece.held_by_color)) {
      return undefined;
    }
    const { x, z } = piece.getPosition();
    if (!visible(well)) {
      /* Older saves parked decks beyond the rim. Their memos still identify them. */
      if (stowed(piece) || near(x, z, well.x, well.z)) {
        stow(piece);
      }
      return undefined;
    }
    if (well !== wells.treachery || !opening) {
      revealDeck(piece, animate);
      return undefined;
    }
    const spot = centerSpot(opening);
    if (shown() === 'treachery') {
      centerDraw(piece, spot);
      return undefined;
    }
    unstow(piece, true);
    if (opening.centerDeal && near(x, z, spot[0], spot[2]) && !piece.getLock()) {
      return piece;
    }
    return undefined;
  }

  /* Preserve the GUID and order of each deck already on the table. */
  function supplies(play: SupplyPlay, animate?: boolean) {
    const { opening } = play;
    let draw: GObject | undefined;
    let ambiguous = false;
    stageQueue(play);
    for (const piece of getObjects()) {
      const candidate = stageSupply(piece, opening, animate);
      if (candidate) {
        if (draw) {
          ambiguous = true;
        }
        draw = candidate;
      }
    }
    if (opening) {
      if (draw && !ambiguous) {
        returnDraw(opening, draw);
      }
      opening.centerDeal = shown() === 'treachery' ? true : undefined;
    }
  }

  function bays(play: T, animate: boolean | undefined, done: (this: void) => void) {
    const trays = prepareTrays(services, play.queue, shown() !== 'all', animate);
    reserve = trays.reserve;
    revealTrays(trays.arriving, done, () => {
      supplies(play, animate);
      if (shown() === 'all') {
        Wait.frames(() => update(play), 2);
      } else {
        sync(play);
      }
    });
  }

  return {
    plan: createPlan(services),
    stage,
    dealSpot,
    treacherySpot,
    defer,
    landed,
    bays,
    reserve: () => reserve,
    centering: () => centering,
  };
}
