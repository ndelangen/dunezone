import { catch as fallback, z } from 'zod';

import { publishedPath } from '../../src/shared/asset-publishing/publicationTargets';
import { cardbackPresetKeySchema } from '../../src/shared/assets/cardbackPresetKeys';
import { PhysicalSize } from '../../src/shared/assets/physicalSize';
import { StormCard } from '../../src/shared/assets/schema';
import { BOARD_MAX_TOKENS, BoardTint, BoardTokenPlacement } from '../../src/shared/boards/markup';
import { TINT_STICKER_ARTWORK } from '../../src/shared/boards/tints';
import { compareCodeUnits } from '../../src/shared/compareText';
import { assetSupplySchema } from '../../src/shared/play/capture';
import type { AssetSupply } from '../../src/shared/play/capture';
import { spiceBlowOf } from '../../src/shared/play/spiceBlow';
import type { SpiceBlow } from '../../src/shared/play/spiceBlow';
import { markerFace, spiceMarkersSchema } from '../../src/shared/play/spiceMarkers';
import { SPICE_TOKEN_ID } from '../../src/shared/play/spiceToken';
import type { TtsQuery } from './tts-data';

const placement = BoardTokenPlacement.pick({ asset_id: true, layerId: true, x: true, y: true })
  .partial({ layerId: true })
  .extend({ asset_id: z.string().min(1).max(160) })
  .strip();
const markedCard = z.object({
  icon: z.string().optional(),
  board: z.object({
    tokens: z.array(placement).max(BOARD_MAX_TOKENS).default([]),
    tints: fallback(z.array(BoardTint.pick({ id: true, territories: true }).partial({ id: true }).strip()), []),
  }),
});

type Print = z.infer<typeof spiceMarkersSchema>[number];
type Marker = Partial<Omit<Print, 'symbol'>> & {
  id: string;
  key?: string;
  spot: [number, number];
  kind: 'mine' | 'discovery' | 'custom';
  territory?: string;
};

type Destinations = { mine?: string[]; discovery?: string[] };

function singleTerritory(territories: string[]) {
  return territories.length === 1 ? { territory: territories[0] } : {};
}

function placedMarker({ asset_id: id, x, y, layerId }: z.infer<typeof placement>, destinations: Destinations): Marker {
  const spot: [number, number] = [x, y];
  const { mine, discovery } = destinations;
  if (mine) {
    return { kind: 'mine', id, spot, ...singleTerritory(mine) };
  }
  /**
   * A Discovery needs both the destination tint and the token layer.
   * Homebrew cards can repeat any map token above the amount as decoration.
   */
  if (discovery && layerId?.startsWith('discovery-')) {
    return { kind: 'discovery', id, spot, ...singleTerritory(discovery) };
  }
  return { kind: 'custom', id, spot };
}

function destinationsOf({ board, icon }: z.infer<typeof markedCard>, blow: SpiceBlow): Destinations {
  const mine = icon === 'spice-mine' || icon === TINT_STICKER_ARTWORK.spice_mine;
  return {
    mine: mine ? blow.territories : undefined,
    discovery: board.tints.find((tint) => tint.id === 'discovery-destination')?.territories,
  };
}

function markedBlow(
  blow: SpiceBlow,
  data: unknown
): (SpiceBlow & { tokens?: Marker[]; replaceSpice?: boolean }) | undefined {
  const parsed = markedCard.safeParse(data);
  if (!parsed.success) {
    return undefined;
  }
  const destinations = destinationsOf(parsed.data, blow);
  const placements = parsed.data.board.tokens;
  const placed = placements.filter((token) => token.asset_id !== SPICE_TOKEN_ID);
  if (!placed.length) {
    return destinations.mine ? undefined : blow;
  }
  /**
   * A mine's number limits collection.
   * It only supplies loose spice if the card places spice too.
   */
  const tokens = placed.map((token) => placedMarker(token, destinations));
  const replaceSpice = destinations.mine && placed.length === placements.length;
  return { ...blow, tokens, ...(replaceSpice && { replaceSpice: true }) };
}

/**
 * Only the order crosses into the table.
 * The printed subtitle stays on the face.
 */
function battlePriority(data: unknown) {
  const subtitle = z.object({ subName: z.string() }).safeParse(data);
  if (!subtitle.success) {
    return undefined;
  }
  const text = subtitle.data.subName;
  if (/\bweapon\b/i.test(text)) {
    return 1;
  }
  if (/\bdefen[cs]e\b/i.test(text)) {
    return 2;
  }
  return undefined;
}

const dimensions = fallback(z.object({ physicalSize: PhysicalSize }).optional(), undefined);
const markedBack = z
  .object({ back: z.object({ mode: z.literal('custom'), face: markerFace }) })
  .transform(({ back }) => back.face.image);
const storm = StormCard.pick({ sectors: true }).strip();
const face = assetSupplySchema.pick({ front: true, back: true, backMode: true }).extend({
  asset: assetSupplySchema.shape.asset.partial({ data: true }),
  backToken: z.object({ data: z.unknown().optional() }).nullish(),
});
type Face = z.infer<typeof face>;

function pileBackSource({ backMode, backToken, asset }: Face) {
  if (backMode === 'custom') {
    return asset.data;
  }
  if (backMode === 'reference') {
    return backToken?.data;
  }
  return undefined;
}

function pileBack(input: Face) {
  if (input.back && input.asset.type === 'token-disc') {
    return markedBack.safeParse(pileBackSource(input)).data;
  }
  return undefined;
}

function pieceDetails(input: Face) {
  const { type, data } = input.asset;
  const size = dimensions.parse(data);
  if (type === 'card-treachery' || type === 'card-custom') {
    const priority = battlePriority(data);
    return priority ? { ...size, battlePriority: priority } : size;
  }
  const backKey = pileBack(input);
  return backKey ? { ...size, backKey } : size;
}

function assetDetails(input: Face) {
  const { type, data } = input.asset;
  const blow = spiceBlowOf(type, data);
  if (blow) {
    const spiceBlow = markedBlow(blow, data);
    return spiceBlow ? { spiceBlow } : undefined;
  }
  const weather = type === 'card-storm' ? storm.safeParse(data).data : undefined;
  return weather ?? pieceDetails(input);
}

function projectAsset(input: Face) {
  const { id, type, slug, name } = input.asset;
  const data = assetDetails(input);
  return { id, type, slug, name, ...(data && { data }) };
}

function projectFace(input: Face) {
  const { front, back, backMode } = input;
  return { front, back, backMode, asset: projectAsset(input) };
}

const asset = face.extend({
  cardDeck: assetSupplySchema.shape.cardDeck,
  members: z.array(face.extend({ count: assetSupplySchema.shape.members.element.shape.count })),
  membersTruncated: assetSupplySchema.shape.membersTruncated,
});

function projectSupply({ members, membersTruncated, cardDeck, ...root }: z.infer<typeof asset>) {
  return {
    ...projectFace(root),
    cardDeck,
    membersTruncated,
    members: members.map((member) => ({ ...projectFace(member), count: member.count })),
  };
}

type Supply = ReturnType<typeof projectSupply>;
type AssetAddress = Pick<AssetSupply['asset'], 'type' | 'slug'>;

function markersOf({ asset: { data } }: Pick<Supply, 'asset'>): Marker[] {
  if (!data || !('spiceBlow' in data)) {
    return [];
  }
  return data.spiceBlow.tokens ?? [];
}

async function markerArt(query: TtsQuery, tokens: Marker[]) {
  const markerIds = [...new Set(tokens.map((token) => token.id))].sort(compareCodeUnits);
  const byId = new Map<string, Print>();
  for (let start = 0; start < markerIds.length; start += BOARD_MAX_TOKENS) {
    const ids = markerIds.slice(start, start + BOARD_MAX_TOKENS);
    const prints = spiceMarkersSchema.parse(await query('playCatalogue:spiceMarkers', { ids }));
    for (const print of prints) {
      byId.set(print.id, print);
    }
  }
  return byId;
}

function applyPrint(token: Marker, print: Print | undefined) {
  if (!print) {
    return;
  }
  const { symbol, ...art } = print;
  Object.assign(token, token.kind === 'discovery' ? { key: symbol } : art);
}

async function addMarkerArt(query: TtsQuery, supply: Supply) {
  const tokens = [supply, ...supply.members].flatMap(markersOf);
  if (!tokens.length) {
    return;
  }
  const byId = await markerArt(query, tokens);
  for (const token of tokens) {
    applyPrint(token, byId.get(token.id));
  }
}

async function supplyAt(query: TtsQuery, address: AssetAddress) {
  const result = asset.nullable().parse(await query('playCatalogue:assetSupply', address));
  if (!result) {
    return null;
  }
  if (result.asset.type !== address.type || result.asset.slug !== address.slug) {
    throw new Error('The asset does not match the request.');
  }
  const supply = projectSupply(result);
  await addMarkerArt(query, supply);
  return supply;
}

/* A faction can still name an extra by its former slug. Allow one redirect within the same asset type. */
async function renamedSupply(query: TtsQuery, address: AssetAddress) {
  const path = await query('formerAddresses:resolve', { address: { kind: 'asset', ...address } });
  if (typeof path !== 'string') {
    return null;
  }
  const match = /^\/assets\/([a-z-]+)\/([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(path);
  if (match?.[1] !== address.type || match[2] === address.slug) {
    return null;
  }
  return supplyAt(query, { type: address.type, slug: match[2]! });
}

const presetList = z.array(z.object({ key: z.string(), href: z.string().nullable() }));

function cardPresetKey({ type }: AssetAddress) {
  if (!type.startsWith('card-')) {
    return undefined;
  }
  return cardbackPresetKeySchema.safeParse(type === 'card-leaderability' ? 'leader-skill' : type.slice(5)).data;
}

async function presetBack(query: TtsQuery, { asset, back, backMode }: Omit<Supply, 'cardDeck'>) {
  if (back !== null || backMode !== null) {
    return undefined;
  }
  const key = cardPresetKey(asset);
  if (!key) {
    return undefined;
  }
  const presets = presetList.parse(await query('cardbackPresets:list', {}));
  const href = presets.find((row) => row.key === key)?.href;
  if (href?.replace(/\?v=[a-zA-Z0-9._~-]+$/, '') === publishedPath('cardback-preset', key)) {
    return href;
  }
  return undefined;
}

export async function ttsAsset(query: TtsQuery, type: string, slug: string) {
  const address = { type, slug };
  const result = (await supplyAt(query, address)) ?? (await renamedSupply(query, address));
  if (!result) {
    return null;
  }
  const { cardDeck, ...piece } = result;
  /**
   * Only an explicit null means no deck owns this card.
   * Preserve missing or broken authored backs.
   */
  if (cardDeck !== null || !piece.front) {
    return piece;
  }
  const back = await presetBack(query, piece);
  return back ? { ...piece, back, backMode: 'preset' as const } : piece;
}
