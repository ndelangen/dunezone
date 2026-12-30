import { cardbackPresetKeySchema } from '../assets/cardbackPresetKeys';
import { SKINS, SKIN_IMAGE_SIZE } from '../boards/skins/skinBasics';
import type { Skin } from '../boards/skins/skinBasics';
import type { RulebookSize } from '../rulebooks/settings';
import { DEFAULT_RULEBOOK_SETTINGS, getRulebookSize } from '../rulebooks/settings';
import { parseFactionMemberPublicationId } from './componentPublication';
import { parseFactionTroopPublicationId } from './factionTroopPublication';

/**
 * What each publishable asset type produces, and where it lives.
 *
 * One table with four readers.
 * The browser driver captures through it (`workers/publisher/browser.ts`), the worker stores through it (`workers/publisher/r2.ts`) and serves through it (`workers/publisher/delivery.ts`), and
 * Convex builds the public URL from it (`convex/assetPublishingStatus.ts`).
 * Publishing a new kind of thing is a row here rather than five files whose string literals have to be kept in agreement by hand.
 *
 * Ordinary assets store their bytes at the public path without its `/published` prefix.
 * Complete Leaders instead resolve this stable address to one immutable image-and-geometry envelope.
 * The component delivery path owns that indirection.
 */

/** The wire vocabulary. Order is not meaningful; `matchPublishedPath` tries every entry. */
export const PUBLICATION_ASSET_TYPES = [
  'faction_sheet',
  'faction-leader',
  'faction-token',
  'faction-troop',
  'faction-traitor',
  'faction-alliance',
  'card-treachery',
  'card-spice',
  'card-custom',
  'card-leaderability',
  'card-nexus',
  'card-homeworld',
  'card-stronghold',
  'card-storm',
  'board',
  'board-skin',
  'board-custom-skin',
  'deck',
  'cardback-preset',
  'token-disc',
  'token-leader',
  'token-tech',
  'token-plate',
  'token-pointer',
  'rulebook-first-page',
] as const;

export type PublicationAssetType = (typeof PUBLICATION_ASSET_TYPES)[number];

/**
 * How the browser driver turns a capture page into bytes.
 *
 * `pdf` keeps the paged geometry in `PUBLISHER_RENDERER_CONTRACT`, since page count and MediaBox millimetres are facts about PDF rather than about the asset.
 * `image` carries its own geometry, because the viewport *is* the output: the capture frame draws at its renderer's intrinsic size and the screenshot is that viewport, so one CSS pixel is one image pixel and nothing resamples.
 */
export type PublicationCapture =
  | { readonly output: 'pdf' }
  | {
      readonly output: 'image';
      readonly widthPx: number;
      readonly heightPx: number;
      /** The JPEG quality for the published file, including its use on the table. */
      readonly jpegQuality: number;
      /** Keep fine map outlines sharp by giving all spatial frequencies equal weight. */
      readonly flatQuantization?: true;
      /** A ceiling on the encoded JPEG, sized to catch something pathological rather than to shape the output. */
      readonly maxBytes: number;
    };

export type PublicationTarget = {
  /** First path segment under `/published/`, and the R2 prefix. Plural, since it names a collection. */
  collection: string;
  /** The leaf the path ends in, extension included. */
  file: string;
  contentType: string;
  /** What a browser calls the file when it saves it, which is not what R2 calls it. */
  downloadFilename: string;
  capture: PublicationCapture;
  /**
   * Faces this type publishes beside the one under its bare asset id.
   * A token publishes two artifacts, and «Token multi-face publication model» put the qualification in the id rather than in a second type, so `{id}` is the front and `{id}.back` is the back.
   * Declaring it per row rather than widening the id pattern globally keeps every type that has no second face exactly as strict as it was.
   */
  faces?: readonly PublicationFace[];
  /** Whether a published address always names the same bytes, so browsers may keep it for good. */
  immutable?: true;
};

/**
 * The faces a publication may have beyond its default one.
 * The default face has no name, because it is the asset itself.
 */
export type PublicationFace = 'back' | Skin;

/**
 * The four token shapes, which differ only in the clip their renderer draws through and therefore only in geometry.
 * Sizes are the renderer's own, from `@game/data/sizes`, the same justification the card row carries: `disc` for every shape.
 * Both axes sit far above the 50 pixel per-axis floor below which the encoder drops to baseline, which is what the encode spike actually established.
 *
 * Every row declares a `back`, because every token has one.
 * A token whose back is a reference publishes only its front;
 * that is an enqueue-time rule rather than a shape of the table, since the same token can switch modes without changing type.
 */
const TOKEN_TARGETS = {
  'token-disc': tokenTarget('round', 600, 600),
  'token-tech': tokenTarget('gear', 600, 600),
  'token-plate': tokenTarget('square', 600, 600),
  'token-pointer': tokenTarget('pointer', 600, 600),
} as const satisfies Record<string, PublicationTarget>;

function tokenTarget(shape: string, widthPx: number, heightPx: number): PublicationTarget {
  return {
    collection: `${shape}-tokens`,
    file: 'token.jpg',
    contentType: 'image/jpeg',
    downloadFilename: `${shape}-token.jpg`,
    capture: { output: 'image', widthPx, heightPx, jpegQuality: 88, maxBytes: 2_000_000 },
    faces: ['back'],
  };
}

/* Every card draws at the card renderer's own 900x1263, from `@game/data/sizes`. */
function cardTarget(
  collection: string,
  file: string,
  downloadFilename: string,
  encoding: { jpegQuality: number; flatQuantization?: true } = { jpegQuality: 88 }
): PublicationTarget {
  return {
    collection,
    file,
    contentType: 'image/jpeg',
    downloadFilename,
    capture: { output: 'image', widthPx: 900, heightPx: 1263, ...encoding, maxBytes: 2_000_000 },
  };
}

const defaultRulebookSize = getRulebookSize(DEFAULT_RULEBOOK_SETTINGS.size);

export const PUBLICATION_TARGETS: Record<PublicationAssetType, PublicationTarget> = {
  'token-leader': {
    collection: 'leader-tokens',
    file: 'token.jpg',
    contentType: 'image/jpeg',
    downloadFilename: 'leader-token.jpg',
    capture: { output: 'image', widthPx: 600, heightPx: 600, jpegQuality: 88, maxBytes: 2_000_000 },
  },
  'faction-token': {
    collection: 'faction-tokens',
    file: 'token.jpg',
    contentType: 'image/jpeg',
    downloadFilename: 'faction-token.jpg',
    capture: { output: 'image', widthPx: 600, heightPx: 600, jpegQuality: 88, maxBytes: 2_000_000 },
    /* The reversible faction token's blocked side (#1228). */
    faces: ['back'],
  },
  /* One troop type's side; `{factionId}.{troopId}` is the front and `.back` the authored back (#1228). */
  'faction-troop': {
    collection: 'faction-troops',
    file: 'troop.jpg',
    contentType: 'image/jpeg',
    downloadFilename: 'faction-troop.jpg',
    capture: { output: 'image', widthPx: 600, heightPx: 600, jpegQuality: 88, maxBytes: 2_000_000 },
    faces: ['back'],
  },
  /* One supporting leader's traitor card front, under `{factionId}.{memberId}` like its Leader (#1228). */
  'faction-traitor': cardTarget('traitor-cards', 'card.jpg', 'traitor-card.jpg'),
  /* A faction's alliance card front, under the bare faction id (#1228). */
  'faction-alliance': cardTarget('alliance-cards', 'card.jpg', 'alliance-card.jpg'),
  'faction-leader': {
    collection: 'leaders',
    file: 'leader.jpg',
    contentType: 'image/jpeg',
    downloadFilename: 'leader.jpg',
    capture: { output: 'image', widthPx: 600, heightPx: 600, jpegQuality: 88, maxBytes: 2_000_000 },
  },
  faction_sheet: {
    collection: 'factions',
    file: 'sheet.pdf',
    contentType: 'application/pdf',
    downloadFilename: 'faction-sheet.pdf',
    capture: { output: 'pdf' },
  },
  /* 900x1263 is the treachery renderer's own size, from `@game/data/sizes`. */
  'card-treachery': cardTarget('cards', 'card.jpg', 'treachery-card.jpg'),
  /* A spice card draws at the same 900x1263 card size, under its own collection so the two card types never share an address. */
  board: {
    collection: 'boards',
    file: 'board.jpg',
    contentType: 'image/jpeg',
    downloadFilename: 'board.jpg',
    capture: { output: 'image', widthPx: 1948, heightPx: 1948, jpegQuality: 95, maxBytes: 3_000_000 },
  },
  /*
   * The shading and tilt the table lays over a board, one image per skin (see bakeSkinPixels for the channels).
   * Each is published under the board's skin fingerprint with the skin as its face, never under the board, so the address names exactly what was drawn.
   * The bytes are data rather than a picture, so the quality is high: JPEG noise in them shows as grain in the table's light.
   */
  'board-skin': {
    collection: 'board-skins',
    file: 'skin.jpg',
    contentType: 'image/jpeg',
    downloadFilename: 'board-skin.jpg',
    capture: {
      output: 'image',
      widthPx: SKIN_IMAGE_SIZE,
      heightPx: SKIN_IMAGE_SIZE,
      jpegQuality: 95,
      maxBytes: 8_000_000,
    },
    faces: SKINS,
    immutable: true,
  },
  /*
   * A custom skin's own colours painted over a board's territories, one image per board outline and skin look, under customSkinImageId.
   * That id names exactly what was painted, so the address never changes its bytes.
   * The bytes are a picture rather than data, tiled from the creator's textures, so the quality is a picture's.
   */
  'board-custom-skin': {
    collection: 'custom-board-skins',
    file: 'skin.jpg',
    contentType: 'image/jpeg',
    downloadFilename: 'board-skin.jpg',
    capture: {
      output: 'image',
      widthPx: SKIN_IMAGE_SIZE,
      heightPx: SKIN_IMAGE_SIZE,
      jpegQuality: 90,
      maxBytes: 8_000_000,
    },
    immutable: true,
  },
  'card-leaderability': cardTarget('leader-skill-cards', 'card.jpg', 'leader-skill-card.jpg'),
  'card-stronghold': cardTarget('stronghold-cards', 'card.jpg', 'stronghold-card.jpg'),
  'card-custom': cardTarget('custom-cards', 'card.jpg', 'custom-card.jpg'),
  'card-homeworld': cardTarget('homeworld-cards', 'card.jpg', 'homeworld-card.jpg'),
  'card-nexus': cardTarget('nexus-cards', 'card.jpg', 'nexus-card.jpg'),
  'card-storm': cardTarget('storm-cards', 'card.jpg', 'storm-card.jpg'),
  'card-spice': cardTarget('spice-cards', 'card.jpg', 'spice-card.jpg', { jpegQuality: 78, flatQuantization: true }),
  /*
   * A deck publishes its Cardback and nothing else (wayfinder #495), so the row is a card in every dimension that matters.
   * `CardBack` is the card renderer at the card's own size, and the quality number was measured on that renderer's output.
   */
  deck: cardTarget('decks', 'cardback.jpg', 'deck-cardback.jpg'),
  'cardback-preset': cardTarget('cardback-presets', 'cardback.jpg', 'cardback-preset.jpg'),
  /* The default image geometry uses A4; each capture resolves its Edition Size below. */
  'rulebook-first-page': {
    collection: 'rulebooks',
    file: 'first-page.jpg',
    contentType: 'image/jpeg',
    downloadFilename: 'rulebook-first-page.jpg',
    capture: {
      output: 'image',
      widthPx: defaultRulebookSize.widthMm * 4,
      heightPx: defaultRulebookSize.heightMm * 4,
      jpegQuality: 86,
      maxBytes: 750_000,
    },
  },
  ...TOKEN_TARGETS,
};

/** Resolves an Edition's first-page raster to whole pixels at four pixels per millimetre. */
export function resolvePublicationCapture(
  assetType: PublicationAssetType,
  size: RulebookSize = DEFAULT_RULEBOOK_SETTINGS.size
): PublicationCapture {
  const capture = PUBLICATION_TARGETS[assetType].capture;
  if (assetType !== 'rulebook-first-page' || capture.output !== 'image') {
    return capture;
  }
  const { widthMm, heightMm } = getRulebookSize(size);
  return { ...capture, widthPx: Math.round(widthMm * 4), heightPx: Math.round(heightMm * 4) };
}

/**
 * What may sit in the id position of a *public path*, which is stricter than what may sit in an R2 key.
 * Published URLs key on the id and never the slug: a rename re-slugs an Asset, and a published URL that moved on rename would break every embed of it while orphaning the bytes it used to name.
 */
const PUBLIC_ASSET_ID_PATTERN = /^[0-9a-z]{16,64}$/;
/*
 * Admits an underscore for this one type, which real Convex IDs do not contain: every published Asset ID has passed the
 * pattern above for as long as publishing has existed.
 * The underscore comes from convex-test, whose synthetic IDs append the table name, so a `rulebook_editions` row becomes
 * `000000000010010rulebook_editions` while a `rulesets` row has none.
 * Keeping it means the seam test can assert the published URL it builds; the cost is a production path guard shaped by a
 * test double, and tightening it would take that coverage with it.
 */
const PUBLIC_RULEBOOK_EDITION_ID_PATTERN = /^[0-9a-z_]{16,64}$/;

/**
 * The id one face publishes under.
 * The default face keeps the bare asset id, so every URL published before faces existed is still the URL it was.
 */
export function publicationFaceId(assetId: string, face?: PublicationFace): string {
  return face ? `${assetId}.${face}` : assetId;
}

/** The asset id a qualified face id was published for: publicationFaceId undone. */
export function publicationFaceAssetId(faceId: string): string {
  const dot = faceId.lastIndexOf('.');
  return dot < 0 ? faceId : faceId.slice(0, dot);
}

/**
 * Whether an id may sit in this type's public path.
 * A bare id always may.
 * A qualified one may only when the type declares that face, so widening never reaches a type that has no second face, and the id pattern itself stays exactly as narrow as it was.
 * The suffix is matched as a whole literal rather than by admitting `.` to the pattern, which would let `..` form and hand `publishedR2Key` a key that escapes its prefix.
 */
function isPublicIdForType(assetType: PublicationAssetType, assetId: string): boolean {
  if (assetType === 'cardback-preset') {
    return cardbackPresetKeySchema.safeParse(assetId).success;
  }
  if (assetType === 'faction-leader' || assetType === 'faction-traitor') {
    return parseFactionMemberPublicationId(assetId) !== null;
  }
  if (assetType === 'faction-troop') {
    return parseFactionTroopPublicationId(assetId) !== null;
  }
  if (
    PUBLIC_ASSET_ID_PATTERN.test(assetId) ||
    (assetType === 'rulebook-first-page' && PUBLIC_RULEBOOK_EDITION_ID_PATTERN.test(assetId))
  ) {
    return true;
  }
  return (PUBLICATION_TARGETS[assetType].faces ?? []).some((face) => {
    const suffix = `.${face}`;
    return assetId.endsWith(suffix) && PUBLIC_ASSET_ID_PATTERN.test(assetId.slice(0, -suffix.length));
  });
}

export function isPublicationAssetType(value: string): value is PublicationAssetType {
  return (PUBLICATION_ASSET_TYPES as readonly string[]).includes(value);
}

/**
 * The stable R2 key.
 * Overwritten on every publish, so old URLs also retrieve the current file.
 *
 * The guard here refuses keys that would escape their prefix, which is a narrower question than whether the id is well-formed.
 * Key building and route matching had separate guards before this table existed and they keep them: a caller that already holds a job's assetId should not be told its id looks wrong.
 */
export function publishedR2Key(assetType: PublicationAssetType, assetId: string): string {
  if (!assetId || assetId.includes('/') || assetId.includes('..')) {
    throw new Error('Asset id is invalid for the stable R2 key');
  }
  const target = PUBLICATION_TARGETS[assetType];
  return `${target.collection}/${assetId}/${target.file}`;
}

/** The public URL without an optional client cache buster. */
export function publishedPath(assetType: PublicationAssetType, assetId: string): string {
  if (!isPublicIdForType(assetType, assetId)) {
    throw new Error('Asset id is invalid for a published path');
  }
  const target = PUBLICATION_TARGETS[assetType];
  return `/published/${target.collection}/${encodeURIComponent(assetId)}/${target.file}`;
}

/** An optional cache buster changes the URL seen by clients; the server always serves the current file by path. */
export function publishedHref(assetType: PublicationAssetType, assetId: string, cacheToken?: string): string {
  const path = publishedPath(assetType, assetId);
  return cacheToken === undefined ? path : `${path}?v=${encodeURIComponent(cacheToken)}`;
}

/** What delivery needs to serve one published file: where R2 keeps it and how a browser receives it. */
export type PublishedFile = Pick<
  PublicationTarget,
  'collection' | 'file' | 'contentType' | 'downloadFilename' | 'immutable'
>;

/**
 * Published files of asset types the site no longer has, which delivery keeps serving from R2 and nothing publishes to.
 * Published Rulebook editions are frozen HTML and retained Play games keep the pieces they spawned, fronts and `.back` faces, so both still link to them;
 * R2 keeps every published file.
 * `token-enhance` left in #3013, while the Dune core rules edition still shows its Kwisatz Haderach token.
 */
const RETIRED_PUBLISHED_FILES = {
  'token-enhance': {
    collection: 'rectangle-tokens',
    file: 'token.jpg',
    contentType: 'image/jpeg',
    downloadFilename: 'rectangle-token.jpg',
  },
} as const satisfies Record<string, PublishedFile>;

/**
 * The published file a path names, for a live type or a retired one, with the type for diagnostics.
 * Returns null for anything that is not a published artifact, including near misses.
 */
export function matchPublishedFile(
  pathname: string
): { assetType: string; assetId: string; published: PublishedFile; stablePath: string; key: string } | null {
  const live = matchPublishedPath(pathname);
  if (live) {
    return {
      ...live,
      published: PUBLICATION_TARGETS[live.assetType],
      stablePath: publishedPath(live.assetType, live.assetId),
      key: publishedR2Key(live.assetType, live.assetId),
    };
  }
  for (const [assetType, published] of Object.entries(RETIRED_PUBLISHED_FILES)) {
    const prefix = `/published/${published.collection}/`;
    const suffix = `/${published.file}`;
    if (!pathname.startsWith(prefix) || !pathname.endsWith(suffix)) {
      continue;
    }
    const assetId = pathname.slice(prefix.length, pathname.length - suffix.length);
    /* A token published its back under `<id>.back`; the suffix is matched whole so `..` cannot form. */
    const bare = assetId.endsWith('.back') ? assetId.slice(0, -'.back'.length) : assetId;
    if (PUBLIC_ASSET_ID_PATTERN.test(bare)) {
      return {
        assetType,
        assetId,
        published,
        stablePath: pathname,
        key: `${published.collection}/${assetId}/${published.file}`,
      };
    }
  }
  return null;
}

/** Reverses `publishedPath`. Returns null for anything that is not a published artifact, including near misses. */
export function matchPublishedPath(pathname: string): { assetType: PublicationAssetType; assetId: string } | null {
  for (const assetType of PUBLICATION_ASSET_TYPES) {
    const target = PUBLICATION_TARGETS[assetType];
    const prefix = `/published/${target.collection}/`;
    const suffix = `/${target.file}`;
    if (!pathname.startsWith(prefix) || !pathname.endsWith(suffix)) {
      continue;
    }
    const assetId = pathname.slice(prefix.length, pathname.length - suffix.length);
    if (isPublicIdForType(assetType, assetId)) {
      return { assetType, assetId };
    }
  }
  return null;
}
