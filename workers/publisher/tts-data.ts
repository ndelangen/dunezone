import { z } from 'zod';

import { publicationFaceId, publishedHref, publishedPath } from '../../src/shared/asset-publishing/publicationTargets';
import { cardbackPresetKeySchema } from '../../src/shared/assets/cardbackPresetKeys';
import { PhysicalSize } from '../../src/shared/assets/physicalSize';
import { StormCard } from '../../src/shared/assets/schema';
import { customSkinImageId, customSkinLookHash } from '../../src/shared/boards/skins/customSkin';
import { SKINS } from '../../src/shared/boards/skins/skinBasics';
import { skinFingerprint, skinOutline } from '../../src/shared/boards/skins/skinOutline';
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
import { playDraftableFactionsSchema } from '../../src/shared/play/drafting';
import { TABLE_PHASES } from '../../src/shared/play/phases';
import { spiceBlowOf } from '../../src/shared/play/spiceBlow';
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
  .extend({ coverThumbUrl: z.string().optional().catch(undefined) })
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
  const { entries, pageCount } = rulesetPage.parse(await query('rulesets:catalogue', {}));
  /* The first page fixes the count and every batch shares the request deadline. */
  for (let page = 2; page <= pageCount; page += PAGES_PER_BATCH) {
    const length = Math.min(PAGES_PER_BATCH, pageCount - page + 1);
    const batch = await Promise.all(
      Array.from({ length }, (_, offset) => query('rulesets:catalogue', { page: page + offset }))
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
const variant = playDraftableFactionsSchema.shape.factions.element.pick({
  id: true,
  name: true,
  slug: true,
  variantName: true,
  familyId: true,
  color: true,
  linked: true,
  published: true,
});
const draft = z.object({ factions: z.array(variant) });

export async function ttsRuleset(query: TtsQuery, rulesetId: string, now = Date.now()) {
  const result = supply.nullable().parse(await query('playCatalogue:rulesetSupply', { rulesetId }));
  if (!result) {
    return null;
  }
  if (result.ruleset.id !== rulesetId) {
    throw new Error('The ruleset does not match the request.');
  }
  const rows = draft.parse(await query('playCatalogue:draftableFactions', { rulesetId }));
  /*
   * TTS caches pictures by URL and the draft lacks publication revisions.
   * Refresh previews daily without reading every kit.
   * Selected kits carry the actual revisions.
   */
  const previewKey = `tts-${new Date(now).toISOString().slice(0, 10)}`;
  const factions = rows.factions.map((row) => ({
    ...row,
    variantName: row.variantName ?? ORIGINAL_VARIANT_NAME,
    token: row.published ? publishedHref('faction-token', row.id, previewKey) : null,
  }));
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

/* An authored back without a publication must not silently become a one-sided troop. */
const troop = fields.troops.element
  .pick({ troopId: true, name: true, count: true, back: true, capable: true, combat: true })
  .strip()
  .transform((row) => ({
    troopId: row.troopId,
    name: row.name,
    count: row.count,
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
        hero: fields.hero.pick({ image: true, name: true }).strip().optional(),
        /* The legacy CHOAM emblem has no paths. The current media library supplies its generic vector. */
        emblem: fields.emblem.transform((path) =>
          canonicalVectorArtwork(path === '/vector/emblem/choam.svg' ? '/vector/generic/choam.svg' : path)
        ),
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
        troops: z.array(troop),
      })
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
  const { emblem } = result.data;
  const emblemObj = /^\/vector\/(emblem|generic)\/[\w-]+\.svg$/.test(emblem)
    ? emblem.replace('/vector/', '/obj/').replace(/\.svg$/, '.obj')
    : null;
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

const dimensions = z.object({ physicalSize: PhysicalSize }).optional().catch(undefined);
const face = assetSupplySchema.pick({ front: true, back: true, backMode: true }).extend({
  asset: assetSupplySchema.shape.asset.partial({ data: true }).transform(({ data, ...identity }) => {
    const spiceBlow = spiceBlowOf(identity.type, data);
    if (spiceBlow) {
      return { ...identity, data: { spiceBlow } };
    }
    if (identity.type === 'card-storm') {
      const storm = StormCard.pick({ sectors: true }).strip().safeParse(data);
      if (storm.success) {
        return { ...identity, data: storm.data };
      }
    }
    const size = dimensions.parse(data);
    return size ? { ...identity, data: size } : identity;
  }),
});
const asset = face.extend({
  cardDeck: assetSupplySchema.shape.cardDeck,
  members: z.array(face.extend({ count: assetSupplySchema.shape.members.element.shape.count })),
  membersTruncated: assetSupplySchema.shape.membersTruncated,
});

async function supplyAt(query: TtsQuery, type: string, slug: string) {
  const result = asset.nullable().parse(await query('playCatalogue:assetSupply', { type, slug }));
  if (result && (result.asset.type !== type || result.asset.slug !== slug)) {
    throw new Error('The asset does not match the request.');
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
