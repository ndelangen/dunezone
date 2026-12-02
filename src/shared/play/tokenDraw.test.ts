import { describe, expect, test } from 'vite-plus/test';

import { applyPieceAction, drawTokenInState, hideBoxTokensInState } from './commands';
import { RoomProjection } from './engine/state';
import { freshTableState } from './model';
import type { TablePiece, TableState } from './model';
import { clientMessageSchema } from './protocol';
import type { TokenDraw } from './protocol';
import { discoveryPiles, drawableTokens, hideableBoxTokens, TECH_TOKEN_DRAW } from './tokenDraw';

const HIEREG = 'https://example.test/hiereg.jpg';
const SMUGGLER = 'https://example.test/smuggler.jpg';
const FROM_HIEREG: TokenDraw = { type: 'discovery', back: HIEREG };

/* Discovery tokens in the game box, as the ruleset's Discovery token bundle delivers them: marked, each with its own face behind its pile's back. */
function discs(id: string, names: string[], back: string, extra: Partial<TablePiece> = {}): TablePiece {
  return {
    id,
    label: names[0]!,
    kind: 'force',
    owner: 'shared',
    inventory: 'shared',
    color: '#d5ba8c',
    accent: '#ead9bb',
    stackKey: `token:${id}`,
    items: names.map((name, index) => ({
      id: `${id}-${index}`,
      faceUp: true,
      artwork: { front: `https://example.test/${name}.jpg`, back, name, type: 'token-disc', size: 2, discovery: true },
    })),
    position: [-25, 0, -25],
    orientation: 0,
    zoneId: null,
    locked: false,
    ...extra,
  };
}

/* The same pieces as tech tokens. */
function asTech(piece: TablePiece): TablePiece {
  return {
    ...piece,
    items: piece.items.map(({ artwork, ...item }) => {
      const { discovery: _discovery, ...rest } = artwork!;
      return { ...item, artwork: { ...rest, type: 'token-tech' } };
    }),
  };
}

/* The same pieces as plain disc tokens from any other bundle, such as faction tokens: no Discovery tokens, whatever back they share. */
function asPlainDisc(piece: TablePiece): TablePiece {
  return {
    ...piece,
    items: piece.items.map(({ artwork, ...item }) => {
      const { discovery: _discovery, ...rest } = artwork!;
      return { ...item, artwork: rest };
    }),
  };
}

function tableWith(...pieces: TablePiece[]): TableState {
  return { ...freshTableState(), pieces: [...freshTableState().pieces, ...pieces] };
}

const drawnOnTable = (state: TableState) =>
  state.pieces.filter((piece) => piece.items[0]?.artwork?.type === 'token-disc' && !piece.inventory);

describe('the Discovery token piles a random draw is offered for', () => {
  test('one pile for each back, counting every Discovery token behind it', () => {
    const box = [
      discs('cistern', ['Cistern'], HIEREG),
      discs('shrine', ['Shrine', 'Shrine'], HIEREG),
      discs('ornithopter', ['Ornithopter'], SMUGGLER),
      discs('stash', ['Spice Stash'], SMUGGLER),
    ];
    expect(discoveryPiles(box)).toEqual([
      { back: HIEREG, count: 3 },
      { back: SMUGGLER, count: 2 },
    ]);
  });

  test('a single Discovery token is a pile of one', () => {
    expect(discoveryPiles([discs('cistern', ['Cistern'], HIEREG)])).toEqual([{ back: HIEREG, count: 1 }]);
  });

  test('disc tokens from other bundles sharing a back, and Discovery tokens out of the box or being carried, are no pile', () => {
    const others = asPlainDisc(discs('stand-ins', ['Cistern', 'Shrine'], HIEREG));
    const placed = discs('shrine', ['Shrine'], HIEREG, { inventory: undefined });
    const carried = discs('sietch', ['Sietch'], HIEREG, { locked: true });
    expect(discoveryPiles([others, placed, carried])).toEqual([]);
  });
});

describe('drawing a Discovery token', () => {
  test('takes one of the tokens behind the named back and sets it down face down, under a new id', () => {
    const state = tableWith(
      discs('cistern', ['Cistern'], HIEREG),
      discs('shrine', ['Shrine'], HIEREG),
      discs('ornithopter', ['Ornithopter'], SMUGGLER)
    );
    const next = drawTokenInState(state, FROM_HIEREG, 'Atreides', undefined, () => 1);
    const [drawn] = drawnOnTable(next);
    expect(drawn!.items).toEqual([
      expect.objectContaining({ faceUp: false, artwork: expect.objectContaining({ name: 'Shrine' }) }),
    ]);
    expect(drawn!.inventory).toBeUndefined();
    /* Nothing everyone saw in the game box, the piece, its item or its stack key, may name the face-down token on the table. */
    expect(drawn!.id).not.toBe('shrine');
    expect(drawn!.items[0]!.id).not.toBe('shrine-0');
    expect(drawn!.stackKey).toBe(`token:back:${HIEREG}`);
    expect(next.selectedPieceId).toBe(drawn!.id);
    expect(next.pieces.filter((piece) => piece.inventory).map((piece) => piece.id)).toEqual(['cistern', 'ornithopter']);
  });

  test('its log line says a token was drawn, never which', () => {
    const state = tableWith(discs('cistern', ['Cistern'], HIEREG), discs('shrine', ['Shrine'], HIEREG));
    const next = drawTokenInState(state, FROM_HIEREG, 'Atreides', undefined, () => 0);
    expect(next.events[0]).toMatchObject({
      command: 'token.draw',
      status: 'accepted',
      message: 'Atreides drew a Discovery token at random from the game box, face down.',
    });
  });

  test('gives every token the same chance, so one drawn off a stack leaves the rest in the game box', () => {
    const state = tableWith(discs('hiereg', ['Cistern', 'Shrine', 'Sietch'], HIEREG));
    expect(drawableTokens(state.pieces, FROM_HIEREG)).toHaveLength(3);
    const next = drawTokenInState(state, FROM_HIEREG, 'Atreides', undefined, () => 1);
    expect(drawnOnTable(next)[0]!.items.map((item) => item.artwork?.name)).toEqual(['Shrine']);
    expect(next.pieces.find((piece) => piece.id === 'hiereg')!.items.map((item) => item.id)).toEqual([
      'hiereg-0',
      'hiereg-2',
    ]);
  });

  test('lands near the spot it is drawn to', () => {
    const state = tableWith(discs('cistern', ['Cistern'], HIEREG));
    const [drawn] = drawnOnTable(drawTokenInState(state, FROM_HIEREG, 'Atreides', [3, 0, 14], () => 0));
    expect(Math.hypot(drawn!.position[0] - 3, drawn!.position[2] - 14)).toBeLessThan(3);
  });

  test('refuses a pile with nothing left, and never takes a tech token, another disc token or a token on the table', () => {
    const tech = asTech(discs('customs', ['Customs'], HIEREG));
    const plain = asPlainDisc(discs('stand-in', ['Stand-in'], HIEREG));
    const placed = discs('shrine', ['Shrine'], HIEREG, { inventory: undefined, position: [0, 0, 0] });
    expect(() => drawTokenInState(tableWith(tech, plain, placed), FROM_HIEREG)).toThrow(
      'There are no Discovery tokens with that back left in the game box.'
    );
  });

  test('is a table command any player can send, for Discovery tokens and tech tokens alike', () => {
    const state = tableWith(discs('cistern', ['Cistern'], HIEREG));
    const next = applyPieceAction(state, { kind: 'token-draw', from: FROM_HIEREG }, 0, 'Atreides');
    expect(drawnOnTable(next)).toHaveLength(1);
    const tech = asTech(discs('customs', ['Customs'], 'https://example.test/Customs.jpg'));
    const general = applyPieceAction(tableWith(tech), { kind: 'token-draw', from: TECH_TOKEN_DRAW }, 0, 'Atreides');
    expect(
      general.pieces.filter((piece) => !piece.inventory && piece.items[0]?.artwork?.name === 'Customs')
    ).toHaveLength(1);
    expect(general.events[0]!.message).toBe('Atreides drew Customs from the tech tokens.');
  });

  test('a draw parses as a command only when it names a shelf it can draw from', () => {
    const command = (action: unknown) =>
      clientMessageSchema.safeParse({ type: 'command', commandId: 'c-1', expectedRevision: 0, action }).success;
    expect(command({ kind: 'tech-token-draw' })).toBe(false);
    expect(command({ kind: 'token-draw', from: { type: 'token-tech' } })).toBe(true);
    expect(command({ kind: 'token-draw', from: FROM_HIEREG })).toBe(true);
    expect(command({ kind: 'token-draw', from: { type: 'discovery' } })).toBe(false);
    expect(command({ kind: 'token-draw', from: { type: 'token-disc', back: HIEREG } })).toBe(false);
  });
});

describe("a game box shelf's Hide", () => {
  const boxed = (state: TableState) => state.pieces.filter((piece) => piece.inventory === 'shared');

  test('lays every tech token alone and face down, shuffled under ids and stack keys that name only the back', () => {
    const state = tableWith(
      asTech(discs('customs', ['Customs', 'Customs'], HIEREG)),
      asTech(discs('sab', ['Sabotage'], HIEREG))
    );
    const next = hideBoxTokensInState(state, 'token-tech', true, 'Atreides', () => 0);
    const tokens = boxed(next);
    expect(tokens).toHaveLength(3);
    for (const token of tokens) {
      expect(token.items).toHaveLength(1);
      expect(token.items[0]!.faceUp).toBe(false);
      expect(token.id).toMatch(/^boxed-/);
      expect(token.items[0]!.id).not.toMatch(/customs|sab/);
      expect(token.stackKey).toBe(`token:back:${HIEREG}`);
    }
    expect(next.events[0]!.message).toBe('Atreides turned the tech tokens in the game box face down.');
  });

  test('shuffles: the pick decides which token lands where', () => {
    const state = tableWith(asTech(discs('a', ['A'], HIEREG)), asTech(discs('b', ['B'], HIEREG)));
    const first = (pick: (count: number) => number) =>
      boxed(hideBoxTokensInState(state, 'token-tech', true, 'Atreides', pick))[0]!.items[0]!.artwork!.name;
    expect(first(() => 0)).toBe('A');
    expect(first((count) => count - 1)).toBe('B');
  });

  test('covers the Discovery tokens but no other disc tokens, such as faction tokens', () => {
    const faction = asPlainDisc(discs('fremen', ['Fremen', 'Other'], HIEREG));
    const state = tableWith(discs('cistern', ['Cistern'], HIEREG), discs('shrine', ['Shrine'], HIEREG), faction);
    const next = hideBoxTokensInState(state, 'discovery', true, 'Atreides', () => 0);
    expect(next.pieces.find((piece) => piece.id === 'fremen')).toEqual(faction);
    expect(boxed(next).filter((piece) => piece.items[0]!.faceUp === false)).toHaveLength(2);
  });

  test('hidden tokens are still drawn, and Hide pressed again turns them face up', () => {
    const state = tableWith(discs('cistern', ['Cistern'], HIEREG), discs('shrine', ['Shrine'], HIEREG));
    const hidden = applyPieceAction(state, { kind: 'box-hide', type: 'discovery', hidden: true }, 0, 'Atreides');
    expect(hidden.events[0]!.message).toBe('Atreides turned the Discovery tokens in the game box face down.');
    /* What a player's page sees, through the room's own projection: no faces, but still Discovery tokens. */
    const projection = new RoomProjection('secret');
    const seen = boxed(hidden).map((piece) => projection.piece(piece));
    expect(seen.every((piece) => piece.items.every((item) => item.artwork?.front === undefined))).toBe(true);
    expect(discoveryPiles(seen)).toEqual([{ back: HIEREG, count: 2 }]);
    expect(hideableBoxTokens(seen, 'discovery')).toHaveLength(2);
    expect(drawnOnTable(drawTokenInState(hidden, FROM_HIEREG, 'Atreides', undefined, () => 0))).toHaveLength(1);
    const shown = applyPieceAction(hidden, { kind: 'box-hide', type: 'discovery', hidden: false }, 0, 'Atreides');
    expect(boxed(shown).every((piece) => piece.items[0]!.faceUp)).toBe(true);
  });

  test('refuses a shelf with nothing to hide, and parses as a command', () => {
    expect(() => hideBoxTokensInState(tableWith(), 'token-tech', true)).toThrow(
      'There are no tech tokens in the game box.'
    );
    const command = (action: unknown) =>
      clientMessageSchema.safeParse({ type: 'command', commandId: 'c-1', expectedRevision: 0, action }).success;
    expect(command({ kind: 'box-hide', type: 'discovery', hidden: true })).toBe(true);
    expect(command({ kind: 'box-hide', type: 'token-disc', hidden: true })).toBe(false);
    expect(command({ kind: 'box-hide', type: 'deck', hidden: true })).toBe(false);
  });
});
