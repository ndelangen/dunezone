import { invalidAsset } from './files';
import type { Files } from './files';
import { createCardPrinter } from './pieceCards';
import { createCases } from './pieceCases';
import { createModels } from './pieceModels';
import { createTiles } from './pieceTiles';
import { tint } from './pieceTint';
import { createPrints } from './prints';

type Member = {
  asset: { name: string; type: string; data?: { physicalSize?: number; battlePriority?: number } };
  front: string;
  back?: string;
  backMode?: string;
};
type Members = (Member & { count: number })[];
type Supply = Member & { membersTruncated?: boolean; members?: Members };

function copies(count: number, total: number) {
  if (typeof count !== 'number' || count < 1 || count > 100 || count % 1 !== 0) {
    invalidAsset('Invalid number of copies.');
  }
  if (total + count > 500) {
    invalidAsset('Too many pieces in this container.');
  }
}

export function createPieces(files: Files, draw: (this: void, count: number) => number) {
  const models = createModels(files);
  const cases = createCases(models);
  const tiles = createTiles(files);
  const cards = createCardPrinter(files, draw);

  function token(member: Member, edge?: string) {
    const { asset } = member;
    if (!asset.type.startsWith('token-')) {
      invalidAsset('Expected a token.');
    }
    if (!member.back || member.backMode === 'dangling') {
      invalidAsset('A token has no published back.');
    }
    const size = asset.data?.physicalSize ?? 1;
    if (typeof size !== 'number' || !(size >= 0.2 && size <= 2)) {
      invalidAsset('Invalid token size.');
    }
    const piece = tiles.tile(asset.name, member.front, member.back, size * 1.4, true, edge);
    if (asset.type === 'token-plate') {
      piece.CustomImage.CustomTile.Type = 0;
    }
    return piece;
  }

  function supplyDeck(name: string, members: Members, back?: string) {
    const prints: Parameters<typeof cards.deck>[1] = [];
    for (const member of members) {
      copies(member.count, prints.length);
      if (!member.asset.type.startsWith('card-')) {
        invalidAsset('Expected a card in the deck.');
      }
      const print = {
        front: member.front,
        back,
        asset: member.asset,
        treachery: member.asset.type === 'card-treachery',
      };
      for (let i = 0; i < member.count; i++) {
        prints.push(print);
      }
    }
    /* Even a one-card supply deck starts face down. */
    const deck = cards.deck(name, prints);
    deck.Transform.rotZ = 180;
    return deck;
  }

  function bundle(name: string, members: Members, edge?: string) {
    const contents: GObjectData[] = [];
    for (const member of members) {
      copies(member.count, contents.length);
      for (let i = 0; i < member.count; i++) {
        contents.push(token(member, edge));
      }
    }
    return cases.bag(name, contents);
  }

  function asset(supply: Supply & { asset: { type: `token-${string}` } }, edge?: string): ReturnType<typeof token>;
  function asset(supply: Supply, edge?: string): GObjectData;
  function asset(supply: Supply, edge?: string) {
    if (!supply?.asset || supply.membersTruncated) {
      invalidAsset('Incomplete catalogue entry.');
    }
    if (supply.backMode === 'dangling') {
      invalidAsset('The asset references a missing back.');
    }
    const { name, type } = supply.asset;
    if (type.startsWith('card-')) {
      return cards.deck(name, [supply]);
    }
    if (type.startsWith('token-')) {
      return token(supply, edge);
    }
    if (type !== 'deck' && type !== 'bundle') {
      invalidAsset('Unsupported asset type.');
    }
    if (!supply.members || supply.members.length === 0) {
      invalidAsset('The container is empty.');
    }
    return type === 'deck' ? supplyDeck(name, supply.members, supply.back) : bundle(name, supply.members, edge);
  }
  return { ...models, ...cases, ...tiles, ...cards, ...createPrints(files), tint, asset };
}
