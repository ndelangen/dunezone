import { initialSnapshot } from '@shared/play/commands';
import type { TablePiece } from '@shared/play/model';
import { expect, test, vi } from 'vite-plus/test';

import { pieceHasMenu } from './pieceMenu';
import { pieceMenuActions } from './pieceMenuActions';
import type { MenuControls } from './pieceMenuActions';

const pieces = initialSnapshot().table.pieces;
const card = pieces.find((piece) => piece.id === 'treachery-card-loose')!;
const deck = pieces.find((piece) => piece.id === 'treachery-deck')!;
const leader: TablePiece = {
  ...pieces.find((piece) => piece.kind === 'force')!,
  id: 'leader',
  items: [
    {
      id: 'leader-1',
      faceUp: true,
      artwork: {
        type: 'token-leader',
        front: 'https://art.invalid/leader.jpg',
        back: 'https://art.invalid/leader.jpg',
      },
    },
  ],
};

/* The controls a seated player holds, with the hand taking what the table session says it can. */
function controls(canTake: (pieceId: string) => boolean): MenuControls & { take: ReturnType<typeof vi.fn> } {
  const take = vi.fn();
  return {
    deckControls: { recipients: [], draw: vi.fn(), shuffle: vi.fn() },
    peekControls: { peek: vi.fn(), arrange: vi.fn(), pull: vi.fn() },
    deleteControls: { remove: vi.fn(), restore: vi.fn() },
    handControls: { canTake, take },
    take,
  };
}

const labels = (piece: TablePiece, menu: MenuControls) =>
  pieceMenuActions(piece, menu, { reserved: false, onClose: () => {} }).map((action) => action.label);

test('a loose card and a battle leader offer Take into hand, after the piece’s own actions and before delete', () => {
  const menu = controls(() => true);
  expect(labels(card, menu)).toEqual([
    'Peek',
    'Draw a card',
    'Deal a card',
    'Shuffle',
    'Take into hand',
    'Hold to delete permanently',
  ]);
  expect(labels(leader, menu)).toEqual(['Take into hand', 'Hold to delete permanently']);
});

test('the item is absent, not disabled, for a piece the hand cannot take, and without hand controls', () => {
  const menu = controls((pieceId) => pieceId === card.id);
  expect(labels(deck, menu)).not.toContain('Take into hand');
  expect(labels(card, { ...menu, handControls: undefined })).not.toContain('Take into hand');
});

test('picking it sends the piece to the hand and closes the ring', () => {
  const menu = controls(() => true);
  const onClose = vi.fn();
  const take = pieceMenuActions(card, menu, { reserved: false, onClose }).find((action) => action.key === 'hand')!;
  take.onSelect!();
  expect(menu.take).toHaveBeenCalledWith(card.id);
  expect(onClose).toHaveBeenCalledOnce();
});

test('a battle leader laid face up by a reveal still opens its ring, where it can go back to the hand', () => {
  expect(pieceHasMenu({ ...leader, battleOverlay: 'battle' })).toBe(true);
});

test('a face-up spice card offers its spice first, and on a pile keeps the pile’s peek beside it', () => {
  const spiceBlow = { amount: 8, territories: ['broken_land'] };
  const topped = (items: TablePiece['items']): TablePiece => {
    const top = items.at(-1)!;
    return {
      ...deck,
      items: [
        ...items.slice(0, -1),
        { ...top, faceUp: true, artwork: { back: 'https://art.invalid/back.jpg', type: 'card-spice', spiceBlow } },
      ],
    };
  };
  const menu: MenuControls = {
    ...controls(() => false),
    spiceBlowControls: {
      placement: () => ({ amount: 8, name: 'Broken Land' }),
      place: vi.fn(),
      placeAll: vi.fn(),
    },
  };
  const pile = labels(topped(deck.items), menu);
  expect(pile.slice(0, 2)).toEqual(['Place 8 spice on Broken Land', expect.stringMatching(/^Peek/)]);
  expect(pile.length).toBeLessThanOrEqual(6);
  const lone = labels(topped(deck.items.slice(0, 1)), menu);
  expect(lone[0]).toBe('Place 8 spice on Broken Land');
  expect(lone).not.toContainEqual(expect.stringMatching(/^Peek/));
});

test('another faction’s token opens a ring led by the viewer’s alliance action, which sends it (#2978)', () => {
  const token: TablePiece = {
    ...pieces.find((piece) => piece.kind === 'force')!,
    id: 'fremen-token',
    stackKey: 'faction-token:fremen',
  };
  const act = vi.fn();
  const relations = { 'fremen-token': 'none' } as const;
  const menu: MenuControls = {
    ...controls(() => false),
    allianceControls: { relation: (pieceId) => relations[pieceId as keyof typeof relations] ?? null, act },
  };
  expect(pieceHasMenu(token, menu.allianceControls)).toBe(true);
  /* Without an alliance action (a spectator, the viewer's own token, outside play), a token has no menu to open. */
  expect(pieceHasMenu(token)).toBe(false);
  expect(pieceHasMenu({ ...token, id: 'own-token' }, menu.allianceControls)).toBe(false);
  const [first] = pieceMenuActions(token, menu, { reserved: false, onClose: () => {} });
  expect(first?.label).toBe('Offer alliance');
  first?.onSelect?.();
  expect(act).toHaveBeenCalledWith('fremen-token', 'alliance-offer');
  /* The viewer's own token has no relation, so no alliance action. */
  const own = { ...token, id: 'own-token' };
  expect(labels(own, menu)).not.toContain('Offer alliance');
});

test('a piece that can be deleted offers Return to the game box just before the held delete, and sends it', () => {
  const base = controls(() => true);
  const returnToBox = vi.fn();
  const menu: MenuControls = { ...base, deleteControls: { ...base.deleteControls!, returnToBox } };
  expect(labels(card, menu).slice(-3)).toEqual([
    'Take into hand',
    'Return to the game box',
    'Hold to delete permanently',
  ]);
  const onClose = vi.fn();
  const back = pieceMenuActions(deck, menu, { reserved: false, onClose }).find(
    (action) => action.key === 'box-return'
  )!;
  /* Nothing is lost, so it is a plain press, not a hold. */
  expect(back.held).toBeUndefined();
  back.onSelect!();
  expect(returnToBox).toHaveBeenCalledWith(deck.id);
  expect(onClose).toHaveBeenCalledOnce();
});

test('Return to the game box is off for a locked piece or one another player carries, and absent where the table does not take it', () => {
  const base = controls(() => false);
  const menu: MenuControls = { ...base, deleteControls: { ...base.deleteControls!, returnToBox: vi.fn() } };
  const returning = (piece: TablePiece, reserved: boolean) =>
    pieceMenuActions(piece, menu, { reserved, onClose: () => {} }).find((action) => action.key === 'box-return');
  expect(returning(deck, false)?.disabled).toBe(false);
  expect(returning({ ...deck, locked: true }, false)?.disabled).toBe(true);
  expect(returning(deck, true)?.disabled).toBe(true);
  const token: TablePiece = { ...leader, id: 'token', stackKey: 'faction-token:fremen' };
  expect(returning(token, false)).toBeUndefined();
  expect(labels(deck, base)).not.toContain('Return to the game box');
});

test('a traitor card or deck adds the held force collect and the deal of four each, which no other card offers', () => {
  const traitors = { collect: vi.fn(), deal: vi.fn(), dealBlocker: vi.fn(() => undefined as string | undefined) };
  const menu = controls(() => false);
  menu.deckControls = { ...menu.deckControls!, traitors };
  const stack: TablePiece = { ...deck, stackKey: 'cards:traitor' };
  const onClose = vi.fn();
  const ring = (reserved = false, dealBlocker?: string) =>
    pieceMenuActions(stack, menu, { reserved, dealBlocker, onClose });
  const item = (key: string, reserved = false, dealBlocker?: string) =>
    ring(reserved, dealBlocker).find((action) => action.key === key)!;
  expect(item('traitors-collect')).toMatchObject({ held: true, disabled: false });
  expect(item('traitors-deal').disabled).toBe(false);
  item('traitors-collect').onSelect!();
  item('traitors-deal').onSelect!();
  expect(traitors.collect).toHaveBeenCalledOnce();
  expect(traitors.deal).toHaveBeenCalledOnce();
  expect(onClose).toHaveBeenCalledTimes(2);
  /* The deal greys out while the menu's subscription says why it cannot run, and both while another player carries the stack. */
  expect(item('traitors-deal', false, 'Collect the traitor cards into one deck first.').disabled).toBe(true);
  expect(item('traitors-collect', true).disabled).toBe(true);
  /* Neither shows on another card, nor on a table that takes neither. */
  expect(labels(deck, menu)).not.toContain(item('traitors-collect').label);
  expect(labels(stack, { ...menu, deckControls: { ...menu.deckControls!, traitors: undefined } })).not.toContain(
    item('traitors-collect').label
  );
});
