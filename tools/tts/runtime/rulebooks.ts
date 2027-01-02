import { site } from './files';
import { bookUrl, createEditions, description } from './rulebooksEditions';
import type { Edition, FetchBooks, Library, Marks } from './rulebooksEditions';
import { chapter, createBookLayout } from './rulebooksLayout';
import type { Game, Grid, Pose, Services, Stage } from './rulebooksLayout';
import { paperThickness } from './sheets';
import { containsOnly, idChars } from './sheetUrls';
import { stage as supplyStage } from './supplyLayout';
import type { createTableKit } from './tableKit';
import { vector } from './vector';
import type { Preview } from './welcome';

type Kit = ReturnType<typeof createTableKit>;
type Volume = { page: GObject; label?: GObject };
type Saved = GObjectData & { CustomPDF?: { PDFUrl: string; PDFPage: number } };
type Pages = Partial<Record<string, GObject>>;
type Job = { reader: Reader; rule: Library; grid: Grid; index: number };
type Reader = {
  key: string;
  stage: Stage;
  seat?: number;
  play?: Game;
  marks: Marks;
  volumes: Partial<Record<number, Volume>>;
  source?: GObject;
  guide?: true | 'fallback';
  slug?: string;
  request?: string;
  job?: Job;
};

const prefix = 'dz:reader:';
const oldLamp = 'dz:rulebook:';
const letters = idChars + 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const guideHint = 'Type a page number here. Right-click the Worthless symbol to close the guide or open the rulebooks.';

function readerKey(tag: string, chars: string) {
  if (tag.startsWith(prefix)) {
    let end = prefix.length;
    while (end < tag.length && chars.includes(tag[end])) {
      end++;
    }
    if (end > prefix.length) {
      return tag.slice(prefix.length, end);
    }
  }
  return undefined;
}

function pdf(piece: GObject) {
  const data: Saved = piece.getData();
  return data.CustomPDF;
}

function obsoleteFixture(tag: string) {
  return (
    (tag.startsWith(oldLamp) && containsOnly(tag.slice(oldLamp.length), letters)) ||
    tag.startsWith('dz:binding:') ||
    tag.startsWith('dz:booknav:')
  );
}

/* Keep the first copy of each open PDF per seat. */
function keepPage(
  pages: Partial<Record<number, Pages>>,
  seats: readonly PlayerSeatColor[],
  tag: string,
  piece: GObject
) {
  const key = readerKey(tag, '0123456789');
  const seat = key === undefined ? undefined : Number(key);
  const url = pdf(piece)?.PDFUrl;
  if (seat === undefined || !seats[seat - 1] || url === undefined) {
    return piece.destruct();
  }
  const copies = (pages[seat] ??= {});
  if (copies[url]) {
    return piece.destruct();
  }
  copies[url] = piece;
  return undefined;
}

function savedPages(seats: readonly PlayerSeatColor[]) {
  const pages: Partial<Record<number, Pages>> = {};
  for (const piece of getObjects()) {
    const tag = piece.getGMNotes() ?? '';
    if (obsoleteFixture(tag)) {
      piece.destruct();
    } else if (tag.startsWith(prefix)) {
      keepPage(pages, seats, tag, piece);
    }
  }
  return pages;
}

export function createRulebooks(
  kit: Pick<Kit, 'files' | 'sheets' | 'sharedCase' | 'seats' | 'table' | 'pieces'>,
  options: Pick<Services, 'phase' | 'guidePages' | 'welcome'>
) {
  const { table, sheets, seats, sharedCase } = kit;
  const { phase, guidePages, welcome } = options;
  const guideUrl = kit.files.url('/obj/books/table-guide.pdf');
  const { layout, pose, title } = createBookLayout({ ...kit, ...options });
  const catalogue = createEditions();
  let readers: Partial<Record<string, Reader>> = {};
  let queue: Job[] = [];

  function packBooks(game: Game, rule: Library, get: FetchBooks) {
    catalogue.preload(rule, get, (books) => {
      // A copy may have left the case. Track deliveries independently of each reader's bookmarks.
      const packed = (rule.packedBooks ??= {});
      const copies: Parameters<typeof sharedCase.books>[1] = [];
      const seen: Record<string, boolean> = {};
      for (const item of books) {
        const link = bookUrl(item);
        if (link && !packed[link] && !seen[link]) {
          seen[link] = true;
          const { title, hint } = description(rule, item);
          const data = sheets.pageData('dz:book', title, link, { at: [0, 1.15, 0], yaw: 180, scale: 1 });
          copies.push({ ...data, Description: hint, Locked: false, DragSelectable: true });
        }
      }
      if (copies.length > 0) {
        sharedCase.books(game.queue, copies, supplyStage(game) !== 'all', packed);
      }
    });
  }

  function releaseVolume(reader: Reader, { label, page }: Volume) {
    if (label && !label.isDestroyed()) {
      label.destruct();
    }
    if (page.isDestroyed()) {
      return undefined;
    }
    const data = pdf(page);
    if (data && data.PDFUrl !== guideUrl) {
      reader.marks[data.PDFUrl] = data.PDFPage;
    }
    return page;
  }

  function close(reader: Reader) {
    reader.request = undefined;
    reader.guide = undefined;
    reader.job = undefined;
    if (reader.stage === 'welcome') {
      welcome.reading();
    }
    const { volumes } = reader;
    reader.volumes = {};
    reader.slug = undefined;
    for (const volume of Object.values(volumes)) {
      if (volume) {
        releaseVolume(reader, volume)?.destruct();
      }
    }
  }

  function protect(reader: Reader, piece: GObject) {
    if (reader.seat !== undefined) {
      table.onlyFor(piece, seats()[reader.seat - 1]);
    }
  }

  function place(reader: Reader, index: number, page: GObject, book: Pose) {
    page.setPosition(book.at);
    page.setRotation(vector(book.pitch ?? 0, book.yaw, 0));
    page.setScale(vector(book.scale, paperThickness, book.scale));
    protect(reader, page);
    const volume: Volume = { page };
    reader.volumes[index] = volume;
    return volume;
  }

  function showBook({ reader, rule, index, grid }: Job) {
    const item = rule.books?.[index - 1];
    const link = bookUrl(item);
    if (!item || !link) {
      return;
    }
    const book = pose(reader, index, grid);
    const { title: nickname, hint, name } = description(rule, item);
    const key = reader.key + (index === 1 ? '' : ':' + index);
    const existing = reader.volumes[index];
    const page = existing?.page ?? sheets.page(prefix + key, nickname, link, book, reader.marks[link]);
    if (!page) {
      return;
    }
    if (existing) {
      page.setGMNotes(prefix + key);
    }
    const volume = place(reader, index, page, book);
    page.setDescription(hint);
    volume.label = title(key, name, book);
    protect(reader, volume.label);
  }

  // Each reader gets a PDF and title before anyone gets a second. Closing cancels the queued job.
  function batch(work: Job[]) {
    if (work !== queue) {
      return;
    }
    for (let i = 0; i < 4 && work.length > 0; i++) {
      const job = work.shift();
      if (job && job.reader.job === job) {
        showBook(job);
        job.index++;
        if (job.index <= job.grid.count) {
          work.push(job);
        } else {
          job.reader.job = undefined;
        }
      }
    }
    if (work.length > 0) {
      Wait.frames(() => batch(work), 1);
    }
  }

  function openBooks(reader: Reader, rule: Library, books: Edition[]) {
    const job = { reader, rule, grid: layout(reader, books.length), index: 1 };
    reader.slug = rule.slug;
    reader.job = job;
    const work = queue;
    work.push(job);
    if (work.length === 1) {
      Wait.frames(() => batch(work), 1);
    }
  }

  function guide(reader: Reader) {
    const { id, instruction } = chapter(reader.stage, reader.play, phase);
    if (id === undefined) {
      return;
    }
    reader.request = undefined;
    const index = guidePages[id] ?? guidePages.setup;
    let page = reader.guide ? reader.volumes[1]?.page : undefined;
    if (!page || page.isDestroyed() || pdf(page)?.PDFPage !== index) {
      close(reader);
      const book = pose(reader, 1);
      page = sheets.page(prefix + reader.key, 'Table guide', guideUrl, book, index);
      if (!page) {
        return;
      }
      reader.guide = true;
      place(reader, 1, page, book);
    }
    page.setDescription(instruction ?? guideHint);
  }

  function showEditions(reader: Reader, rule: Library, color: PlayerColor, books?: Edition[]) {
    if (reader.request !== rule.slug || readers[reader.key] !== reader) {
      return;
    }
    reader.request = undefined;
    if (books && books.length > 0) {
      if (reader.stage === 'welcome') {
        welcome.reading(rule.name);
      }
      openBooks(reader, rule, books);
      return;
    }
    if (reader.stage !== 'welcome') {
      guide(reader);
      if (reader.guide) {
        reader.guide = 'fallback';
      }
    }
    const message = books ? 'No rulebook PDF is published for ' : 'Could not load the rulebooks for ';
    table.notify(message + rule.name + '. Visit ' + site + '/rulesets/' + rule.slug, color);
  }

  function read(reader: Reader, rule: Library, switchFromGuide: boolean, color: PlayerColor, get: FetchBooks) {
    if (
      (rule.slug !== undefined && (reader.slug === rule.slug || reader.request === rule.slug)) ||
      (reader.guide && !switchFromGuide)
    ) {
      close(reader);
      return;
    }
    if (rule.slug === undefined) {
      guide(reader);
      return;
    }
    close(reader);
    reader.request = rule.slug;
    catalogue.editions(rule, reader.key, get, (books) => showEditions(reader, rule, color, books));
  }

  function closePreview() {
    const reader = readers.public;
    if (reader?.stage === 'welcome') {
      close(reader);
    }
  }

  function preview(object: GObject, request: Preview, color: PlayerColor, get: FetchBooks) {
    const reader = readers.public;
    if (reader?.stage === 'welcome') {
      reader.source = object;
      read(reader, request.rule, request.direction !== undefined, color, get);
    }
  }

  function restore(reader: Reader, rule: Library, saved: Pages) {
    const page = saved[guideUrl];
    if (page) {
      reader.guide = true;
      delete saved[guideUrl];
      place(reader, 1, page, pose(reader, 1));
    } else if (rule.books) {
      // Older saves can have just one volume. Keep its page and GUID, then add the rest beside it.
      for (let i = 0; i < rule.books.length; i++) {
        const link = bookUrl(rule.books[i]);
        const copy = link && saved[link];
        if (link && copy) {
          // Restore privacy now, even for books that won't spawn until later frames.
          protect(reader, copy);
          reader.volumes[i + 1] = { page: copy };
          delete saved[link];
        }
      }
      if (Object.keys(reader.volumes).length > 0) {
        openBooks(reader, rule, rule.books);
      }
    }
    for (const extra of Object.values(saved)) {
      extra?.destruct();
    }
  }

  function start(stage: Stage, selected?: Library, game?: Game, get?: FetchBooks) {
    const play = stage === 'play';
    // Older games have only a title. Keep the table guide available without guessing a URL.
    const rule = selected ?? (play ? { name: game?.title ?? 'Table guide' } : undefined);
    readers = {};
    queue = [];
    catalogue.reset(rule);
    const colors = play ? seats() : [];
    const pages = savedPages(colors);
    if (stage === 'swap') {
      return;
    }
    if (!play) {
      const reader: Reader = { key: 'public', marks: {}, volumes: {}, stage, play: game };
      readers.public = reader;
      if (stage === 'draft' && rule && get) {
        catalogue.preload(rule, get, (books) => openBooks(reader, rule, books));
      }
      return;
    }
    if (rule && game && get) {
      const bookmarks = (rule.bookmarks ??= {});
      for (let i = 0; i < colors.length; i++) {
        const key = String(i + 1);
        const marks = (bookmarks[colors[i]] ??= {});
        const reader: Reader = { key, seat: i + 1, marks, volumes: {}, stage, play: game };
        readers[key] = reader;
        const saved = pages[i + 1];
        if (saved) {
          restore(reader, rule, saved);
        }
      }
      packBooks(game, rule, get);
    }
  }

  function privateReader(color: PlayerColor) {
    const colors: readonly PlayerColor[] = seats();
    const seat = colors.indexOf(color);
    return seat < 0 ? undefined : readers[String(seat + 1)];
  }

  function toggle(color: PlayerColor, get: FetchBooks) {
    const rule = catalogue.shelf();
    const reader = privateReader(color);
    if (rule && reader) {
      // Choosing the same menu item closes a guide that replaced missing books.
      read(reader, rule, rule.slug !== undefined && reader.guide !== 'fallback', color, get);
    }
  }

  function toggleGuide(color: PlayerColor) {
    const reader = privateReader(color);
    if (reader) {
      if (reader.guide) {
        close(reader);
      } else {
        guide(reader);
      }
      return;
    }
  }

  function destroy(object: GObject) {
    if (readers.public?.source === object) {
      close(readers.public);
    }
    const key = readerKey(object.getGMNotes() ?? '', letters);
    const owner = key && readers[key];
    if (!owner) {
      return undefined;
    }
    for (const [id, volume] of Object.entries(owner.volumes)) {
      if (volume?.page === object) {
        if (owner.stage !== 'draft') {
          close(owner);
          return undefined;
        }
        const index = Number(id);
        delete owner.volumes[index];
        releaseVolume(owner, volume);
        return Wait.frames(() => {
          const rule = catalogue.shelf();
          if (readers.public === owner && rule?.books && owner.slug === rule.slug && !owner.volumes[index]) {
            showBook({ reader: owner, rule, index, grid: layout(owner, rule.books.length) });
          }
        }, 1);
      }
    }
    return undefined;
  }

  return { preview, closePreview, start, toggle, toggleGuide, destroy };
}
