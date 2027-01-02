import { cleanName } from './label';
import { taggedSeat } from './ring';
import { draftUrl, savedId, sheetTag, sheetUrls } from './sheetUrls';
import type { ResolveFile } from './sheetUrls';
import type { createTabletop } from './tabletop';

type Pose = { at: VectorTuple; yaw: number; pitch?: number; scale: number };
type Variant = { id?: string; name: string; variantName?: string; sheet?: unknown };
type Changed = (this: void, ready: boolean) => void;
type Slot = { id?: string; page?: GObject };
type Saved = GObjectData & { Memo?: string; CustomPDF?: { PDFUrl: string; PDFPage: number } };
type Services = {
  seats: (this: void) => readonly PlayerSeatColor[];
  table: {
    onlyFor: (this: void, piece: GObject, owner?: PlayerSeatColor) => void;
    notify: (this: void, message: string, color: PlayerColor) => void;
  };
  resolve: ResolveFile;
};

export const paperThickness = 0.08;
type Geometry = Pick<ReturnType<typeof createTabletop>, 'scale' | 'radius' | 'privateWidth' | 'handEdge'>;

export function sheetSpace(table: Geometry, count: number) {
  const scale = 2.8;
  const halfHeight = 2 * scale;
  const wing = table.privateWidth(count) / 2;
  const halfWidth = halfHeight * 0.72;
  const left = wing + 0.6 + halfWidth;
  /* Check the inside corner against the next seat's private area in its own coordinates. */
  const angle = (2 * Math.PI) / count;
  const near = table.radius(count) / table.scale(count) - halfHeight;
  const needed = wing + 0.5 + (left + halfWidth) * Math.cos(angle);
  const offset = count <= 4 ? 0.6 : Math.max(0.6, needed / Math.sin(angle) - near);
  const beside = offset + halfHeight <= table.handEdge;
  return {
    scale,
    across: beside ? -left : 0,
    depth: beside ? -offset : -table.handEdge - 0.8 - halfHeight,
    booksBehind: beside ? 0 : 2 * halfHeight + 0.8,
  };
}

function pageData(tag: string, name: string, url: string, pose: Pose, bookmark = 0) {
  const { at, scale } = pose;
  return {
    Name: 'Custom_PDF',
    Nickname: name,
    GMNotes: tag,
    Locked: true,
    Hands: false,
    Sticky: false,
    Snap: false,
    Grid: false,
    DragSelectable: false,
    CustomPDF: { PDFUrl: url, PDFPage: bookmark },
    Transform: {
      posX: at[0],
      posY: at[1],
      posZ: at[2],
      rotX: pose.pitch ?? 0,
      rotY: pose.yaw,
      rotZ: 0,
      scaleX: scale,
      scaleY: paperThickness,
      scaleZ: scale,
    },
  } satisfies Saved;
}

function page(tag: string, name: string, url: string, pose: Pose, bookmark?: number) {
  return spawnObjectData({ data: pageData(tag, name, url, pose, bookmark) });
}

function spawnSheet(data: Saved, id: string): GObject | undefined {
  data.Memo = sheetTag + id;
  return spawnObjectData({ data });
}

const shield = 'shield:';

export function createSheets({ seats, table, resolve }: Services) {
  let open: Partial<Record<string, Slot>> = {};
  const urls = sheetUrls(resolve);

  function protect(key: string, piece: GObject) {
    const seat = taggedSeat(key, shield);
    if (seat !== undefined) {
      table.onlyFor(piece, seats()[seat - 1]);
    }
  }

  /* A save includes physical PDFs, but TTS drops callbacks still waiting on the publisher. */
  function pendingSeats() {
    const pending: { seat: number; id: string }[] = [];
    for (const key of Object.keys(open)) {
      const seat = taggedSeat(key, shield);
      const slot = open[key];
      if (seat !== undefined && slot?.id && !slot.page) {
        pending.push({ seat, id: slot.id });
      }
    }
    return pending.length > 0 ? pending : undefined;
  }

  function reading(key: string) {
    const slot = open[key];
    return slot && !slot.page?.isDestroyed();
  }

  function close(key: string) {
    const slot = open[key];
    delete open[key];
    if (!slot) {
      return false;
    }
    urls.cancel(key, slot.id);
    if (slot.page) {
      if (slot.page.isDestroyed()) {
        return false;
      }
      slot.page.destruct();
    }
    return true;
  }

  function displayPage(key: string, slot: Slot, name: string, pose: Pose, url?: string) {
    if (url && slot.id) {
      slot.page = spawnSheet(pageData(sheetTag + key, name, url, pose), slot.id);
    }
    if (slot.page) {
      protect(key, slot.page);
    } else {
      delete open[key];
    }
  }

  /* A slot owns both the pending request and its eventual physical page. */
  function show(key: string, row: Variant, color: PlayerColor, pose: Pose, changed?: Changed) {
    if (reading(key) && open[key]?.id === row.id) {
      return;
    }
    close(key);
    const slot: Slot = { id: row.id };
    open[key] = slot;
    const name = cleanName(row.name + '   /   ' + (row.variantName ?? 'Original'), 'preserve');
    function display(url?: string) {
      if (open[key] !== slot) {
        return;
      }
      displayPage(key, slot, name, pose, url);
      if (!slot.page) {
        table.notify('Could not load the faction sheet for ' + name + '. Try again later.', color);
      }
      changed?.(slot.page !== undefined);
    }
    const draft = key === 'draft' ? draftUrl(row) : undefined;
    if (key === 'draft' && !draft) {
      display();
      return;
    }
    urls.lookup(row.id, key, display, draft);
  }

  function inspect(row: Variant, color: PlayerColor, pose: Pose, changed: Changed) {
    if (open.draft && open.draft.id === row.id && close('draft')) {
      changed(false);
      return;
    }
    show('draft', row, color, pose, changed);
  }

  function clear() {
    open = {};
    urls.reset(false);
    for (const piece of getObjects()) {
      if ((piece.getGMNotes() ?? '').startsWith(sheetTag)) {
        piece.destruct();
      }
    }
  }

  // Keep the saved page until a newer edition spawns. Read its bookmark at replacement time.
  function restorePage(key: string, piece: GObject) {
    protect(key, piece);
    const saved: Saved = piece.getData();
    const pdf = saved.CustomPDF;
    const id = savedId(saved.Memo, pdf?.PDFUrl);
    const slot: Slot = { id, page: piece };
    open[key] = slot;
    urls.lookup(id, key, (url) => {
      if (!id || !url || open[key] !== slot || piece.isDestroyed() || !pdf || url === pdf.PDFUrl) {
        return;
      }
      const data: Saved = piece.getData();
      if (!data.CustomPDF) {
        return;
      }
      delete data.GUID;
      data.CustomPDF.PDFUrl = url;
      const replacement = spawnSheet(data, id);
      if (replacement) {
        protect(key, replacement);
        slot.page = replacement;
        piece.destruct();
      }
    });
  }

  function restore() {
    open = {};
    urls.reset(true);
    for (const piece of getObjects()) {
      const tag = piece.getGMNotes();
      if (taggedSeat(tag, sheetTag + shield) !== undefined) {
        restorePage(tag.slice(sheetTag.length), piece);
      }
    }
  }

  return { pendingSeats, reading, close, pageData, page, show, inspect, clear, restore };
}
