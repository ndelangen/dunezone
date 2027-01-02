import { catch as fallback, z } from 'zod';

import { publicationFaceId, publishedPath } from '../../src/shared/asset-publishing/publicationTargets';
import { PLANET } from '../../src/shared/assetIds';
import { customSkinImageId, customSkinLookHash } from '../../src/shared/boards/skins/customSkin';
import type { CustomSkinLook } from '../../src/shared/boards/skins/customSkin';
import { SKINS } from '../../src/shared/boards/skins/skinBasics';
import { skinFingerprint, skinOutline } from '../../src/shared/boards/skins/skinOutline';
import { phaseDeclarationSchema } from '../../src/shared/factions/extraPhases';
import type { AuthoredFace } from '../../src/shared/factions/troopBattle';
import { troopBattleFaces } from '../../src/shared/factions/troopBattle';
import { ORIGINAL_VARIANT_NAME } from '../../src/shared/factions/variantFields';
import { legacyVariant } from '../../src/shared/media/legacyVariant';
import { boardCaptureSchema, factionDefinitionWireSchema, rulesetSupplySchema } from '../../src/shared/play/capture';
import type { RulesetSupply } from '../../src/shared/play/capture';
import {
  DRAFT_CATALOGUE_PAGE_BYTES,
  DRAFT_CATALOGUE_PAGE_SIZE,
  playDraftableFactionsSchema,
} from '../../src/shared/play/drafting';
import type { DraftFaction } from '../../src/shared/play/drafting';
import { TABLE_PHASES } from '../../src/shared/play/phases';
import type { TtsCatalogue, TtsDraftFaction, TtsRules } from '../../src/shared/play/ttsDraft';
import { rulebookEditionArtifactPath } from '../../src/shared/rulebooks/editionArtifacts';
import { rulebookNameSchema, rulebookRevisionSchema } from '../../src/shared/rulebooks/metadata';
import { matchUserImagePath, USER_IMAGE_DELIVERY_ORIGIN } from '../../src/shared/user-images/contract';
import { canonicalVectorArtwork } from '../../src/shared/vectorRules';
import { sha256Hex } from './media-upload';

export { ttsAsset } from './tts-asset';

export type TtsQuery = (path: string, args: Record<string, unknown>) => Promise<unknown>;

/*
 * Pick the fields a table needs before the public cache sees them.
 * The upstream answers also carry owner profiles, board geometry and editable asset data.
 */
const entry = rulesetSupplySchema.shape.ruleset
  .extend({ ready: z.boolean(), coverThumbUrl: fallback(z.string().optional(), undefined) })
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
  return { rulesets: entries, phases } satisfies TtsCatalogue;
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

export function customSkinFront(fingerprint: string, textures: CustomSkinLook) {
  return publishedPath('board-custom-skin', customSkinImageId(fingerprint, customSkinLookHash(textures)));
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
          front: customSkinFront(fingerprint, textures),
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
function canonicalEmblem(path: DraftFaction['emblem']) {
  return canonicalVectorArtwork(path === '/vector/emblem/choam.svg' ? '/vector/generic/choam.svg' : path);
}

function vectorMesh(path: string) {
  return path.replace('/vector/', '/obj/').replace(/\.svg$/, '.obj');
}

function emblemMesh(path: Variant['emblem']) {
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
    emblem: fallback(draftable.shape.emblem.transform(canonicalEmblem).optional(), undefined),
    token: fallback(draftable.shape.token, undefined),
    sheet: fallback(draftable.shape.sheet, null),
    /* A Convex deployment one release behind only supplies the hex theme colour. */
    preferredColors: draftable.shape.preferredColors.default([]),
  });
const draftPage = z.object({
  page: z.array(variant),
  isDone: z.boolean(),
  continueCursor: z.string(),
  pageStatus: z.enum(['SplitRecommended', 'SplitRequired']).nullish(),
});

type Variant = z.output<typeof variant>;
type DraftPage = z.output<typeof draftPage>;

function nextPageSize(current: number, status: DraftPage['pageStatus']) {
  if (status === 'SplitRequired') {
    if (current === 1) {
      throw new Error('A single faction exceeded the catalogue read limit.');
    }
    return Math.floor(current / 2);
  }
  /* Grow back after a dense stretch without forcing the next page to split all over again. */
  return status === 'SplitRecommended' ? current : Math.min(DRAFT_CATALOGUE_PAGE_SIZE, current * 2);
}

function nextCursor({ continueCursor }: DraftPage, seen: Set<string>) {
  if (!continueCursor || seen.has(continueCursor)) {
    throw new Error('The faction catalogue returned a missing or repeated cursor.');
  }
  seen.add(continueCursor);
  return continueCursor;
}

/* Finish the search index before caching the ruleset. A page of invalid editions can be empty. */
async function draftVariants(query: TtsQuery, ruleset: RulesetSupply['ruleset']) {
  const rows = new Map<string, Variant>();
  const seen = new Set<string>();
  let cursor: string | null = null;
  let numItems = DRAFT_CATALOGUE_PAGE_SIZE;
  for (;;) {
    const result = draftPage.parse(
      await query('playCatalogue:draftableFactionPage', {
        rulesetId: ruleset.id,
        paginationOpts: { cursor, numItems, maximumBytesRead: DRAFT_CATALOGUE_PAGE_BYTES },
      })
    );
    /**
     * A byte-limited page can be incomplete.
     * Retry from its start before accepting any rows.
     */
    numItems = nextPageSize(numItems, result.pageStatus);
    if (result.pageStatus === 'SplitRequired') {
      continue;
    }
    for (const row of result.page) {
      rows.set(row.id, row);
    }
    if (result.isDone) {
      return [...rows.values()];
    }
    cursor = nextCursor(result, seen);
  }
}

/* TTS caches by URL. Accept a revision only for this variant's own published file. */
function revisionedPreview(path: string, href: Variant['token']) {
  const prefix = path + '?v=';
  return href?.startsWith(prefix) && /^(?:[\w.~-]|%[\da-fA-F]{2})+$/.test(href.slice(prefix.length)) ? href : null;
}

function draftToken({ id, published, token }: Variant, date: Date) {
  if (!published) {
    return null;
  }
  const front = publishedPath('faction-token', id);
  /* Older catalogue responses omit the front URL. Refresh them daily without reading every kit. */
  return revisionedPreview(front, token) ?? front + '?v=tts-' + date.toISOString().slice(0, 10);
}

function draftVariant({ emblem, sheet, ...row }: Variant, date: Date) {
  return {
    ...row,
    variantName: row.variantName ?? ORIGINAL_VARIANT_NAME,
    emblemObj: emblemMesh(emblem),
    token: draftToken(row, date),
    /* Lua reads JSON null as an absent field. Reserve absence for older catalogues. */
    ...(sheet !== undefined && { sheet: revisionedPreview(publishedPath('faction_sheet', row.id), sheet) ?? false }),
  } satisfies TtsDraftFaction;
}

export async function ttsRuleset(query: TtsQuery, rulesetId: string, now = Date.now()) {
  const result = supply.nullable().parse(await query('playCatalogue:rulesetSupply', { rulesetId }));
  if (!result) {
    return null;
  }
  if (result.ruleset.id !== rulesetId) {
    throw new Error('The ruleset does not match the request.');
  }
  const rows = await draftVariants(query, result.ruleset);
  const date = new Date(now);
  const factions = rows.map((row) => draftVariant(row, date));
  const slots = result.slots.filter(({ asset }) => asset.type === 'deck' || asset.type === 'bundle');
  return { ...result, slots, factions } satisfies TtsRules;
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
    image: fallback(PLANET.nullable(), null),
    description: fallback(z.string(), ''),
  })
  .refine(({ name, image }) => name.length > 0 || image !== null);

/* An authored back without a publication must not silently become a one-sided troop. */
const troop = fields.troops.element
  .pick({ troopId: true, name: true, count: true, back: true, capable: true, combat: true })
  /* The troop and star enums list the front artwork built by generate:objs. */
  .extend({
    image: fallback(fields.troops.element.shape.image.optional(), undefined),
    star: fallback(fields.troops.element.shape.star, undefined),
    hue: fallback(fields.themeColor.optional(), undefined),
    planet: fallback(planetName.min(1).optional(), undefined),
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
        planet: z.array(fallback(planet.nullable(), null)).default([]),
        troops: z.array(troop),
      })
      .transform(({ colors, planet, ...data }) => ({
        ...data,
        preferredColors: colors,
        planets: planet.filter((row) => row !== null),
      }))
      .nullable(),
  });

type Definition = z.output<typeof definition>;

function shieldRevision(token: Definition['token'], { name, hero }: NonNullable<Definition['data']>) {
  if (!token || !hero) {
    return null;
  }
  /* Bump when the shield layout, Desdemona font or output recipe changes. */
  const inputs = [
    'desdemona-shield-v1',
    token,
    name,
    hero.image,
    legacyVariant(hero.image),
    legacyVariant('/image/shield/shield-base.png'),
  ];
  return sha256Hex(new TextEncoder().encode(JSON.stringify(inputs)));
}

export async function ttsFaction(query: TtsQuery, factionId: string) {
  const result = definition.nullable().parse(await query('playCatalogue:factionDefinition', { factionId }));
  if (!result?.data) {
    return null;
  }
  if (result.faction.id !== factionId) {
    throw new Error('The faction does not match the request.');
  }
  return {
    ...result,
    emblemObj: emblemMesh(result.data.emblem),
    shieldRevision: await shieldRevision(result.token, result.data),
  };
}
