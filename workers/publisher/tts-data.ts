import { z } from 'zod';

import { publicationFaceId, publishedPath } from '../../src/shared/asset-publishing/publicationTargets';
import { PLANET } from '../../src/shared/assetIds';
import { cardbackPresetKeySchema } from '../../src/shared/assets/cardbackPresetKeys';
import { PhysicalSize } from '../../src/shared/assets/physicalSize';
import { StormCard } from '../../src/shared/assets/schema';
import { BOARD_MAX_TOKENS, BoardTint, BoardTokenPlacement } from '../../src/shared/boards/markup';
import { customSkinImageId, customSkinLookHash } from '../../src/shared/boards/skins/customSkin';
import { SKINS } from '../../src/shared/boards/skins/skinBasics';
import { skinFingerprint, skinOutline } from '../../src/shared/boards/skins/skinOutline';
import { TINT_STICKER_ARTWORK } from '../../src/shared/boards/tints';
import { phaseDeclarationSchema } from '../../src/shared/factions/extraPhases';
import type { AuthoredFace } from '../../src/shared/factions/troopBattle';
import { troopBattleFaces } from '../../src/shared/factions/troopBattle';
import { ORIGINAL_VARIANT_NAME } from '../../src/shared/factions/variantFields';
import { legacyVariant } from '../../src/shared/media/legacyVariant';
import {
  assetSupplySchema,
  boardCaptureSchema,
  factionDefinitionWireSchema,
  rulesetSupplySchema,
} from '../../src/shared/play/capture';
import {
  DRAFT_CATALOGUE_PAGE_BYTES,
  DRAFT_CATALOGUE_PAGE_SIZE,
  playDraftableFactionsSchema,
} from '../../src/shared/play/drafting';
import { TABLE_PHASES } from '../../src/shared/play/phases';
import { spiceBlowOf } from '../../src/shared/play/spiceBlow';
import type { SpiceBlow } from '../../src/shared/play/spiceBlow';
import { markerFace, spiceMarkersSchema } from '../../src/shared/play/spiceMarkers';
import { SPICE_TOKEN_ID } from '../../src/shared/play/spiceToken';
import { rulebookEditionArtifactPath } from '../../src/shared/rulebooks/editionArtifacts';
import { rulebookNameSchema, rulebookRevisionSchema } from '../../src/shared/rulebooks/metadata';
import { matchUserImagePath, USER_IMAGE_DELIVERY_ORIGIN } from '../../src/shared/user-images/contract';
import { canonicalVectorArtwork } from '../../src/shared/vectorRules';
import { sha256Hex } from './media-upload';

export type TtsQuery = (path: string, args: Record<string, unknown>) => Promise<unknown>;

/*
 * Pick the fields a table needs before the public cache sees them.
 * The upstream answers also carry owner profiles, board geometry and editable asset data.
 */
const entry = rulesetSupplySchema.shape.ruleset
  .extend({ ready: z.boolean(), coverThumbUrl: z.string().optional().catch(undefined) })
  .transform(({ coverThumbUrl, ...ruleset }) => {
    const cover = coverThumbUrl?.startsWith(USER_IMAGE_DELIVERY_ORIGIN)
      ? coverThumbUrl.slice(USER_IMAGE_DELIVERY_ORIGIN.length)
      : '';
    return matchUserImagePath(cover) ? { ...ruleset, cover } : ruleset;
  });
const rulesetPage = z.object({
  entries: z.array(entry),
  pageCount: z.number().int().positive(),
});
const PAGES_PER_BATCH = 4;

export async function ttsCatalogue(query: TtsQuery) {
  const { entries, pageCount } = rulesetPage.parse(await query('rulesets:playCatalogue', {}));
  /* The first page fixes the count and every batch shares the request deadline. */
  for (let page = 2; page <= pageCount; page += PAGES_PER_BATCH) {
    const length = Math.min(PAGES_PER_BATCH, pageCount - page + 1);
    const batch = await Promise.all(
      Array.from({ length }, (_, offset) => query('rulesets:playCatalogue', { page: page + offset }))
    );
    for (const result of batch) {
      entries.push(...rulesetPage.parse(result).entries);
    }
  }
  const phases = TABLE_PHASES.map(({ id, label, symbol }) => ({ id, label, symbol: canonicalVectorArtwork(symbol) }));
  return { rulesets: entries, phases };
}

const readyBook = z.object({
  _id: z.string().regex(/^[a-z0-9]{32}$/),
  is_deleted: z.literal(false).optional(),
  name: rulebookNameSchema,
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  current_edition_number: rulebookRevisionSchema,
  pdf: z.object({ status: z.literal('ready'), href: z.string() }),
});

/* A pending PDF leaves the other books in their saved order. TTS builds the same permanent path from the IDs. */
export async function ttsRulebooks(query: TtsQuery, rulesetSlug: string) {
  const rows = z.array(z.unknown()).parse(await query('rulebooks:listByRulesetSlug', { ruleset_slug: rulesetSlug }));
  const books = rows.flatMap((row) => {
    const parsed = readyBook.safeParse(row);
    if (!parsed.success) {
      return [];
    }
    const { _id: id, name, slug, current_edition_number: edition, pdf } = parsed.data;
    return pdf.href === rulebookEditionArtifactPath(id, edition, 'pdf') ? [{ id, name, slug, edition }] : [];
  });
  return { books };
}

/* Stock skins carry lighting. A custom skin contains the actual colours for the same mesh UVs. */
const skinNames = { gf9: 'GF9', fancy: 'Fancy', treachery: 'Treachery Online' };
const board = boardCaptureSchema
  .pick({ asset: true, definition: true, skins: true })
  .transform(({ asset, definition, skins = [] }) => {
    const fingerprint = skinFingerprint(skinOutline(definition));
    return {
      asset,
      skinFingerprint: fingerprint,
      skins: [
        ...SKINS.map((key) => ({
          id: 'stock:' + key,
          name: skinNames[key],
          shading: 'skins/' + publicationFaceId(fingerprint, key) + '.png',
        })),
        ...skins.map(({ id, name, textures }) => ({
          id,
          name,
          front: publishedPath('board-custom-skin', customSkinImageId(fingerprint, customSkinLookHash(textures))),
        })),
      ],
    };
  });

const supply = rulesetSupplySchema
  .pick({ ruleset: true, slots: true, defaultStorm: true, battleDialing: true })
  .extend({
    board: board.nullable(),
  });

/* The old CHOAM emblem has no paths. Its generic artwork supplies the mesh. */
function canonicalEmblem(path: string) {
  return canonicalVectorArtwork(path === '/vector/emblem/choam.svg' ? '/vector/generic/choam.svg' : path);
}

function vectorMesh(path: string) {
  return path.replace('/vector/', '/obj/').replace(/\.svg$/, '.obj');
}

function emblemMesh(path: string | undefined) {
  return path && /^\/vector\/(emblem|generic)\/[\w-]+\.svg$/.test(path) ? vectorMesh(path) : null;
}

const draftable = playDraftableFactionsSchema.shape.factions.element;
const variant = draftable
  .pick({
    id: true,
    name: true,
    slug: true,
    variantName: true,
    familyId: true,
    color: true,
    linked: true,
    published: true,
  })
  .extend({
    emblem: draftable.shape.emblem.transform(canonicalEmblem).optional().catch(undefined),
    token: draftable.shape.token.catch(undefined),
    sheet: draftable.shape.sheet.catch(null),
    /* A Convex deployment one release behind only supplies the hex theme colour. */
    preferredColors: draftable.shape.preferredColors.default([]),
  });
const draftPage = z.object({
  page: z.array(variant),
  isDone: z.boolean(),
  continueCursor: z.string(),
  pageStatus: z.enum(['SplitRecommended', 'SplitRequired']).nullish(),
});

/* Finish the search index before caching the ruleset. A page of invalid editions can be empty. */
async function draftVariants(query: TtsQuery, rulesetId: string) {
  const rows = new Map<string, z.output<typeof variant>>();
  const seen = new Set<string>();
  let cursor: string | null = null;
  let numItems = DRAFT_CATALOGUE_PAGE_SIZE;
  for (;;) {
    const result = draftPage.parse(
      await query('playCatalogue:draftableFactionPage', {
        rulesetId,
        paginationOpts: { cursor, numItems, maximumBytesRead: DRAFT_CATALOGUE_PAGE_BYTES },
      })
    );
    // A byte-limited page can be incomplete. Retry from its start before accepting any rows.
    if (result.pageStatus === 'SplitRequired') {
      if (numItems === 1) {
        throw new Error('A single faction exceeded the catalogue read limit.');
      }
      numItems = Math.floor(numItems / 2);
      continue;
    }
    for (const row of result.page) {
      rows.set(row.id, row);
    }
    if (result.isDone) {
      return [...rows.values()];
    }
    cursor = result.continueCursor;
    if (!cursor || seen.has(cursor)) {
      throw new Error('The faction catalogue returned a missing or repeated cursor.');
    }
    seen.add(cursor);
    // Grow back after a dense stretch without forcing the next page to split all over again.
    if (result.pageStatus !== 'SplitRecommended') {
      numItems = Math.min(DRAFT_CATALOGUE_PAGE_SIZE, numItems * 2);
    }
  }
}

/* TTS caches by URL. Accept a revision only for this variant's own published file. */
function revisionedPreview(path: string, href: string | null | undefined) {
  const prefix = path + '?v=';
  return href?.startsWith(prefix) && /^(?:[\w.~-]|%[\da-fA-F]{2})+$/.test(href.slice(prefix.length)) ? href : null;
}

export async function ttsRuleset(query: TtsQuery, rulesetId: string, now = Date.now()) {
  const result = supply.nullable().parse(await query('playCatalogue:rulesetSupply', { rulesetId }));
  if (!result) {
    return null;
  }
  if (result.ruleset.id !== rulesetId) {
    throw new Error('The ruleset does not match the request.');
  }
  const rows = await draftVariants(query, rulesetId);
  /* Older catalogue responses omit the front URL. Keep their daily refresh without reading every kit. */
  const previewKey = `tts-${new Date(now).toISOString().slice(0, 10)}`;
  const factions = rows.map(({ emblem, token, sheet, ...row }) => {
    const front = row.published ? publishedPath('faction-token', row.id) : null;
    return {
      ...row,
      variantName: row.variantName ?? ORIGINAL_VARIANT_NAME,
      emblemObj: emblemMesh(emblem),
      token: front ? (revisionedPreview(front, token) ?? front + '?v=' + previewKey) : null,
      /* Lua reads JSON null as an absent field. Reserve absence for older catalogues. */
      ...(sheet !== undefined && { sheet: revisionedPreview(publishedPath('faction_sheet', row.id), sheet) ?? false }),
    };
  });
  const slots = result.slots.filter(({ asset }) => asset.type === 'deck' || asset.type === 'bundle');
  return { ...result, slots, factions };
}

const fields = factionDefinitionWireSchema.shape.data.unwrap().shape;
/* Keep valid declarations in the author's order, even when a sibling no longer passes validation. */
const extraPhases = fields.extraPhases.default([]).transform((rows) => {
  const seen = new Set<string>();
  return rows.flatMap((row) => {
    const parsed = phaseDeclarationSchema.safeParse(row);
    if (!parsed.success || seen.has(parsed.data.id)) {
      return [];
    }
    const { id, type, before, priority, title, symbol, instructions, allPlayersMustBeReady } = parsed.data;
    seen.add(id);
    return [
      {
        id,
        type,
        allPlayersMustBeReady,
        before,
        priority,
        label: title,
        symbol: canonicalVectorArtwork(symbol),
        instructions,
      },
    ];
  });
});

/* Legacy planets can name an external image. Keep the world, but only load curated art on the table. */
const planetName = z.string().trim();
const planet = z
  .object({
    name: planetName,
    image: PLANET.nullable().catch(null),
    description: z.string().catch(''),
  })
  .refine(({ name, image }) => name.length > 0 || image !== null);

/* An authored back without a publication must not silently become a one-sided troop. */
const troop = fields.troops.element
  .pick({ troopId: true, name: true, count: true, back: true, capable: true, combat: true })
  /* The troop and star enums list the front artwork built by generate:objs. */
  .extend({
    image: fields.troops.element.shape.image.optional().catch(undefined),
    star: fields.troops.element.shape.star.catch(undefined),
    hue: fields.themeColor.optional().catch(undefined),
    planet: planetName.min(1).optional().catch(undefined),
  })
  .strip()
  .transform((row) => ({
    troopId: row.troopId,
    name: row.name,
    count: row.count,
    vector: row.image ? vectorMesh(canonicalVectorArtwork(row.image)) : null,
    star: row.star ? vectorMesh(row.star) : null,
    ...(row.star && row.hue ? { hue: row.hue } : {}),
    ...(row.planet ? { planet: row.planet } : {}),
    hasBack: Boolean(row.back),
    faces: troopBattleFaces<AuthoredFace>([row]).flatMap(({ side, face, capable, values }) =>
      capable && values ? [{ side, name: face.name, ...values }] : []
    ),
  }));
const definition = factionDefinitionWireSchema
  .pick({
    faction: true,
    token: true,
    tokenBack: true,
    cardbacks: true,
    leaders: true,
    traitors: true,
    alliance: true,
    prediction: true,
    troops: true,
  })
  .extend({
    data: z
      .object({
        name: fields.name,
        themeColor: fields.themeColor,
        colors: fields.colors,
        hero: fields.hero.pick({ image: true, name: true }).strip().optional(),
        emblem: fields.emblem.transform(canonicalEmblem),
        extras: fields.extras.default([]),
        extraPhases,
        rules: fields.rules
          .pick({
            spiceCount: true,
            startText: true,
            revivalText: true,
            treacheryCount: true,
            handLimit: true,
            treacheryTracker: true,
          })
          .strip(),
        leaders: z.array(fields.leaders.element.pick({ memberId: true, name: true, strength: true }).strip()),
        planet: z.array(planet.nullable().catch(null)).default([]),
        troops: z.array(troop),
      })
      .transform(({ colors, planet, ...data }) => ({
        ...data,
        preferredColors: colors,
        planets: planet.filter((row) => row !== null),
      }))
      .nullable(),
  });

export async function ttsFaction(query: TtsQuery, factionId: string) {
  const result = definition.nullable().parse(await query('playCatalogue:factionDefinition', { factionId }));
  if (!result?.data) {
    return null;
  }
  if (result.faction.id !== factionId) {
    throw new Error('The faction does not match the request.');
  }
  const emblemObj = emblemMesh(result.data.emblem);
  const shieldRevision =
    result.token && result.data.hero
      ? await sha256Hex(
          new TextEncoder().encode(
            JSON.stringify([
              // Bump when the shield layout, Desdemona font or output recipe changes.
              'desdemona-shield-v1',
              result.token,
              result.data.name,
              result.data.hero.image,
              legacyVariant(result.data.hero.image),
              legacyVariant('/image/shield/shield-base.png'),
            ])
          )
        )
      : null;
  return { ...result, emblemObj, shieldRevision };
}

const placement = BoardTokenPlacement.pick({ asset_id: true, layerId: true, x: true, y: true })
  .partial({ layerId: true })
  .extend({ asset_id: z.string().min(1).max(160) })
  .strip();
const markedCard = z.object({
  icon: z.string().optional(),
  board: z.object({
    tokens: z.array(placement).max(BOARD_MAX_TOKENS).default([]),
    tints: z.array(BoardTint.pick({ id: true, territories: true }).partial({ id: true }).strip()).catch([]),
  }),
});

type Marker = Partial<Omit<z.infer<typeof spiceMarkersSchema>[number], 'symbol'>> & {
  id: string;
  key?: string;
  spot: [number, number];
  kind: 'mine' | 'discovery' | 'custom';
  territory?: string;
};

function markedBlow(
  blow: SpiceBlow,
  data: unknown
): (SpiceBlow & { tokens?: Marker[]; replaceSpice?: boolean }) | undefined {
  const parsed = markedCard.safeParse(data);
  if (!parsed.success) {
    return undefined;
  }
  const { board, icon } = parsed.data;
  // The number on a mine is its collection limit. A Discovery marks a
  // second destination, in addition to the territory receiving loose spice.
  const mine = icon === 'spice-mine' || icon === TINT_STICKER_ARTWORK.spice_mine;
  const placed = board.tokens.filter((token) => token.asset_id !== SPICE_TOKEN_ID);
  if (!placed.length) {
    return mine ? undefined : blow;
  }
  // The Discovery cards mark both the destination tint and the token layer.
  // A homebrew card can repeat any map token above the amount as decoration.
  const discovery = board.tints.find((tint) => tint.id === 'discovery-destination');
  const tokens = placed.map(({ asset_id: id, x, y, layerId }): Marker => {
    const spot: [number, number] = [x, y];
    if (mine) {
      return { kind: 'mine', id, spot, ...(blow.territories.length === 1 && { territory: blow.territories[0] }) };
    }
    if (discovery && layerId?.startsWith('discovery-')) {
      return {
        kind: 'discovery',
        id,
        spot,
        ...(discovery.territories.length === 1 && { territory: discovery.territories[0] }),
      };
    }
    return { kind: 'custom', id, spot };
  });
  return { ...blow, tokens, ...(mine && placed.length === board.tokens.length && { replaceSpice: true }) };
}

// Only the order crosses into the table. The printed subtitle stays on the face.
function battlePriority(data: unknown) {
  const subtitle = z.object({ subName: z.string() }).safeParse(data);
  if (!subtitle.success) {
    return;
  }
  const text = subtitle.data.subName;
  if (/\bweapon\b/i.test(text)) {
    return 1;
  }
  if (/\bdefen[cs]e\b/i.test(text)) {
    return 2;
  }
}

const dimensions = z.object({ physicalSize: PhysicalSize }).optional().catch(undefined);
const markedBack = z.object({ back: z.object({ mode: z.literal('custom'), face: markerFace }) });
const face = assetSupplySchema.pick({ front: true, back: true, backMode: true }).extend({
  asset: assetSupplySchema.shape.asset.partial({ data: true }),
  backToken: z.object({ data: z.unknown().optional() }).nullish(),
});

function projectAsset({ asset: { data, ...identity }, backToken, backMode, back }: z.infer<typeof face>) {
  const blow = spiceBlowOf(identity.type, data);
  if (blow) {
    const spiceBlow = markedBlow(blow, data);
    return spiceBlow ? { ...identity, data: { spiceBlow } } : identity;
  }
  if (identity.type === 'card-storm') {
    const storm = StormCard.pick({ sectors: true }).strip().safeParse(data);
    if (storm.success) {
      return { ...identity, data: storm.data };
    }
  }
  const size = dimensions.parse(data);
  if (identity.type === 'card-treachery' || identity.type === 'card-custom') {
    const priority = battlePriority(data);
    if (priority) {
      return { ...identity, data: { ...size, battlePriority: priority } };
    }
  }
  if (back && identity.type === 'token-disc' && (backMode === 'custom' || backMode === 'reference')) {
    const source = markedBack.safeParse(backMode === 'reference' ? backToken?.data : data);
    if (source.success) {
      return { ...identity, data: { ...size, backKey: source.data.back.face.image } };
    }
  }
  return size ? { ...identity, data: size } : identity;
}

function projectFace(input: z.infer<typeof face>) {
  const { front, back, backMode } = input;
  return { front, back, backMode, asset: projectAsset(input) };
}

const asset = face
  .extend({
    cardDeck: assetSupplySchema.shape.cardDeck,
    members: z.array(face.extend({ count: assetSupplySchema.shape.members.element.shape.count })),
    membersTruncated: assetSupplySchema.shape.membersTruncated,
  })
  .transform(({ members, membersTruncated, cardDeck, ...root }) => ({
    ...projectFace(root),
    cardDeck,
    membersTruncated,
    members: members.map((member) => ({ ...projectFace(member), count: member.count })),
  }));

async function addMarkerArt(query: TtsQuery, supply: z.infer<typeof asset>) {
  const tokens = [supply, ...supply.members].flatMap(({ asset }) =>
    'data' in asset && 'spiceBlow' in asset.data ? (asset.data.spiceBlow?.tokens ?? []) : []
  );
  if (!tokens.length) {
    return;
  }
  const unique = [...new Set(tokens.map((token) => token.id))].sort();
  const byId = new Map<string, z.infer<typeof spiceMarkersSchema>[number]>();
  for (let start = 0; start < unique.length; start += BOARD_MAX_TOKENS) {
    const ids = unique.slice(start, start + BOARD_MAX_TOKENS);
    const prints = spiceMarkersSchema.parse(await query('playCatalogue:spiceMarkers', { ids }));
    for (const print of prints) {
      byId.set(print.id, print);
    }
  }
  for (const token of tokens) {
    const print = byId.get(token.id);
    if (print) {
      const { symbol, ...art } = print;
      Object.assign(token, token.kind === 'discovery' ? { key: symbol } : art);
    }
  }
}

async function supplyAt(query: TtsQuery, type: string, slug: string) {
  const result = asset.nullable().parse(await query('playCatalogue:assetSupply', { type, slug }));
  if (result && (result.asset.type !== type || result.asset.slug !== slug)) {
    throw new Error('The asset does not match the request.');
  }
  if (result) {
    await addMarkerArt(query, result);
  }
  return result;
}

/* A faction can still name an extra by its former slug. Use the same public
 * record as the detail page, with one lookup and no cross-type substitutions. */
async function renamedSupply(query: TtsQuery, type: string, slug: string) {
  const path = await query('formerAddresses:resolve', { address: { kind: 'asset', type, slug } });
  const match = typeof path === 'string' && /^\/assets\/([a-z-]+)\/([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(path);
  if (!match || match[1] !== type || match[2] === slug) {
    return null;
  }
  return supplyAt(query, type, match[2]!);
}

const presetList = z.array(z.object({ key: z.string(), href: z.string().nullable() }));

export async function ttsAsset(query: TtsQuery, type: string, slug: string) {
  const result = (await supplyAt(query, type, slug)) ?? (await renamedSupply(query, type, slug));
  if (!result) {
    return null;
  }
  const { cardDeck, ...piece } = result;
  // TTS needs two faces even for an individual homeworld. Only an explicit
  // null means no deck owns this card. Preserve missing or broken authored backs.
  if (type.startsWith('card-') && cardDeck === null && piece.front && piece.back === null && piece.backMode === null) {
    const key = cardbackPresetKeySchema.safeParse(type === 'card-leaderability' ? 'leader-skill' : type.slice(5));
    if (key.success) {
      const presets = presetList.parse(await query('cardbackPresets:list', {}));
      const href = presets.find((row) => row.key === key.data)?.href;
      if (href && href.replace(/\?v=[a-zA-Z0-9._~-]+$/, '') === publishedPath('cardback-preset', key.data)) {
        return { ...piece, back: href, backMode: 'preset' as const };
      }
    }
  }
  return piece;
}
